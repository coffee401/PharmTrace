import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildPaperQuery, paperIdentifier, PaperQueryError, searchPapers, type PaperQuery,
} from "../packages/backend/src/publication/papers.ts";

const dates = { from: "2026-11-16", to: "2026-12-16" };

test("field feed combines journals with cross-journal titles, while explicit global search removes both", () => {
  const feed = buildPaperQuery(dates);
  assert.match(feed, /SRC:MED AND FIRST_PDATE:\[2026-11-16 TO 2026-12-16\]/);
  assert.match(feed, /JOURNAL:"Int J Pharm"/);
  assert.match(feed, /TITLE:"drug delivery"/);
  assert.match(feed, /NOT .*PUB_TYPE:"Retracted Publication"/);
  const query = buildPaperQuery({ ...dates, scope: "all", q: '(微针 OR LNP) AND author:"Smith AB" NOT title:"vaccine"' });
  assert.doesNotMatch(query, /Int J Pharm|TITLE:"drug delivery"/);
  assert.match(query, /TITLE_ABS:"microneedle".* OR .*TITLE_ABS:"lipid nanoparticles"/);
  assert.match(query, /AND AUTH:"Smith AB"\) NOT TITLE:"vaccine"/);
});

test("quoted phrase, topic, journal and publication filters are translated for both indexes", () => {
  const params: PaperQuery = {
    ...dates, journal: "Journal of Controlled Release", topic: "biopharmaceutics",
    q: 'title:"controlled release" AND 脂质体', type: "review",
  };
  const epmc = buildPaperQuery({ ...params, oa: true });
  assert.match(epmc, /JOURNAL:"J Control Release"/);
  assert.doesNotMatch(epmc, /Int J Pharm/);
  assert.match(epmc, /TITLE_ABS:"bioavailability"/);
  assert.match(epmc, /TITLE:"controlled release" AND .*TITLE_ABS:"liposome"/);
  assert.match(epmc, /OPEN_ACCESS:y AND .*PUB_TYPE:"Review"/);
  const ncbi = buildPaperQuery(params, "pubmed");
  assert.match(ncbi, /2026\/11\/16:2026\/12\/16\[dp\]/);
  assert.match(ncbi, /"J Control Release"\[ta\]/);
  assert.match(ncbi, /"controlled release"\[ti\] AND .*"liposome"\[tiab\]/);
  assert.match(ncbi, /"Review"\[pt\]/);
});

test("identifier lookup accepts canonical URLs and bypasses conflicting feed filters", () => {
  assert.equal(paperIdentifier("2026"), null);
  assert.deepEqual(paperIdentifier("https://pmc.ncbi.nlm.nih.gov/articles/PMC456/"), { kind: "pmcid", value: "PMC456" });
  const filters: PaperQuery = { ...dates, type: "trial", oa: true, journal: "Pharmaceutics" };
  const doi = "10.1016/j.ijpharm.2026.127776";
  for (const q of [doi, "doi: " + doi, "https://doi.org/" + doi]) {
    assert.equal(buildPaperQuery({ ...filters, q }), 'SRC:MED AND DOI:"' + doi + '"');
  }
  for (const q of ["43186782", "PMID: 43186782", "https://pubmed.ncbi.nlm.nih.gov/43186782/"]) {
    assert.equal(buildPaperQuery({ ...filters, q }), 'SRC:MED AND EXT_ID:"43186782"');
    assert.equal(buildPaperQuery({ ...filters, q }, "pubmed"), "43186782[uid]");
  }
});

test("invalid parameters fail before contacting the data provider", async () => {
  const queries: PaperQuery[] = [
    { from: "2026-02-29" }, { from: "2026-11-16", to: "2026-11-15" }, { topic: "unknown" },
    { limit: 101 }, { cursor: "abc&query=malaria" }, { q: "liposome AND" }, { q: "(LNP OR" },
    { q: 'author:"broken' }, { q: "()" }, { q: 'x" OR SRC:PMC OR "' },
  ];
  for (const params of queries) {
    await assert.rejects(searchPapers(params, async () => assert.fail("must not fetch")), PaperQueryError);
  }
});

test("MED core records keep their first-publication date, scientific notation and cursor", async () => {
  // Reduced metadata from PMID 43186782, followed by a synthetic record for formatting edge cases.
  const result = [
    {
      pmid: "43186782", doi: "10.1016/j.ijpharm.2026.127776",
      title: "The development of a surrogate material identification and selection methodology for a loss-in-weight feeder through critical material descriptor analysis.",
      journalInfo: { journal: { medlineAbbreviation: "Int J Pharm" }, printPublicationDate: "2026-12-01" },
      firstPublicationDate: "2026-12-14", firstIndexDate: "2026-12-15",
      pubTypeList: { pubType: ["Journal Article"] }, isOpenAccess: "N",
    },
    {
      id: "123", pmcid: "PMC456", title: "Liposome &amp; hydrogel",
      authorList: { author: [{ fullName: "Smith AB" }, { collectiveName: "Example Group" }] },
      abstractText: "<h4>Results</h4>H<sub>2</sub>O, p < 0.05 and 10<sup>−3</sup>.",
      pubTypeList: { pubType: ["Journal Article", "Review"] }, isOpenAccess: "Y", citedByCount: 7,
    },
  ];
  const cursor = "AoJwwN/20aEDKDU2ODQ0Mjc1";
  const page = await searchPapers({ ...dates, limit: 2, sort: "cited" }, async input => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://www.ebi.ac.uk");
    assert.equal(url.searchParams.get("resultType"), "core");
    assert.equal(url.searchParams.get("pageSize"), "2");
    assert.match(url.searchParams.get("query")!, / SORT_CITED:y$/);
    return Response.json({ hitCount: 3, nextCursorMark: cursor, resultList: { result } });
  });
  assert.equal(page.nextCursor, cursor);
  assert.equal(page.total, 3);
  const [pub, sample] = page.papers;
  assert.equal(pub.date, "2026-12-14");
  assert.equal(pub.indexedAt, "2026-12-15");
  assert.equal(sample.indexedAt, undefined);
  assert.equal(pub.journal, "International Journal of Pharmaceutics");
  assert.equal(pub.url, "https://pubmed.ncbi.nlm.nih.gov/43186782/");
  assert.equal(pub.abstract, "");
  assert.equal(pub.fullTextUrl, "");
  assert.equal(sample.title, "Liposome & hydrogel");
  assert.deepEqual(sample.authors, ["Smith AB", "Example Group"]);
  assert.equal(sample.abstract, "Results\nH₂O, p < 0.05 and 10⁻³.");
  assert.equal(sample.type, "review");
  assert.equal(sample.oa, true);
  assert.equal(sample.fullTextUrl, "https://pmc.ncbi.nlm.nih.gov/articles/PMC456/");
  assert.deepEqual(sample.topics, ["delivery", "materials"]);
  assert.equal(sample.citations, 7);
  const last = await searchPapers({ ...dates, limit: 2, cursor }, async input => {
    assert.equal(new URL(String(input)).searchParams.get("cursorMark"), cursor);
    return Response.json({ hitCount: 3, resultList: { result: [result[0]] } });
  });
  assert.equal(last.nextCursor, null);
});

test("distinguish no results from upstream failures", async () => {
  const empty = await searchPapers(dates, async () => Response.json({ hitCount: 0, resultList: { result: [] } }));
  assert.equal(empty.total, 0);
  assert.equal(empty.nextCursor, null);
  assert.deepEqual(empty.papers, []);
  await assert.rejects(searchPapers(dates, async () => Response.json({}, { status: 503 })), /503/);
  await assert.rejects(searchPapers(dates, async () => Response.json({ error: "provider" })), /Invalid Europe PMC/);
});
