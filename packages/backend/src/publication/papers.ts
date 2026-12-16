import { htmlBlockText } from "../lib/text.ts";
import {
  CORE_JOURNALS, PAPER_TOPICS, PaperQueryError, paperIdentifier, paperTopics,
  type Paper, type PaperPage, type PaperQuery,
} from "../../../contracts/src/papers.ts";
export * from "../../../contracts/src/papers.ts";

type Index = "epmc" | "pubmed";
const FIELDS = {
  title: ["TITLE", "ti"], abstract: ["ABSTRACT", "tiab"], text: ["TITLE_ABS", "tiab"],
  journal: ["JOURNAL", "ta"], author: ["AUTH", "au"], type: ["PUB_TYPE", "pt"],
  pmid: ["EXT_ID", "uid"], doi: ["DOI", "aid"], pmcid: ["PMCID", "pmc"],
};
type Field = keyof typeof FIELDS;

// Specialist journals plus targeted title phrases across journals. A global search omits both.
const FIELD_TITLES = [
  "drug delivery", "drug carriers", "gene delivery", "RNA delivery", "lipid nanoparticle", "lipid nanoparticles",
  "liposomal", "nanocarrier", "microneedles", "dosage form", "oral bioavailability", "bioequivalence",
  "solid dispersion", "drug release", "pharmaceutical formulation", "pharmaceutical manufacturing",
];

// Common Chinese concepts, abbreviations and spelling variants. Quoted English is kept verbatim.
const CONCEPTS = [
  ["药剂学", "pharmaceutics"], ["脂质体", "liposome", "liposomes", "liposomal"],
  ["纳米粒", "纳米粒子", "纳米颗粒", "nanoparticle", "nanoparticles"],
  ["脂质纳米粒", "脂质纳米颗粒", "脂质纳米粒子", "LNP", "LNPs", "lipid nanoparticle", "lipid nanoparticles"],
  ["纳米载体", "nanocarrier", "nanocarriers"],
  ["微针", "microneedle", "microneedles"],
  ["微球", "microsphere", "microspheres"], ["水凝胶", "hydrogel", "hydrogels"],
  ["胶束", "micelle", "micelles"], ["纳米乳", "nanoemulsion", "nanoemulsions"],
  ["药物递送", "给药系统", "递药系统", "drug delivery"],
  ["靶向", "targeted", "targeting"], ["核酸递送", "nucleic acid delivery", "RNA delivery"],
  ["口服", "oral"], ["经皮", "transdermal"], ["吸入", "inhalation", "inhaled"], ["注射", "injection", "injectable"],
  ["缓释", "sustained release", "extended release"], ["控释", "controlled release"],
  ["制剂", "处方", "formulation", "formulations", "dosage form"],
  ["片剂", "tablet", "tablets"], ["胶囊", "capsule", "capsules"],
  ["固体分散体", "solid dispersion", "solid dispersions"],
  ["无定形固体分散体", "ASD", "amorphous solid dispersion", "amorphous solid dispersions"],
  ["生物利用度", "bioavailability"], ["生物等效性", "bioequivalence"],
  ["生物药剂学", "biopharmaceutics"], ["溶出", "溶出度", "dissolution"], ["溶解度", "solubility"],
  ["药代动力学", "药物动力学", "药动学", "pharmacokinetics", "pharmacokinetic"],
  ["辅料", "药用辅料", "excipient", "excipients"], ["环糊精", "cyclodextrin", "cyclodextrins"],
  ["聚合物", "高分子", "polymer", "polymers"], ["壳聚糖", "chitosan"],
  ["质量源于设计", "QbD", "quality by design"], ["制粒", "granulation"], ["喷雾干燥", "spray drying"],
  ["稳定性", "stability"], ["表征", "characterisation", "characterization"],
  ["冻干", "冷冻干燥", "lyophilization", "lyophilisation", "freeze drying"],
  ["体内外相关性", "体内外相关", "IVIVC", "in vitro in vivo correlation"],
  ["渗透", "渗透性", "permeability", "permeation"], ["吸收", "absorption"],
  ["口服制剂", "oral formulation", "oral formulations", "oral dosage form", "oral dosage forms"],
  ["经皮给药", "transdermal delivery", "transdermal drug delivery"],
  ["吸入制剂", "inhalation formulation", "inhaled formulation", "dry powder inhaler"],
  ["缓控释", "sustained release", "extended release", "controlled release"],
  ["纳米递送", "nanodelivery", "nanoparticle delivery", "nanocarriers"],
  ["无定形", "非晶", "amorphous"], ["连续制造", "continuous manufacturing"],
  ["热熔挤出", "hot melt extrusion"], ["3D打印", "三维打印", "3D printing"],
  ["质量控制", "quality control"], ["过程分析技术", "process analytical technology"],
  ["体外研究", "in vitro"], ["动物研究", "animal study", "animal studies"],
  ["人体研究", "human study", "human studies"], ["计算模拟", "computational modeling", "in silico"],
  ["晶型", "polymorphism", "polymorphs"], ["胰岛素", "insulin"], ["多肽", "肽", "peptide", "peptides"],
  ["蛋白质", "蛋白", "protein", "proteins"], ["肿瘤", "癌症", "tumor", "tumour", "cancer"],
];
export const concepts = new Map<string, string[]>();
for (const group of CONCEPTS) {
  const terms = group.filter(term => !/\p{Script=Han}/u.test(term));
  for (const name of group) concepts.set(name.toLowerCase(), terms);
}

function any(terms: string[]): string {
  return terms.length === 1 ? terms[0] : "(" + terms.join(" OR ") + ")";
}

function fieldTerm(index: Index, field: Field, value: string): string {
  const [epmc, pubmed] = FIELDS[field];
  if (field === "journal" && /^\d{4}-\d{3}[\dX]$/i.test(value)) {
    return index === "epmc" ? 'ISSN:"' + value + '"' : '"' + value + '"[ta]';
  }
  if (!value || /["\\\[\]\x00-\x1f]/.test(value)) throw new PaperQueryError("检索词包含不支持的符号。");
  // PubMed treats a quoted UID as an empty phrase. PMC IDs are indexed under All Fields.
  if (index === "pubmed" && field === "pmid") return value + "[uid]";
  if (index === "pubmed" && field === "pmcid") return value;
  if (index === "pubmed") return '"' + value + '"[' + pubmed + ']';
  return epmc + ':"' + value + '"';
}

function keywordQuery(input: string, index: Index): string {
  const bad = () => new PaperQueryError("请检查括号、双引号和 AND、OR、NOT 两侧的检索词。");
  const text = input.replace(/[“”]/g, '"');
  const singleField = /^(author|journal):\s*([^"()]+)$/i.exec(text);
  if (singleField && !/\b(?:AND|OR|NOT)\b/i.test(singleField[2]) && !/\b(?:author|journal|title|abstract):/i.test(singleField[2])) {
    return fieldTerm(index, singleField[1].toLowerCase() as Field, singleField[2].trim());
  }
  const tokens: string[] = [];
  for (const match of text.matchAll(/(?:(?:author|journal|title|abstract):\s*)?(?:"[^"]*"|[^\s()"]+)|[()"]/gi)) {
    const [token] = match;
    if (token.includes('"')) {
      const before = text[match.index - 1] ?? " ";
      const after = text[match.index + token.length] ?? " ";
      if (!/[\s(]/.test(before) || !/[\s)]/.test(after)) throw bad();
    }
    tokens.push(token);
  }
  let pos = 0;
  function atom(): string {
    const token = tokens[pos++];
    if (token === "(") {
      const nested = expression();
      if (tokens[pos++] !== ")") throw bad();
      return nested;
    }
    if (!token || /^(?:and|or|not|\)|")$/i.test(token)) throw bad();
    const prefix = /^(author|journal|title|abstract):\s*/i.exec(token);
    const field = prefix?.[1].toLowerCase() as Field | undefined;
    const word = token.slice(prefix?.[0].length ?? 0);
    const literal = word.startsWith('"');
    const value = literal ? word.slice(1, -1).trim() : word;
    if (!value) throw bad();
    if (field === "author" || field === "journal") return fieldTerm(index, field, value);
    const expanded = literal && !/\p{Script=Han}/u.test(value) ? undefined : concepts.get(value.toLowerCase());
    const parts = (expanded ?? [value]).map(term => fieldTerm(index, field ?? "text", term));
    if (!field && !expanded) parts.push(fieldTerm(index, "author", value), fieldTerm(index, "journal", value));
    return any(parts);
  }
  // AND (also implicit between adjacent terms) and binary NOT bind more tightly than OR.
  function group(): string {
    let result = atom();
    while (pos < tokens.length && !/^(?:or|\))$/i.test(tokens[pos])) {
      const not = /^not$/i.test(tokens[pos]);
      if (not || /^and$/i.test(tokens[pos])) pos++;
      const exclude = not || /^not$/i.test(tokens[pos]);
      if (!not && exclude) pos++;
      result = "(" + result + (exclude ? " NOT " : " AND ") + atom() + ")";
    }
    return result;
  }
  function expression(): string {
    const terms = [group()];
    while (/^or$/i.test(tokens[pos])) {
      pos++;
      terms.push(group());
    }
    return any(terms);
  }
  const result = expression();
  if (pos !== tokens.length) throw bad();
  return result;
}

const REVIEWS = ["Review", "Systematic Review", "Meta-Analysis"];
const TRIALS = ["Clinical Trial", "Randomized Controlled Trial", "Controlled Clinical Trial", "Clinical Trial, Phase I", "Clinical Trial, Phase II", "Clinical Trial, Phase III", "Clinical Trial, Phase IV"];
const EXCLUDE = ["Editorial", "Letter", "Comment", "News", "Published Erratum", "Retraction of Publication", "Retracted Publication"];

function validDate(value: string): boolean {
  const ms = Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(ms) && new Date(ms).toISOString().startsWith(value);
}

/** Build the same logical query for Europe PMC or PubMed without accepting raw database expressions. */
export function buildPaperQuery(params: PaperQuery, index: Index = "epmc"): string {
  const { scope = "field", type, sort = "latest", limit = 20 } = params;
  const q = (params.q ?? "").normalize("NFKC").trim();
  const journal = params.journal?.trim();
  const author = params.author?.trim();
  if (q.length > 400 || (journal?.length ?? 0) > 180 || (author?.length ?? 0) > 120) throw new PaperQueryError("检索条件过长，请精简关键词。");
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new PaperQueryError("每页支持 1 到 100 篇。");
  if (!["field", "all"].includes(scope) || !["latest", "cited", "relevance"].includes(sort)
    || type && !["research", "review", "trial"].includes(type)) throw new PaperQueryError("不支持的检索范围、排序或文献类型。");
  const topic = PAPER_TOPICS.find(({ key }) => key === params.topic);
  if (params.topic && !topic) throw new PaperQueryError("未知的研究方向。");

  const term = (field: Field, value: string) => fieldTerm(index, field, value);
  const oneOf = (field: Field, values: string[]) => any(values.map(value => term(field, value)));
  const parts = index === "epmc" ? ["SRC:MED"] : [];
  // Identifier lookups must still find older papers when the UI defaults to the last month.
  const id = paperIdentifier(q);
  if (id) {
    parts.push(term(id.kind, id.value));
    return parts.join(" AND ");
  }

  const from = params.from || "1800-01-01";
  const to = params.to || new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  if (!validDate(from) || !validDate(to) || from > to) throw new PaperQueryError("请使用有效的起止日期，起始日期不得晚于结束日期。");
  parts.push(index === "epmc" ? "FIRST_PDATE:[" + from + " TO " + to + "]"
    : (from + ":" + to).replaceAll("-", "/") + (params.clock === "entry" ? "[edat]" : "[dp]"));
  if (journal) {
    const match = CORE_JOURNALS.find(pair => pair.some(name => name.toLowerCase() === journal.toLowerCase()));
    parts.push(term("journal", match?.[1] ?? journal));
  } else if (scope === "field") {
    parts.push(any([oneOf("journal", CORE_JOURNALS.map(j => j[1])), oneOf("title", FIELD_TITLES)]));
  }
  if (author) parts.push(term("author", author));
  if (topic) parts.push(oneOf("text", topic.terms));
  if (q) parts.push(keywordQuery(q, index));
  if (params.oa) parts.push(index === "epmc" ? "OPEN_ACCESS:y" : "free full text[sb]");
  if (type === "trial") parts.push(oneOf("type", TRIALS));
  if (type === "review") parts.push(oneOf("type", REVIEWS));
  if (type === "research") parts.push(term("type", "Journal Article"));
  const excluded = type === "research" ? [...EXCLUDE, ...REVIEWS, ...TRIALS] : EXCLUDE;
  return parts.join(" AND ") + " NOT " + oneOf("type", excluded);
}

type MedRecord = {
  id?: string;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  title?: string;
  authorString?: string;
  authorList?: { author?: { fullName?: string; collectiveName?: string }[] };
  journalInfo?: { journal?: { title?: string; medlineAbbreviation?: string } };
  firstPublicationDate?: string;
  firstIndexDate?: string;
  abstractText?: string;
  pubTypeList?: { pubType?: string[] };
  isOpenAccess?: string;
  citedByCount?: number;
  fullTextUrlList?: { fullTextUrl?: { availabilityCode?: string; url?: string }[] };
};

type SearchResponse = {
  hitCount: number;
  nextCursorMark?: string;
  resultList?: { result?: MedRecord[] };
};

// Preserve scientific notation, formulae, comparison signs and headings in the plain-text abstract.
export function plainText(raw = ""): string {
  return htmlBlockText(raw
    .replace(/<(sup|sub)>([\d+−-]+)<\/\1>/gi, (_, tag: string, value: string) => {
      const digits = tag.toLowerCase() === "sup" ? "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻" : "₀₁₂₃₄₅₆₇₈₉₊₋₋";
      return value.replace(/./g, c => digits["0123456789+−-".indexOf(c)]);
    })
    .replace(/<\/?(?:sup|sub|b|i|em|strong|italic|bold)\b[^>]*>/gi, "")
    .replace(/<(?![a-z/!])/gi, "&lt;"));
}

function paper(record: MedRecord): Paper | null {
  const pmid = record.pmid ?? record.id ?? "";
  const pmcid = /^PMC\d+$/.test(record.pmcid ?? "") ? record.pmcid! : "";
  const title = plainText(record.title);
  if (!/^\d+$/.test(pmid) || !title) return null;
  const doi = record.doi?.trim() ?? "";
  const abstract = plainText(record.abstractText);
  const people = record.authorList?.author?.map(person => person.fullName || person.collectiveName || "").filter(Boolean);
  const authors = people?.length ? people : record.authorString?.replace(/\.$/, "").split(/,\s*/).filter(Boolean) ?? [];
  const j = record.journalInfo?.journal;
  const known = CORE_JOURNALS.find(([, short]) => short === j?.medlineAbbreviation);
  const journal = known?.[0] ?? j?.title ?? j?.medlineAbbreviation ?? "";
  const types = record.pubTypeList?.pubType ?? [];
  const type = types.some(t => /review|meta-analysis/i.test(t)) ? "review"
    : types.some(t => /clinical trial|controlled trial/i.test(t)) ? "trial"
    : types.some(t => /^journal article$/i.test(t)) ? "research" : "article";
  const oa = record.isOpenAccess === "Y";
  const free = record.fullTextUrlList?.fullTextUrl?.find(link =>
    (link.availabilityCode === "OA" || link.availabilityCode === "F") && /^https:\/\/[^/]/i.test(link.url ?? ""));
  const fullTextUrl = pmcid ? "https://pmc.ncbi.nlm.nih.gov/articles/" + pmcid + "/" : free?.url ?? "";
  return {
    id: pmid, pmid, pmcid, doi, title, authors, journal, abstract, type, oa, fullTextUrl,
    url: "https://pubmed.ncbi.nlm.nih.gov/" + pmid + "/",
    indexedAt: record.firstIndexDate && validDate(record.firstIndexDate) ? record.firstIndexDate : undefined,
    date: record.firstPublicationDate ?? "", citations: record.citedByCount ?? 0, topics: paperTopics(title, abstract),
  };
}

export async function searchPapers(params: PaperQuery, fetcher = fetch): Promise<PaperPage> {
  const { limit = 20, sort = "latest" } = params;
  const cursor = params.cursor || "*";
  if (cursor !== "*" && !/^[\w+/=-]{1,1024}$/.test(cursor)) throw new PaperQueryError("分页参数无效，请重新检索。");
  const query = buildPaperQuery(params) + (sort === "latest" ? " SORT_DATE:y" : sort === "cited" ? " SORT_CITED:y" : "");
  const request = new URLSearchParams({ query, format: "json", resultType: "core", cursorMark: cursor, pageSize: String(limit) });
  const response = await fetcher("https://www.ebi.ac.uk/europepmc/webservices/rest/search?" + request, {
    signal: AbortSignal.timeout(22_000), redirect: "error",
  });
  if (!response.ok) throw new Error("Europe PMC HTTP " + response.status);
  const data = await response.json() as SearchResponse;
  const rows = data.resultList?.result;
  if (!Number.isSafeInteger(data.hitCount) || data.hitCount < 0 || !Array.isArray(rows)) {
    throw new Error("Invalid Europe PMC result");
  }
  const next = data.nextCursorMark;
  const nextCursor = next && next !== cursor && rows.length === limit && data.hitCount > limit ? next : null;
  return {
    total: data.hitCount, nextCursor, updatedAt: new Date().toISOString(),
    papers: rows.map(paper).filter((row): row is Paper => row !== null),
  };
}
