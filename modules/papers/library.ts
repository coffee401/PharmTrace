import { paperIdentifier, PAPER_TOPICS, type Paper, type PaperPage, type PaperQuery } from "@aihot/contracts/papers";

export type Source = "epmc" | "ncbi" | "crossref";
export type Page = PaperPage & { source: Source };
export type Filters = Omit<PaperQuery, "limit" | "cursor"> & {
  source: Source;
  days: number;
  q: string;
  sort: NonNullable<PaperQuery["sort"]>;
};
export type Watch = { id: string; name: string; filters: Filters; last: string; seen: string[] };
export type Shelf = { saved: Paper[]; read: string[]; notes: Record<string, string>; watches: Watch[] };
export const empty: Shelf = { saved: [], read: [], notes: {}, watches: [] };
export const initial: Filters = { source: "epmc", days: 30, q: "", sort: "latest", scope: "field" };
export const sourceNames = { epmc: "Europe PMC", ncbi: "PubMed 直连", crossref: "Crossref" };
export const sorts = { latest: "最新发表", relevance: "相关程度", cited: "被引次数" };
export const types = { research: "原始研究", review: "综述", trial: "临床试验", article: "期刊文章" };
export const topicName = (key?: string) => PAPER_TOPICS.find((t) => t.key === key)?.label;
export const paperKey = (p: Paper) => (p.doi ? "doi:" + p.doi.trim().toLowerCase() : "pmid:" + p.pmid);
export function unique(papers: Paper[]) {
  const ids = new Set<string>();
  return papers.filter((p) => {
    const keys = [paperKey(p), ...(p.pmid ? ["pmid:" + p.pmid] : [])];
    const seen = keys.some((k) => ids.has(k));
    keys.forEach((k) => ids.add(k));
    return !seen;
  });
}
export const isoDay = (offset = 0, now = Date.now()) =>
  new Date(now + 8 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
export const exact = (q: string) => !!paperIdentifier(q);

export function queryParams(f: Filters, now = Date.now()) {
  const { days, ...rest } = f;
  const p = new URLSearchParams();
  for (const [key, value] of Object.entries(rest)) {
    if (value && ((key !== "from" && key !== "to") || days === -1)) p.set(key, String(value));
  }
  if (days > 0) p.set("from", isoDay(1 - days, now));
  if (days !== -1 && !exact(f.q)) p.set("to", isoDay(0, now));
  return p;
}
export function forSource(f: Filters, source: Source): Filters {
  return {
    ...f,
    source,
    clock:source==="ncbi"?f.clock:undefined,
    ...(source === "crossref" ? { topic: undefined, type: undefined } : {}),
    ...(source !== "epmc" ? { oa: false } : {}),
    sort: source === "ncbi" && f.sort === "cited" ? "relevance" : f.sort,
  };
}
export function searchFor(f: Filters, q: string) {
  q = q.trim();
  if (exact(q))
    return {
      ...initial,
      source: paperIdentifier(q)?.kind === "doi" ? f.source : ("epmc" as const),
      scope: "all" as const,
      days: 0,
      q,
    };
  if (!q && !f.q) return { ...f };
  if (!q) return { ...initial, source: f.source };
  // Default exploratory queries span all years. Preserve filters the reader deliberately set.
  const fresh = !f.clock && !f.q && !f.journal && !f.author && !f.topic && !f.type && !f.oa && f.days === 30;
  return { ...f, q, scope: "all" as const, ...(fresh ? { days: 0, sort: "relevance" as const } : {}) };
}
export function describe(f: Filters) {
  return [
    f.q,
    f.clock==="entry" && "按收录时间",
    topicName(f.topic),
    f.author,
    f.journal,
    f.type && types[f.type],
    f.oa && "开放获取",
    f.scope === "field" && "药剂学",
    f.days > 0 ? "近 " + f.days + " 天" : f.days === 0 ? "全部年份" : [f.from, f.to].join(" 至 "),
  ]
    .filter(Boolean)
    .join(" · ");
}
export function groupPapers(papers: Paper[]) {
  const result = new Map<string, Paper[]>();
  for (const paper of unique(papers)) {
    const topic = topicName(paper.topics[0]) || "其他方向";
    if (!result.has(topic)) result.set(topic, []);
    result.get(topic)!.push(paper);
  }
  return Array.from(result);
}

export const doiLink = (doi: string) => "https://doi.org/" + doi.split("/").map(encodeURIComponent).join("/");
export const citation = (p: Paper) =>
  [p.authors.join(", "), p.title.replace(/\.$/, ""), p.journal, p.date, p.doi ? doiLink(p.doi) : p.url]
    .filter(Boolean)
    .join(". ");
const clean = (v: string) => v.replace(/[\r\n]+/g, " ").trim();
const tex = (v: string) =>
  clean(v)
    .replace(/\\/g, "\\textbackslash ")
    .replace(/[{}&%$#_]/g, "\\$&")
    .replace(/~/g, "\\textasciitilde ")
    .replace(/\^/g, "\\textasciicircum ");
export function bibtex(p: Paper) {
  const key = p.pmid ? "PMID" + p.pmid : p.doi.replace(/[^a-z0-9]/gi, "");
  const fields = [
    ["title", p.title],
    ["author", p.authors.join(" and ")],
    ["journal", p.journal],
    ["year", p.date.slice(0, 4)],
    ["doi", p.doi],
    ["url", p.url],
  ];
  return (
    "@article{" +
    key +
    ",\n" +
    fields
      .filter(([, v]) => v)
      .map(([k, v]) => "  " + k + " = {" + tex(v) + "}")
      .join(",\n") +
    "\n}"
  );
}
export function ris(p: Paper) {
  const fields = [
    ["TY", "JOUR"],
    ["TI", p.title],
    ...p.authors.map((a) => ["AU", a]),
    ["JO", p.journal],
    ["PY", p.date.slice(0, 4)],
    ["DA", p.date.replaceAll("-", "/")],
    ["DO", p.doi],
    ["UR", p.url],
    ["AB", p.abstract],
  ];
  return (
    fields
      .filter(([, v]) => v)
      .map(([k, v]) => k + "  - " + clean(v))
      .join("\r\n") + "\r\nER  - \r\n"
  );
}
export function digest(papers: Paper[], heading: string) {
  return [
    "# " + heading,
    ...groupPapers(papers).map(
      ([topic, items]) =>
        "## " +
        topic +
        " (" +
        items.length +
        ")\n" +
        items
          .map((p) => "- [" + p.title + "](" + (p.doi ? doiLink(p.doi) : p.url) + ") · " + p.journal + " · " + p.date)
          .join("\n"),
    ),
  ].join("\n\n");
}

function validPaper(p: Paper) {
  return (
    p &&
    ["doi", "pmid", "pmcid", "title", "journal", "date", "abstract", "url", "fullTextUrl", "id"].every(
      (key) => typeof p[key as keyof Paper] === "string",
    ) &&
    [p.url, p.fullTextUrl].every((v) => !v || /^https:\/\//i.test(v)) &&
    (p.doi || p.pmid) &&
    Object.hasOwn(types, p.type) &&
    typeof p.oa === "boolean" &&
    Number.isFinite(p.citations) &&
    p.citations >= 0 &&
    [p.authors, p.topics].every((a) => Array.isArray(a) && a.every((v) => typeof v === "string"))
  );
}
export function mergeBackup(s: Shelf, raw: unknown): Shelf {
  const data = raw as Shelf & { version: number };
  if (
    data?.version !== 1 ||
    !Array.isArray(data.saved) ||
    !data.saved.every(validPaper) ||
    !Array.isArray(data.read) ||
    !data.read.every((x) => typeof x === "string") ||
    !data.notes ||
    Array.isArray(data.notes) ||
    typeof data.notes !== "object" ||
    !Object.values(data.notes).every((v) => typeof v === "string") ||
    !Array.isArray(data.watches) ||
    !data.watches.every(
      (w) =>
        w &&
        typeof w.name === "string" &&
        typeof w.id === "string" &&
        Array.isArray(w.seen) &&
        w.seen.every((k) => typeof k === "string") &&
        typeof w.last === "string" &&
        w.filters &&
        Object.hasOwn(sourceNames, w.filters.source) &&
        Object.hasOwn(sorts, w.filters.sort) &&
        typeof w.filters.q === "string" &&
        (!w.filters.type || ["research", "trial", "review"].includes(w.filters.type)) &&
        (!w.filters.topic || !!topicName(w.filters.topic)) &&
        (!w.filters.scope || ["field", "all"].includes(w.filters.scope)) &&
        (!w.filters.oa || typeof w.filters.oa === "boolean") &&
        [w.filters.from, w.filters.to].every(
          (d) => !d || (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d))),
        ) &&
        Object.keys(w.filters).every((k) =>
          ["clock", "q", "source", "type", "topic", "scope", "journal", "author", "days", "from", "to", "oa", "sort"].includes(
            k,
          ),
        ) &&
        Number.isInteger(w.filters.days) &&
        w.filters.days >= -1 &&
        w.filters.days <= 36500 &&
        Object.values(w.filters).every((v) => typeof v === "string" || typeof v === "number" || typeof v === "boolean"),
    )
  )
    throw Error("备份文件格式无效");
  return {
    saved: unique([...s.saved, ...data.saved]),
    read: [...new Set([...s.read, ...data.read])],
    notes: { ...data.notes, ...s.notes },
    watches: [...s.watches, ...data.watches.filter((w) => !s.watches.some((o) => o.id === w.id))],
  };
}
