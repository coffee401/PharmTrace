import assert from "node:assert/strict";
import { test } from "node:test";
import { PaperQueryError, type Paper } from "@aihot/contracts/papers";
import { searchCrossref } from "@aihot/backend/publication/crossref";
import { loadPubMedTimes, parsePubMed, searchPubMed } from "@aihot/backend/publication/pubmed";
import { parseParams, retrieve } from "../api/query.ts";
import {
  bibtex,
  citation,
  digest,
  doiLink,
  empty,
  forSource,
  groupPapers,
  initial,
  isoDay,
  mergeBackup,
  paperKey,
  queryParams,
  ris,
  searchFor,
  unique,
  type Shelf,
  type Watch,
} from "../library.ts";

const item: Paper = {
  id: "12345678",
  pmid: "12345678",
  pmcid: "",
  doi: "10.1234/Test_A",
  title: "A & B: 10% of Example_A.",
  authors: ["Zhang L", "Chen D"],
  journal: "Example Journal",
  date: "2024-02-29",
  abstract: "First line.\nSecond line.",
  topics: ["delivery", "materials"],
  type: "research",
  url: "https://pubmed.ncbi.nlm.nih.gov/12345678/",
  fullTextUrl: "",
  oa: false,
  citations: 0,
};
const other: Paper = {
  ...item,
  id: "23456789",
  pmid: "23456789",
  doi: "",
  title: "Another article.",
  topics: [],
  date: "2020",
  url: "https://pubmed.ncbi.nlm.nih.gov/23456789/",
};

test("Beijing midnight advances an inclusive range across leap day and a year boundary", () => {
  const midnight = Date.parse("2024-02-29T16:00:00Z");
  assert.equal(isoDay(0, midnight - 1), "2024-02-29");
  assert.equal(isoDay(0, midnight), "2024-03-01");
  const range = queryParams({ ...initial, days: 7 }, midnight);
  assert.equal(range.get("from"), "2024-02-24");
  assert.equal(range.get("to"), "2024-03-01");
  const nextYear = queryParams(initial, Date.parse("2025-12-31T16:00:00Z"));
  assert.equal(nextYear.get("from"), "2025-12-03");
  assert.equal(nextYear.get("to"), "2026-01-01");
  const fixed = queryParams({ ...initial, days: -1, from: "2020-02-29", to: "2020-03-02" }, midnight);
  assert.deepEqual([fixed.get("from"), fixed.get("to")], ["2020-02-29", "2020-03-02"]);
});

test("search opens all years and disciplines, preserving explicit filters except on identifier lookup", () => {
  const fresh = searchFor(initial, "  脂质体 OR 微针  ");
  assert.equal(fresh.q, "脂质体 OR 微针");
  assert.equal(fresh.scope, "all");
  assert.equal(fresh.sort, "relevance");
  assert.equal(queryParams(fresh).has("from"), false);
  const filtered = searchFor({ ...initial, days: 7, topic: "delivery", oa: true }, "LNP");
  assert.equal(filtered.days, 7);
  assert.equal(filtered.topic, "delivery");
  assert.equal(filtered.oa, true);
  for (const q of ["PMID: 12345678", "https://doi.org/10.1234/Test_A"]) {
    const exact = queryParams(searchFor(filtered, q));
    assert.equal(exact.get("q"), q);
    for (const key of ["from", "to", "topic", "oa"]) assert.equal(exact.has(key), false);
  }
  const ncbi = forSource({ ...filtered, sort: "cited" }, "ncbi");
  assert.equal(ncbi.sort, "relevance");
  assert.equal(ncbi.oa, false);
  const crossref = queryParams(forSource({ ...filtered, type: "review" }, "crossref"));
  for (const key of ["topic", "type", "oa"]) assert.equal(crossref.has(key), false);
});

test("merging results deduplicates DOI case variants and PMID-only records before grouping", () => {
  const crossref = { ...item, pmid: "", id: "doi:10.1234/test_a", doi: "10.1234/test_a" };
  const pubmedOnly = { ...item, doi: "" };
  const papers = [item, crossref, other, pubmedOnly, other];
  assert.equal(paperKey(item), paperKey(crossref));
  assert.notEqual(paperKey(other), paperKey(pubmedOnly));
  assert.deepEqual(unique(papers), [item, other]);
  assert.deepEqual(groupPapers(papers), [
    ["药物递送", [item]],
    ["其他方向", [other]],
  ]);
  const report = digest(papers, "期刊组会");
  assert.match(report, /^# 期刊组会/);
  assert.equal(report.split(item.title).length, 2);
  assert.ok(report.includes(doiLink(item.doi)) && report.includes(other.url));
});

test("citation, BibTeX and RIS preserve identity, escape delimiters and respect date precision", () => {
  assert.equal(doiLink("10.1234/ABC#ref?x"), "https://doi.org/10.1234/ABC%23ref%3Fx");
  assert.ok(citation(item).includes("Zhang L, Chen D. " + item.title + " " + item.journal));
  assert.ok(citation(other).endsWith(other.url));
  const bib = bibtex(item);
  assert.ok(bib.includes("A \\& B: 10\\% of Example\\_A."));
  assert.ok(bib.includes("Zhang L and Chen D"));
  assert.ok(bib.includes("year = {2024}"));
  assert.doesNotMatch(bibtex(other), /\bdoi =/);
  const lines = ris(item).trimEnd().split("\r\n");
  assert.equal(lines[0], "TY  - JOUR");
  assert.deepEqual(
    lines.filter((l) => l.startsWith("AU ")),
    ["AU  - Zhang L", "AU  - Chen D"],
  );
  assert.ok(lines.includes("DA  - 2024/02/29"));
  assert.ok(lines.includes("AB  - First line. Second line."));
  assert.equal(lines.at(-1), "ER  -");
  assert.match(ris(other), /DA  - 2020\r\n/);
  assert.doesNotMatch(ris(other), /\r\nDO  -/);
});

const watch: Watch = {
  id: "watch1",
  name: "原有追踪",
  filters: initial,
  last: "2026-01-02T08:00:00Z",
  seen: [paperKey(item)],
};

test("backup merge is idempotent and does not overwrite notes or existing watches", () => {
  const current: Shelf = {
    saved: [item],
    read: [paperKey(item)],
    notes: { [paperKey(item)]: "本机批注" },
    watches: [watch],
  };
  const backup = {
    version: 1,
    saved: [other, item],
    read: [paperKey(item), paperKey(other)],
    notes: { [paperKey(item)]: "旧批注", [paperKey(other)]: "补充" },
    watches: [
      { ...watch, name: "旧名称" },
      { ...watch, id: "watch2", name: "新增追踪" },
    ],
  };
  const merged = mergeBackup(current, backup);
  assert.deepEqual(merged.saved, [item, other]);
  assert.deepEqual(merged.read, [paperKey(item), paperKey(other)]);
  assert.equal(merged.notes[paperKey(item)], "本机批注");
  assert.equal(merged.notes[paperKey(other)], "补充");
  assert.deepEqual(
    merged.watches.map((w) => w.name),
    ["原有追踪", "新增追踪"],
  );
  assert.deepEqual(mergeBackup(merged, backup), merged);
  assert.deepEqual(current.saved, [item]);
});

test("backup import rejects unsafe links, malformed records and unsupported watch providers", () => {
  const backup = { version: 1, ...empty };
  for (const fields of [
    { version: 2 },
    { saved: [{ ...item, url: "javascript:void(0)" }] },
    { saved: [{ ...item, fullTextUrl: "file:///example" }] },
    { saved: [{ ...item, authors: [null] }] },
    { saved: [{ ...item, pmid: "", doi: "" }] },
    { read: [true] },
    { notes: { key: {} } },
    { watches: [{ ...watch, filters: { ...initial, source: "unknown" } }] },
    { watches: [{ ...watch, seen: [null] }] },
  ])
    assert.throws(() => mergeBackup(empty, { ...backup, ...fields }));
});

test("HTTP query parsing rejects bad dates, ambiguous multi-value input and unsupported source filters", () => {
  const { source, params } = parseParams({ q: " 微针 ", oa: "true", topic: "delivery", type: "trial", sort: "cited" });
  assert.equal(source, "epmc");
  assert.equal(params.q, "微针");
  assert.equal(params.oa, true);
  assert.equal(params.type, "trial");
  for (const raw of [
    { from: "2026-02-29" },
    { from: "2026-03-01", to: "2026-02-28" },
    { q: ["a", "b"] },
    { q: "a\nb" },
    { source: "unknown" },
    { source: "crossref", oa: "true" },
    { source: "crossref", type: "trial" },
    { sort: "unknown" },
    { topic: "unknown" },
  ])
    assert.throws(() => parseParams(raw), PaperQueryError);
});

const record = `<PubmedArticle><MedlineCitation><PMID>12345678</PMID><Article>
  <Journal><JournalIssue><PubDate><Year>2024</Year><Month>Apr</Month></PubDate></JournalIssue>
    <Title>Example Journal</Title></Journal>
  <ArticleTitle>Microneedles and <i>hydrogel</i> research.</ArticleTitle>
  <Abstract><AbstractText Label="BACKGROUND">Example one.</AbstractText>
    <AbstractText Label="RESULTS">Example &amp; control.</AbstractText></Abstract>
  <AuthorList><Author><LastName>Chen</LastName><ForeName>Jing</ForeName></Author>
    <Author><CollectiveName>Working Group</CollectiveName></Author></AuthorList>
  <PublicationTypeList><PublicationType>Journal Article</PublicationType>
    <PublicationType>Randomized Controlled Trial</PublicationType></PublicationTypeList>
  <ArticleDate DateType="Electronic"><Year>2024</Year><Month>02</Month><Day>29</Day></ArticleDate>
</Article></MedlineCitation><PubmedData><ArticleIdList>
  <ArticleId IdType="doi">10.1234/Test_A</ArticleId><ArticleId IdType="pmc">PMC456</ArticleId>
</ArticleIdList></PubmedData></PubmedArticle>`;
const xml = "<PubmedArticleSet>" + record + "</PubmedArticleSet>";

test("PubMed XML preserves structured abstracts, group authors, identifiers and electronic dates", () => {
  const [paper] = parsePubMed(xml);
  assert.equal(paper.date, "2024-02-29");
  assert.equal(paper.doi, item.doi);
  assert.equal(paper.pmid, item.pmid);
  assert.equal(paper.fullTextUrl, "https://pmc.ncbi.nlm.nih.gov/articles/PMC456/");
  assert.equal(paper.oa, false);
  assert.equal(paper.type, "trial");
  assert.equal(paper.title, "Microneedles and hydrogel research.");
  assert.deepEqual(paper.authors, ["Jing Chen", "Working Group"]);
  assert.deepEqual(paper.topics, ["delivery", "materials"]);
  assert.match(paper.abstract, /BACKGROUND.*Example one\.\s+RESULTS.*Example & control\./);
  const dated = xml
    .replace(/<ArticleDate[\s\S]*?<\/ArticleDate>/, "")
    .replace("Randomized Controlled Trial", "Systematic Review");
  assert.equal(parsePubMed(dated)[0].date, "2024-04");
  assert.equal(parsePubMed(dated)[0].type, "review");
  assert.throws(() => parsePubMed("<ERROR>provider unavailable</ERROR>"));
});

test("offline NCBI search carries date, sort and page offset into ESearch and fetches only returned IDs", async () => {
  const requests: URL[] = [];
  const page = await searchPubMed(
    { scope: "all", q: "微针", from: "2024-02-01", to: "2024-02-29", sort: "relevance", limit: 1, cursor: "1" },
    async (input) => {
      const url = new URL(String(input));
      requests.push(url);
      if (url.pathname.endsWith("/esearch.fcgi"))
        return Response.json({ esearchresult: { idlist: [item.pmid], count: "3" } });
      if (url.pathname.endsWith("/efetch.fcgi")) return new Response(xml);
      return assert.fail("unexpected endpoint");
    },
  );
  assert.equal(requests.length, 2);
  const search = requests[0].searchParams;
  assert.equal(search.get("sort"), "relevance");
  assert.equal(search.get("retstart"), "1");
  assert.equal(search.get("retmax"), "1");
  assert.match(search.get("term")!, /microneedle/);
  assert.match(search.get("term")!, /2024\/02\/01:2024\/02\/29\[dp\]/);
  assert.equal(requests[1].searchParams.get("id"), item.pmid);
  assert.equal(page.papers[0].pmid, item.pmid);
  assert.equal(page.nextCursor, "2");
  assert.equal(page.total, 3);
  for (const invalid of [{ cursor: "9999" }, { oa: true }, { sort: "cited" as const }]) {
    await assert.rejects(
      searchPubMed(invalid, async () => assert.fail("must not fetch")),
      PaperQueryError,
    );
  }
});

function withHistory(id: string, clock: string) {
  return record.replace(item.pmid, id).replace("<PubmedData>", [
    "<PubmedData><History>",
    '<PubMedPubDate PubStatus="entrez"><Year>2024</Year><Month>2</Month><Day>29</Day><Hour>23</Hour><Minute>5</Minute></PubMedPubDate>',
    '<PubMedPubDate PubStatus="pubmed"><Year>2024</Year><Month>3</Month><Day>1</Day>' + clock + "</PubMedPubDate>",
    "</History>",
  ].join(""));
}

test("PubMed reports the recorded entry time, distinct from publication and Entrez record creation", async () => {
  const batch = "<PubmedArticleSet>" + [
    withHistory("1", "<Hour>7</Hour><Minute>3</Minute>"),
    withHistory("2", ""), withHistory("3", "<Hour>7</Hour>"),
    withHistory("4", "<Hour>0</Hour><Minute>0</Minute>"), record,
  ].join("") + "</PubmedArticleSet>";
  const [full, day, partial, midnight, missing] = parsePubMed(batch);
  assert.equal(full.date, "2024-02-29");
  assert.equal(full.indexedAt, "2024-03-01T07:03");
  assert.equal(day.indexedAt, "2024-03-01");
  assert.equal(partial.indexedAt, "2024-03-01");
  assert.equal(midnight.indexedAt, "2024-03-01T00:00");
  assert.equal(missing.indexedAt, undefined);
  const ids = ["1", "2", "3", "1", item.pmid];
  const times = await loadPubMedTimes(ids, async input => {
    const url = new URL(String(input));
    assert.ok(url.pathname.endsWith("/efetch.fcgi"));
    assert.equal(url.searchParams.get("id"), "1,2,3," + item.pmid);
    return new Response(batch);
  });
  assert.deepEqual(times, { "1": "2024-03-01T07:03", "2": "2024-03-01", "3": "2024-03-01" });
  for (const invalid of [[], ["1,2"], ["0"], ["-1"], Array(21).fill("1")]) {
    await assert.rejects(loadPubMedTimes(invalid, async () => assert.fail("must not fetch")), PaperQueryError);
  }
});

test("entry timeline asks PubMed to filter the whole index by EDAT without overriding its default order", async () => {
  const result = await searchPubMed({ clock: "entry", from: "2024-03-01", to: "2024-03-02" }, async input => {
    const params = new URL(String(input)).searchParams;
    assert.match(params.get("term")!, /2024\/03\/01:2024\/03\/02\[edat\]/);
    assert.doesNotMatch(params.get("term")!, /\[dp\]/);
    assert.equal(params.has("sort"), false);
    return Response.json({ esearchresult: { idlist: [], count: "0" } });
  });
  assert.equal(result.total, 0);
});

test("Crossref uses the initial DOI registration in UTC and never substitutes a publication date or last update", async () => {
  const work = { DOI: "10.1234/Test_A", title: ["Example"], published: { "date-parts": [[2024, 2, 29]] },
    deposited: { "date-time": "2025-11-28T08:00:00Z" } };
  const reply = await searchCrossref({ scope: "all" }, async () => Response.json({ message: {
    "total-results": 3, items: [
      { ...work, created: { "date-time": "2024-03-03T02:15:08+08:00" } },
      { ...work, DOI: "10.1234/Test_B" },
      { ...work, DOI: "10.1234/Test_C", created: { "date-time": "2024-03-04" } },
    ],
  } }));
  assert.equal(reply.papers[0].date, "2024-02-29");
  assert.deepEqual(reply.papers.map(p => p.indexedAt), ["2024-03-02T18:15", undefined, undefined]);
});

test("only unpaginated searches with compatible filters can fall back from Europe PMC to PubMed", async (t) => {
  const hosts: string[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL) => {
    const host = new URL(input).hostname;
    hosts.push(host);
    if (host === "www.ebi.ac.uk") return new Response(null, { status: 503 });
    if (host === "eutils.ncbi.nlm.nih.gov") return Response.json({ esearchresult: { idlist: [], count: "0" } });
    return assert.fail("unexpected provider");
  });
  for (const raw of [{ oa: "true" }, { sort: "cited" }, { cursor: "next" }]) {
    await assert.rejects(retrieve(raw));
  }
  assert.deepEqual(hosts, ["www.ebi.ac.uk", "www.ebi.ac.uk", "www.ebi.ac.uk"]);
  const fallback = await retrieve({ q: "microneedles" });
  assert.equal(fallback.source, "ncbi");
  assert.equal(fallback.total, 0);
  assert.equal(hosts.at(-1), "eutils.ncbi.nlm.nih.gov");
});
