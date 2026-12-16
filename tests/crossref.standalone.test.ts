import assert from "node:assert/strict";
import test from "node:test";
import { searchCrossref } from "../packages/backend/src/publication/crossref.ts";
import { PaperQueryError, type PaperQuery } from "../packages/contracts/src/papers.ts";

const work = {
  DOI: "10.1234/ABC.1", type: "journal-article", title: ["Liposome &amp; H<sub>2</sub>O"],
  "container-title": ["Journal of Controlled Release"], "is-referenced-by-count": 12,
  author: [{ given: "A", family: "Wang" }, { name: "Example Consortium" }],
  published: { "date-parts": [[2025, 4]] },
  abstract: "<jats:p>Drug delivery &lt; 20%.</jats:p><jats:p>Control &gt; 35%.</jats:p>",
  link: [{ URL: "https://example.org/text-mining" }],
};

function mock(message: unknown, inspect?: (url: URL) => void): typeof fetch {
  return async (input) => {
    inspect?.(new URL(String(input)));
    return Response.json({ message });
  };
}

test("an exact DOI bypasses the time filter and preserves publisher date precision", async () => {
  const page = await searchCrossref({ q: "https://doi.org/10.1234/ABC.1", from: "2026-03-01" }, mock(work, (url) => {
    assert.equal(url.origin, "https://api.crossref.org");
    assert.equal(decodeURIComponent(url.pathname), "/works/10.1234/ABC.1");
    assert.equal(url.search, "");
  }));
  const [paper] = page.papers;
  assert.equal(page.total, 1);
  assert.equal(page.nextCursor, null);
  assert.equal(paper.id, "doi:10.1234/abc.1");
  assert.equal(paper.url, "https://doi.org/10.1234/abc.1");
  assert.equal(paper.type, "article");
  assert.equal(paper.title, "Liposome & H₂O");
  assert.equal(paper.abstract, "Drug delivery < 20%.\nControl > 35%.");
  assert.deepEqual(paper.authors, ["A Wang", "Example Consortium"]);
  assert.equal(paper.date, "2025-04");
  assert.equal(paper.citations, 12);
  assert.ok(paper.topics.includes("delivery"));
  assert.equal(paper.oa, false);
  assert.equal(paper.fullTextUrl, "");
  assert.equal(paper.pmid, "");
});

test("Crossref combines bibliographic and author queries with exact journal and inclusive date filters", async () => {
  const params: PaperQuery = {
    q: "solid dispersion", author: "Wang A", journal: "J Control Release", sort: "cited",
    from: "2025-01-01", to: "2025-12-31", limit: 2,
  };
  const first = await searchCrossref(params, mock({ items: [work, { DOI: "10.1234/no-title" }], "total-results": 3 }, (url) => {
    const q = url.searchParams;
    assert.equal(q.get("query.bibliographic"), "solid dispersion");
    assert.equal(q.get("query.author"), "Wang A");
    assert.equal(q.get("sort"), "is-referenced-by-count");
    assert.deepEqual(q.get("filter")?.split(",").sort(), [
      "type:journal-article", "container-title:Journal of Controlled Release",
      "from-pub-date:2025-01-01", "until-pub-date:2025-12-31",
    ].sort());
  }));
  assert.equal(first.papers.length, 1);
  assert.equal(first.total, 3);
  assert.ok(first.nextCursor);
  const next = await searchCrossref({ ...params, cursor: first.nextCursor }, mock({
    items: [{ DOI: "10.1234/DEF", title: ["Next"], issued: { "date-parts": [[2025]] } }], "total-results": 3,
  }, (url) => assert.equal(url.searchParams.get("offset"), "2")));
  assert.equal(next.nextCursor, null);
  assert.equal(next.papers[0].date, "2025");
  assert.equal(next.papers[0].abstract, "");
});

test("the default feed restricts journals while an all-scope author query searches across journals", async () => {
  const empty = { items: [], "total-results": 0 };
  await searchCrossref({}, mock(empty, (url) => {
    assert.match(url.searchParams.get("filter")!, /container-title:Journal of Controlled Release/);
    assert.equal(url.searchParams.get("sort"), "published");
  }));
  await searchCrossref({ q: 'author:"Smith AB"', scope: "all", sort: "relevance" }, mock(empty, (url) => {
    assert.equal(url.searchParams.get("filter"), "type:journal-article");
    assert.equal(url.searchParams.get("query.author"), "Smith AB");
    assert.equal(url.searchParams.get("sort"), "relevance");
  }));
});

test("Chinese concepts expand to a bibliographic term without constraining the full-index search", async () => {
  await searchCrossref({ q: "脂质纳米粒", scope: "all" }, mock({ items: [], "total-results": 0 }, (url) => {
    assert.equal(url.searchParams.get("query.bibliographic"), "lipid nanoparticle");
    assert.equal(url.searchParams.get("filter"), "type:journal-article");
  }));
});

test("invalid dates, pagination and unsupported filters are reported before any network request", async () => {
  for (const params of [
    { from: "2026-02-29" }, { from: "2025-06-01", to: "2025-01-01" }, { cursor: "10000" },
    { limit: -1 }, { q: "LNP AND oral" }, { topic: "delivery" }, { oa: true }, { journal: "Journal,doi:10.1234/abc" },
  ]) {
    await assert.rejects(searchCrossref(params, async () => assert.fail("unexpected fetch")), PaperQueryError);
  }
});

test("missing DOIs yield no results and a service error is not represented as an empty search", async () => {
  const q = "doi:10.1234/xyz";
  const missing = await searchCrossref({ q }, async () => new Response(null, { status: 404 }));
  assert.deepEqual(missing.papers, []);
  await assert.rejects(searchCrossref({ q }, async () => new Response(null, { status: 503 })), /503/);
  await assert.rejects(searchCrossref({}, mock({})), /Crossref/);
});
