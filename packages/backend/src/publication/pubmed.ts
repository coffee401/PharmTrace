import { load } from "cheerio";
import { setTimeout as delay } from "node:timers/promises";
import { paperTopics, PaperQueryError, type Paper, type PaperPage, type PaperQuery } from "@aihot/contracts/papers";
import { plainText, buildPaperQuery } from "./papers.ts";

function date(year: string, month: string, day: string) {
  const m = Number(month) || "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").indexOf(month) + 1;
  if (!/^\d{4}$/.test(year)) return "";
  if (!m) return year;
  return year + "-" + String(m).padStart(2, "0") + (day ? "-" + day.padStart(2, "0") : "");
}

// PubStatus="pubmed" is PubMed's [edat]. NCBI supplies local clock fields without a UTC offset.
function entryTime(field: (key: string) => string): string | undefined {
  const read = (key: string) => field('PubmedData > History > PubMedPubDate[PubStatus="pubmed"] > ' + key);
  const day = date(read("Year"), read("Month"), read("Day"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || !new Date(day).toISOString().startsWith(day)) return;
  const hour = read("Hour");
  const minute = read("Minute");
  if (!/^\d{1,2}$/.test(hour) || !/^\d{1,2}$/.test(minute) || +hour > 23 || +minute > 59) return day;
  return day + "T" + hour.padStart(2, "0") + ":" + minute.padStart(2, "0");
}

function entries(xml: string) {
  const $ = load(xml, { xml: true });
  if (!$("PubmedArticleSet").length) throw new Error("NCBI did not return an article set");
  return $("PubmedArticle").toArray().map((node) => {
    const rec = $(node);
    const field = (selector: string) => rec.find(selector).first().text().replace(/\s+/g, " ").trim();
    return { $, rec, field, pmid: field("MedlineCitation > PMID"), indexedAt: entryTime(field) };
  });
}

export function parsePubMed(xml: string): Paper[] {
  return entries(xml)
    .map(({ $, rec, field, pmid, indexedAt }): Paper => {
      const doi = field('ArticleId[IdType="doi"]') || field('ELocationID[EIdType="doi"]');
      const pmcid = field('ArticleId[IdType="pmc"]');
      const title = plainText(rec.find("ArticleTitle").first().html() ?? "");
      const authors = rec
        .find("AuthorList > Author")
        .toArray()
        .map((a) => {
          const child = (tag: string) => $(a).children(tag).text();
          return (
            child("CollectiveName") ||
            [child("ForeName") || child("Initials"), child("LastName"), child("Suffix")].filter(Boolean).join(" ")
          );
        })
        .filter(Boolean);
      const abstract = rec
        .find("Article > Abstract > AbstractText")
        .toArray()
        .map((p) => [$(p).attr("Label"), plainText($(p).html() ?? "")].filter(Boolean).join(" — "))
        .join("\n\n");
      const type = rec
        .find("PublicationType")
        .toArray()
        .map((p) => $(p).text())
        .join(" ");
      const d = rec.find("ArticleDate").length ? "ArticleDate" : "JournalIssue > PubDate";
      return {
        id: pmid,
        pmid,
        indexedAt,
        pmcid,
        doi,
        title,
        authors,
        abstract,
        journal: field("Journal > Title"),
        date: date(
          field(d + " > Year") || field(d + " > MedlineDate").slice(0, 4),
          field(d + " > Month"),
          field(d + " > Day"),
        ),
        type: /review|meta-analysis/i.test(type)
          ? "review"
          : /clinical trial|randomized controlled trial/i.test(type)
            ? "trial"
            : /journal article/i.test(type)
              ? "research"
              : "article",
        oa: false,
        citations: 0,
        topics: paperTopics(title, abstract),
        url: "https://pubmed.ncbi.nlm.nih.gov/" + pmid + "/",
        fullTextUrl: /^PMC\d+$/.test(pmcid) ? "https://pmc.ncbi.nlm.nih.gov/articles/" + pmcid + "/" : "",
      };
    })
    .filter((p) => p.pmid && p.title);
}

// NCBI permits three calls per second without a key. Space calls across concurrent browser tabs.
let next = 0;
async function ncbi(endpoint: string, params: Record<string, string>, fetcher: typeof fetch) {
  const now = Date.now();
  const at = Math.max(next, now);
  if (at - now > 4500) throw new Error("NCBI busy");
  next = at + 360;
  await delay(at - now);
  const url =
    "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/" +
    endpoint +
    ".fcgi?" +
    new URLSearchParams({ db: "pubmed", tool: "PharmTrace", ...params });
  let res = await fetcher(url, { signal: AbortSignal.timeout(15000) });
  if (res.status === 429) {
    const seconds = Number(res.headers.get("retry-after") || 3);
    if (Number.isFinite(seconds) && seconds <= 8) {
      await delay(Math.max(2, seconds) * 1000);
      res = await fetcher(url, { signal: AbortSignal.timeout(15000) });
    }
  }
  if (!res.ok) throw new Error("NCBI HTTP " + res.status);
  return res;
}

/** Optional enrichment of an already displayed page; never called during search. */
export async function loadPubMedTimes(ids: string[], fetcher = fetch): Promise<Record<string, string>> {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 20 ||
      ids.some(id => typeof id !== "string" || !/^[1-9]\d{0,9}$/.test(id))) {
    throw new PaperQueryError("请提供 1 至 20 个有效 PMID。");
  }
  const requested = new Set(ids);
  const response = await ncbi("efetch", { id: [...requested].join(","), retmode: "xml" }, fetcher);
  const times: Record<string, string> = {};
  for (const { pmid, indexedAt } of entries(await response.text())) {
    if (requested.has(pmid) && indexedAt) times[pmid] = indexedAt;
  }
  return times;
}

export async function searchPubMed(params: PaperQuery, fetcher = fetch): Promise<PaperPage> {
  if (params.sort === "cited" || params.oa)
    throw new PaperQueryError("PubMed 直连不提供被引排序和开放许可筛选，请切换至 Europe PMC。");
  const start = Number(params.cursor || 0);
  if (!Number.isInteger(start) || start < 0 || start >= 9999) throw new PaperQueryError("请缩小日期范围再检索。");
  const count = Math.min(params.limit ?? 20, 9999 - start);
  const term = buildPaperQuery(params, "pubmed");
  const results = (await (
    await ncbi(
      "esearch",
      {
        term,
        retmode: "json",
        retstart: String(start),
        retmax: String(count),
        ...(params.clock === "entry" ? {} : { sort: params.sort === "relevance" ? "relevance" : "pub_date" }),
      },
      fetcher,
    )
  ).json()) as { esearchresult?: { idlist: string[]; count: string } };
  const hits = results.esearchresult;
  if (!hits || !Array.isArray(hits.idlist) || !Number.isFinite(+hits.count)) throw new Error("Invalid NCBI result");
  const total = +hits.count;
  const papers = hits.idlist.length
    ? parsePubMed(await (await ncbi("efetch", { id: hits.idlist.join(","), retmode: "xml" }, fetcher)).text())
    : [];
  const end = start + hits.idlist.length;
  return {
    total,
    papers,
    updatedAt: new Date().toISOString(),
    nextCursor: end > start && end < Math.min(total, 9999) ? String(end) : null,
  };
}
