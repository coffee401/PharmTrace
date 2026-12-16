import { JOURNALS, PAPER_TOPICS, PaperQueryError, type PaperQuery } from "@aihot/contracts/papers";
import { searchPapers } from "@aihot/backend/publication/papers";
import { searchPubMed } from "@aihot/backend/publication/pubmed";
import { searchCrossref } from "@aihot/backend/publication/crossref";

const providers = { epmc: searchPapers, ncbi: searchPubMed, crossref: searchCrossref };
export type Source = keyof typeof providers;
export function parseParams(raw: Record<string, unknown>) {
  const str = (key: string, max = 180) => {
    const value = raw[key];
    if (value === undefined || value === "") return undefined;
    if (typeof value !== "string" || value.length > max || /[\u0000-\u001f]/.test(value))
      throw new PaperQueryError("格式有误或超出长度限制。");
    return value.trim() || undefined;
  };
  function choice<T extends string>(key: string, list: readonly T[]) {
    const val = str(key);
    if (val && !list.includes(val as T)) throw new PaperQueryError("不支持该筛选选项。");
    return val as T | undefined;
  }
  const date = (key: string) => {
    const val = str(key);
    if (
      val &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(val) ||
        !Number.isFinite(Date.parse(val)) ||
        new Date(val).toISOString().slice(0, 10) !== val)
    )
      throw new PaperQueryError("日期格式无效。");
    return val;
  };
  const source = choice("source", ["epmc", "ncbi", "crossref"] as const) ?? "epmc";
  const params: PaperQuery = {
    clock: choice("clock", ["entry"]),
    q: str("q", 600),
    author: str("author"),
    journal: str("journal"),
    topic: choice(
      "topic",
      PAPER_TOPICS.map((t) => t.key),
    ),
    from: date("from"),
    to: date("to"),
    oa: choice("oa", ["true", "false"]) === "true",
    type: choice("type", ["research", "review", "trial"]),
    scope: choice("scope", ["field", "all"]),
    sort: choice("sort", ["latest", "relevance", "cited"]),
    cursor: str("cursor", 2048),
    limit: 10,
  };
  if (params.from && params.to && params.from > params.to) throw new PaperQueryError("起始日期不能晚于结束日期。");
  if (source === "crossref" && (params.topic || params.type || params.oa))
    throw new PaperQueryError("Crossref 不支持这些筛选条件。");
  if(params.clock && source!=="ncbi") throw new PaperQueryError("收录时间仅可用于 PubMed 直连。");
  return { source, params };
}

export async function retrieve(raw: Record<string, unknown>) {
  const { source, params } = parseParams(raw);
  // A cursor, OA status and citation ranks are provider-specific. Never switch them midstream.
  if (source !== "epmc" || params.oa || params.sort === "cited" || params.cursor)
    return { ...(await providers[source](params)), source };
  const primary = searchPapers(params).then((page) => ({ ...page, source }));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), 5500);
  });
  try {
    const result = await Promise.race([primary, slow]);
    if (result) return result;
  } catch (error) {
    if (error instanceof PaperQueryError) throw error;
  } finally {
    clearTimeout(timer);
  }
  return await Promise.any([primary, searchPubMed(params).then((page) => ({ ...page, source: "ncbi" as const }))]);
}

export const options = { journals: JOURNALS, topics: PAPER_TOPICS.map(({ key, label }) => ({ key, label })) };
