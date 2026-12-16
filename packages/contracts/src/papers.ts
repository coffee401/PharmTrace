export type PaperQuery = {
  q?: string;
  from?: string;
  to?: string;
  topic?: string;
  author?: string;
  journal?: string;
  type?: "research" | "review" | "trial";
  oa?: boolean;
  sort?: "latest" | "relevance" | "cited";
  cursor?: string;
  limit?: number;
  scope?: "field" | "all";
  clock?: "entry";
};

export function paperIdentifier(q: string): { kind: "doi" | "pmid" | "pmcid"; value: string } | null {
  const text = q.normalize("NFKC").trim();
  const doi = /^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)?(10\.\d{4,9}\/\S+)$/i.exec(text);
  if (doi) return { kind: "doi", value: doi[1] };
  const pmid = /^(?:https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/|pmid:?\s*)(\d{1,10})\/?$/i.exec(text);
  if (pmid || /^\d{5,10}$/.test(text)) return { kind: "pmid", value: pmid?.[1] ?? text };
  const pmcid = /^(?:pmcid:?\s*|https?:\/\/pmc\.ncbi\.nlm\.nih\.gov\/articles\/)?(PMC\d+)\/?$/i.exec(text);
  return pmcid ? { kind: "pmcid", value: pmcid[1].toUpperCase() } : null;
}

export type Paper = {
  id: string;
  pmid: string;
  pmcid: string;
  doi: string;
  title: string;
  authors: string[];
  journal: string;
  date: string;
  /** Provider's entry date or minute. PubMed uses its recorded clock, Crossref DOI creation uses UTC. */
  indexedAt?: string;
  abstract: string;
  type: "research" | "review" | "trial" | "article";
  oa: boolean;
  url: string;
  fullTextUrl: string;
  citations: number;
  topics: string[];
};

export type PaperPage = {
  total: number;
  nextCursor: string | null;
  papers: Paper[];
  updatedAt: string;
};

export class PaperQueryError extends Error {
  readonly statusCode = 400;
}

// Use MEDLINE abbreviations in requests, and display the journal's full title.
export const CORE_JOURNALS = [
  ["Journal of Controlled Release", "J Control Release"],
  ["International Journal of Pharmaceutics", "Int J Pharm"],
  ["Advanced Drug Delivery Reviews", "Adv Drug Deliv Rev"],
  ["Molecular Pharmaceutics", "Mol Pharm"],
  ["European Journal of Pharmaceutics and Biopharmaceutics", "Eur J Pharm Biopharm"],
  ["Pharmaceutical Research", "Pharm Res"],
  ["Journal of Pharmaceutical Sciences", "J Pharm Sci"],
  ["Pharmaceutics", "Pharmaceutics"],
  ["European Journal of Pharmaceutical Sciences", "Eur J Pharm Sci"],
  ["Drug Delivery and Translational Research", "Drug Deliv Transl Res"],
  ["AAPS PharmSciTech", "AAPS PharmSciTech"],
  ["International Journal of Pharmaceutics: X", "Int J Pharm X"],
];

export const JOURNALS = CORE_JOURNALS.map(([name]) => name);

// One vocabulary for search filters and for the non-exclusive labels on each record.
export const PAPER_TOPICS = [
  { key: "formulation", label: "制剂与处方", terms: ["formulation", "dosage form", "solid dispersion", "sustained release", "controlled release", "tablet", "capsule", "emulsion", "suspension"] },
  { key: "delivery", label: "药物递送", terms: ["drug delivery", "delivery system", "delivery vehicle", "gene delivery", "RNA delivery", "liposome", "liposomal", "lipid nanoparticle", "LNP", "nanocarrier", "microneedle", "transdermal"] },
  { key: "biopharmaceutics", label: "生物药剂学", terms: ["biopharmaceutics", "bioavailability", "bioequivalence", "pharmacokinetic", "permeability", "drug absorption", "dissolution", "IVIVC", "PBPK"] },
  { key: "materials", label: "辅料与材料", terms: ["excipient", "hydrogel", "polymer", "biomaterial", "surfactant", "chitosan", "cyclodextrin", "PLGA", "micelle"] },
  { key: "manufacturing", label: "工艺与质量", terms: ["manufacturing", "granulation", "tableting", "extrusion", "quality by design", "process analytical technology", "spray drying", "3D printing", "scale-up"] },
  { key: "stability", label: "稳定性与表征", terms: ["stability", "characterization", "characterisation", "solid state", "polymorph", "lyophilization", "freeze drying", "aggregation", "crystallinity"] },
];

export function paperTopics(title: string, abstract: string): string[] {
  const text = (title + " " + abstract).toLowerCase().replace(/[-‐‑–]/g, " ");
  return PAPER_TOPICS.filter(({ terms }) => terms.some((term) =>
    text.includes(term.toLowerCase().replaceAll("-", " ")))).map(({ key }) => key);
}
