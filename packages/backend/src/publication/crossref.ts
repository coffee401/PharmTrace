import { CORE_JOURNALS, JOURNALS, PaperQueryError, paperTopics, type Paper, type PaperPage, type PaperQuery } from "../../../contracts/src/papers.ts";
import { decodeEntities } from "../lib/text.ts";
import { concepts, plainText } from "./papers.ts";

const WORKS = "https://api.crossref.org/works";
// Crossref rejects cursor paging with sort=published. Offset queries have a 10,000-row result window.
const WINDOW = 10_000;
const DOI = /^10\.\d{4,9}\/\S+$/i;

type CrossrefDate = { "date-parts"?: number[][] };
type Work = {
  DOI?: string;
  type?: string;
  title?: string[];
  abstract?: string;
  author?: { given?: string; family?: string; name?: string; suffix?: string }[];
  "container-title"?: string[];
  "is-referenced-by-count"?: number;
  published?: CrossrefDate;
  issued?: CrossrefDate;
  created?: { "date-time"?: string };
};

// Strip the JATS wrappers while keeping comparison signs and inline chemical formulae intact.
function text(raw = ""): string {
  return plainText(decodeEntities(raw).replace(/<(\/?)jats:/gi, "<$1"));
}

// "created" denotes the first DOI registration. Never infer a time from the publishing date.
function createdAt(value?: string): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 16) : undefined;
}

function toPaper(work: Work): Paper | null {
  const doi = work.DOI?.trim().toLowerCase() ?? "";
  const title = text(work.title?.[0]);
  if (!DOI.test(doi) || !title || (work.type && work.type !== "journal-article")) return null;
  const abstract = text(work.abstract);
  const authors = (work.author ?? []).map((a) => text(a.name ?? [a.given, a.family, a.suffix].filter(Boolean).join(" "))).filter(Boolean);
  // Keep the precision supplied by the publisher. Some issues only have a year or a month.
  const parts = work.published?.["date-parts"]?.[0] ?? work.issued?.["date-parts"]?.[0] ?? [];
  const date = parts.map((part) => String(part).padStart(2, "0")).join("-");
  return {
    id: "doi:" + doi, pmid: "", pmcid: "", doi, title, authors, journal: text(work["container-title"]?.[0]),
    date, indexedAt: createdAt(work.created?.["date-time"]), abstract, type: "article", topics: paperTopics(title, abstract),
    url: "https://doi.org/" + doi.split("/").map(encodeURIComponent).join("/"),
    // A Crossref text-mining link or licence does not establish free reader access.
    oa: false, fullTextUrl: "", citations: work["is-referenced-by-count"] ?? 0,
  };
}

function checkDate(date: string) {
  const d = new Date(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== date) {
    throw new PaperQueryError("请输入有效的日期（YYYY-MM-DD）。");
  }
}

function buildRequest(params: PaperQuery) {
  const raw = (params.q ?? "").normalize("NFKC").trim().replace(/[“”]/g, '"');
  let author = params.author?.trim() ?? "";
  let journal = params.journal?.trim() ?? "";
  if (raw.length > 400 || author.length > 120 || journal.length > 180) throw new PaperQueryError("请缩短检索条件。");
  if (params.topic || params.oa || params.type) {
    throw new PaperQueryError("Crossref 不提供研究方向、开放获取或文献类型筛选。请清除这些条件或改用 Europe PMC。");
  }

  // Exact DOI lookups bypass journal and publication windows, even for older papers.
  const doi = raw.replace(/^(?:doi\s*:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i, "");
  if (DOI.test(doi)) return { url: new URL(WORKS + "/" + encodeURIComponent(doi)), direct: true, limit: 1, offset: 0 };

  const field = /^(author|journal)\s*:\s*(?:"([^"]+)"|([^"]+))$/i.exec(raw);
  // Crossref ranks bibliographic text, without boolean expansion. Pick one English
  // term for a known Chinese concept, preferring the expanded name to an acronym.
  const q = field ? "" : raw.replace(/\p{Script=Han}+/gu, (word) => {
    const terms = concepts.get(word);
    return terms?.find((term) => /[a-z]{3}/.test(term)) ?? terms?.[0] ?? word;
  });
  if (field) {
    const value = (field[2] ?? field[3]).trim();
    if (field[1].toLowerCase() === "author") author = value;
    else journal = value;
  }
  if (/^(?:pmid|pmcid|title|abstract|doi|author|journal)\s*:/i.test(q) || /^(?:PMC)?\d{5,10}$/i.test(q)) {
    throw new PaperQueryError("Crossref 支持 DOI、题录关键词、作者和期刊。请修改检索词或改用 Europe PMC。");
  }
  if (/\b(?:AND|OR|NOT)\b/.test(raw)) throw new PaperQueryError("布尔检索请使用 Europe PMC 或 PubMed。");
  if (params.from) checkDate(params.from);
  if (params.to) checkDate(params.to);
  if (params.from && params.to && params.from > params.to) throw new PaperQueryError("起始日期不能晚于结束日期。");
  const filters = ["type:journal-article"];
  if (params.from) filters.push("from-pub-date:" + params.from);
  if (params.to) filters.push("until-pub-date:" + params.to);
  if (journal) {
    if (/^\d{4}-\d{3}[\dX]$/i.test(journal)) filters.push("issn:" + journal.toUpperCase());
    else {
      if (/[,\\]/.test(journal)) throw new PaperQueryError("刊名含逗号或反斜杠时，请改用期刊 ISSN。");
      const known = CORE_JOURNALS.find((names) => names.some((name) => name.toLowerCase() === journal.toLowerCase()));
      filters.push("container-title:" + (known?.[0] ?? journal));
    }
  } else if (params.scope === "field" || (!params.scope && !q && !author)) {
    filters.push(...JOURNALS.map((name) => "container-title:" + name));
  }

  const cursor = params.cursor || "0";
  if (!/^\d{1,4}$/.test(cursor)) throw new PaperQueryError("分页参数无效，请重新检索。");
  const offset = Number(cursor);
  const rows = params.limit ?? 20;
  if (!Number.isInteger(rows) || rows < 1 || rows > 100) throw new PaperQueryError("每页可读取 1 至 100 篇。");
  const limit = Math.min(rows, WINDOW - offset);
  const sort = params.sort ?? (q || author ? "relevance" : "latest");
  const url = new URL(WORKS);
  url.searchParams.set("filter", filters.join(","));
  if (q) url.searchParams.set("query.bibliographic", q);
  if (author) url.searchParams.set("query.author", author);
  url.searchParams.set("sort", sort === "cited" ? "is-referenced-by-count" : sort === "relevance" ? "relevance" : "published");
  url.searchParams.set("order", "desc");
  url.searchParams.set("rows", String(limit));
  url.searchParams.set("offset", String(offset));
  return { url, direct: false, offset, limit };
}

export async function searchCrossref(params: PaperQuery, fetcher = fetch): Promise<PaperPage> {
  const { url, direct, offset, limit } = buildRequest(params);
  const response = await fetcher(url, {
    headers: { Accept: "application/json", "User-Agent": "PharmTrace/1.0" },
    signal: AbortSignal.timeout(20_000), redirect: "error",
  });
  const updatedAt = new Date().toISOString();
  if (direct && response.status === 404) return { total: 0, papers: [], nextCursor: null, updatedAt };
  if (!response.ok) throw new Error("Crossref 请求失败（HTTP " + response.status + "）。");
  const payload = await response.json() as { message: Work & { items?: Work[]; "total-results"?: number } };
  const data = payload.message;
  if (direct) {
    if (!data?.DOI) throw new Error("Crossref 返回的题录格式无效。");
    const paper = toPaper(data);
    return { total: paper ? 1 : 0, papers: paper ? [paper] : [], nextCursor: null, updatedAt };
  }
  const total = data?.["total-results"];
  if (!Array.isArray(data?.items) || typeof total !== "number" || !Number.isSafeInteger(total) || total < 0) throw new Error("Crossref 返回的题录格式无效。");
  const papers = data.items.map(toPaper).filter((paper) => paper !== null);
  const next = offset + data.items.length;
  const nextCursor = data.items.length === limit && next < Math.min(total, WINDOW) ? String(next) : null;
  return { total, papers, nextCursor, updatedAt };
}
