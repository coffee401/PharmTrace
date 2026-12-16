// Topic pages: which articles a topic takes, and their counts.
// Written before the code, from the ways it can go wrong:
// - a company topic takes an article about another company that only mentions it (several subjects,
//   its name nowhere in the title), or drops one about it whose title names it in English, in another
//   case, next to Chinese text, or only by a product (it is the article's only subject);
// - a Latin name matches inside another word ("ICHthyosis" is not Meta); a headline naming a company
//   that is not a subject of the article gets in;
// - a technical-direction topic stops taking its tags;
// - withdrawn or not yet released articles appear in a list or a count;
// - an article or story page names a topic its reports do not belong to;
// - an article page cannot tell which of its tags are a topic's own, so they link to filtered lists;
// - a topic without content has no page, or an unknown slug or a page past the end has one.
import { fact, mediaSource as MEDIA, officialSource as OFFICIAL, report, story, topicTag as T } from "./topic-fixtures.ts";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ENGLISH } from "@aihot/contracts/english";
import { beijingDate, beijingMidnight } from "@aihot/contracts/time";
import type { TopicPageRow } from "@aihot/contracts/site";
import { closeDb, sql } from "@aihot/backend/db";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { installModules } from "@aihot/backend/modules";
import { leadRowOf } from "@aihot/backend/publication/timeline";
import { TOPICS, loadTopicPage, listTopicSummaries, topicsOfStory } from "@aihot/backend/publication/topics";
import { buildApp } from "../apps/api/src/app.ts";

const app = await buildApp();

before(async () => {
  await sql`INSERT INTO sources (id, name, kind, tier, participation_mode, next_fetch_at) VALUES
    (${OFFICIAL}, 'Official', 'rss', 'T1', 'editorial', '2100-01-01'),
    (${MEDIA}, 'Media', 'rss', 'T2', 'editorial', '2100-01-01')`;
});
after(async () => {
  await app.close();
  await stopBoss();
  await closeDb();
});

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000);
const ids = (items: Array<{ id: string }>) => items.map((i) => i.id);
const page = async (slug: string, p = 1) => {
  const data = await loadTopicPage(slug, p, new Date());
  assert.ok(data, `${slug} page ${p}`);
  return data;
};
/** Every article of a topic, over all its pages. */
async function members(slug: string): Promise<string[]> {
  const first = await page(slug);
  const out = ids(first.items);
  for (let p = 2; p <= first.pageCount; p++) out.push(...ids((await page(slug, p)).items));
  return out;
}

test("a company topic takes the articles about it, not the ones that only mention it", async () => {
  const about = await report({ at: hoursAgo(30), title: `辅料比较研究 ${T}`, subjects: ["ema"] });
  const product = await report({ at: hoursAgo(31), title: `缓释制剂评价 ${T}`, subjects: ["ema"] });
  const english = await report({ at: hoursAgo(32), title: `新研究发表 ${T}`, originalTitle: `EMA publishes a study ${T}`, subjects: ["ema", "fda"] });
  const subpoena = await report({ at: hoursAgo(33), title: `期刊发表 FDA 的研究 ${T}`, subjects: ["fda", "ema", "edqm"] });
  const lowerCase = await report({ at: hoursAgo(34), title: `fda 公布新的安全框架 ${T}`, subjects: ["fda", "ema"] });
  const pact = await report({ at: hoursAgo(35), title: `多家机构讨论方法验证 ${T}`, subjects: ["fda", "ema", "usp"] });
  const metadata = await report({ at: hoursAgo(36), title: `ICHthyosis 标准发布，FDA 参与 ${T}`, subjects: ["ich", "fda"] });
  const adjacent = await report({ at: hoursAgo(37), title: `发布ICH的新指南 ${T}`, subjects: ["ich", "fda"] });
  const headline = await report({ at: hoursAgo(38), title: `EMA 被一篇盘点提到 ${T}`, subjects: ["usp"] });
  const agent = await report({ at: hoursAgo(39), title: `纳米递送研究发表 ${T}`, tags: ["纳米递送"] });

  const ema = await members("ema");
  for (const id of [about, product, english]) assert.ok(ema.includes(id), "about EMA");
  for (const id of [subpoena, lowerCase, pact, headline]) assert.ok(!ema.includes(id), "only mentions EMA");
  const fda = await members("fda");
  for (const id of [subpoena, lowerCase, metadata]) assert.ok(fda.includes(id), "about FDA");
  for (const id of [english, pact]) assert.ok(!fda.includes(id), "only mentions FDA");
  const ich = await members("ich");
  assert.ok(ich.includes(adjacent), "ICH next to Chinese text");
  assert.ok(!ich.includes(metadata), "ICHthyosis is not ICH");
  assert.ok((await members("nano-delivery")).includes(agent), "a technical direction takes its tag");

  // The article page names the topics it belongs to.
  const topicsOf = async (id: string) => {
    const res = await app.inject({ method: "GET", url: `/api/site/items/${id}` });
    return (JSON.parse(res.body) as { topics: Array<{ slug: string }> }).topics.map((t) => t.slug);
  };
  assert.deepEqual(await topicsOf(about), ["ema", "original-research"]);
  assert.deepEqual(await topicsOf(subpoena), ["fda", "original-research"]);
  assert.deepEqual(await topicsOf(pact), ["original-research"]);
  assert.deepEqual(await topicsOf(agent), ["nano-delivery", "original-research"]);
});

test("an article page says which of its tags are a topic's own", async () => {
  // A direction's or a form's tags, and the tag cards show for a company (its subject tag is never shown).
  const id = await report({ at: hoursAgo(3), title: `EMA 纳米递送研究 ${T}`, subjects: ["ema", "fda"], tags: ["纳米递送", "核酸递送", "EMA", "FDA", "框架"] });
  const res = await app.inject({ method: "GET", url: `/api/site/items/${id}` });
  const body = JSON.parse(res.body) as { tags: string[]; tagTopics: Record<string, string>; topics: Array<{ slug: string }> };
  assert.deepEqual(body.tags, ["原始研究", "纳米递送", "核酸递送", "EMA", "FDA", "框架"]);
  assert.deepEqual(body.tagTopics, { "原始研究": "original-research", 纳米递送: "nano-delivery", "核酸递送": "nucleic-acids", EMA: "ema", FDA: "fda" });
  // The company its title does not name is a topic of the tag, not of the article.
  assert.deepEqual(body.topics.map((t) => t.slug), ["ema", "nano-delivery", "nucleic-acids", "original-research"]);
});

test("renaming a company topic keeps its old full name usable for search", async () => {
  const id = await report({at: hoursAgo(2), title: `NMPA 发布研究 ${T}`, subjects: ['nmpa'], selected: false});
  for (const query of ['NMPA / 国家药监局', '国家药监局 / NMPA']) {
    const res = await app.inject({method: 'GET', url: `/api/site/pool?q=${encodeURIComponent(query)}`});
    assert.equal(res.statusCode, 200);
    assert.ok(ids(JSON.parse(res.body).items).includes(id), 'full company names must still find subject-tagged reports');
  }
});

test("a story page names the topics of its reports", async () => {
  const launch = await story(`纳米递送研究修订版发表 ${T}`);
  await report({ source: OFFICIAL, at: hoursAgo(26), title: `纳米递送研究修订版发表 ${T}`, tags: ["纳米递送"], fact: await fact(launch.id, "发布 V2") });
  assert.deepEqual(await topicsOfStory(launch.id), [{ slug: "nano-delivery", name: "纳米递送" }, { slug: "original-research", name: "原始研究" }]);
});

test("withdrawn articles stay out of lists and counts", async () => {
  const kept = await report({ at: hoursAgo(5), title: `NMPA 发布制剂研究 ${T}`, subjects: ["nmpa"] });
  const withdrawn = await report({ at: hoursAgo(4), title: `NMPA 撤回的消息 ${T}`, subjects: ["nmpa"] });
  await sql`UPDATE publications SET visibility = 'withdrawn' WHERE article_id = ${withdrawn}`;

  const data = await page("nmpa");
  assert.deepEqual(ids(data.items), [kept]);
  assert.equal(data.topic.total, 1);
  const summary = (await listTopicSummaries()).topics.find((t) => t.slug === "nmpa")!;
  assert.equal(summary.latest?.title, `NMPA 发布制剂研究 ${T}`, "the index shows the newest public article");
});

// A page past the end once had content: as a topic's pages shrink, its address leads to the last page, for
// now only (307), since the page comes back as the topic grows; a permanent redirect would outlive it.
test("every topic has a page; unknown topics have none, and a page past the end leads to the last one", async () => {
  const empty = await page("inhalation");
  assert.equal(empty.topic.indexable, false, "a topic without content is not indexed");
  assert.deepEqual(empty.items, []);
  assert.equal(await loadTopicPage("not-a-topic", 1, new Date()), null);
  assert.equal(await loadTopicPage("inhalation", 2, new Date()), null);
  for (const base of ["/api/site", ...(ENGLISH ? ["/api/site/en"] : [])]) {
    const past = await app.inject({ method: "GET", url: `${base}/topics/inhalation?page=2` });
    assert.equal(past.statusCode, 307, "for now, not for good");
    assert.equal(past.headers.location, `${base}/topics/inhalation?page=1`);
    assert.deepEqual(JSON.parse(past.body), { mergedInto: "1" });
    assert.equal((await app.inject({ method: "GET", url: `${base}/topics/not-a-topic?page=2` })).statusCode, 404);
  }
  const index = await app.inject({ method: "GET", url: "/api/site/topics" });
  const body = JSON.parse(index.body) as { groups: Array<{ key: string }>; topics: Array<{ slug: string }> };
  assert.deepEqual(body.groups.map((g) => g.key), ["company", "field", "genre"]);
  assert.deepEqual(body.topics.map((t) => t.slug).sort(), TOPICS.map((t) => t.slug).sort(), "the index lists every topic");
});

// Failure cases: an event's facts of one day each taking a row on a topic page; its lead or counts other than
// home's when the topic keeps the whole row; a fact outside the topic listed under the topic's, or leading
// its row; the owner's own article folded away; totals and pages still counting reports rather than rows.
test("a topic page shows an event's day as one row, led and counted as home leads and counts it", async () => {
  const own = `${OFFICIAL}-own`;
  await sql`INSERT INTO sources (id, name, kind, tier, participation_mode, next_fetch_at) VALUES (${own}, 'Own', 'rss', 'T2', 'editorial', '2100-01-01')`;
  installModules([{ name: "test-presentation", independentSelectedSources: [own] }]);
  try {
    // 10:00 Beijing three days ago and the hours after it: one Beijing day.
    const base = beijingMidnight(beijingDate(new Date(Date.now() - 3 * 86_400_000))).getTime() + 10 * 3600_000;
    const at = (h: number) => new Date(base + h * 3600_000);
    const pmda = (title: string) => ({ title: `${title} ${T}`, subjects: ["pmda"] });
    // An event the topic keeps whole: the launch (two sources), its listing, and the owner's article on the launch.
    const whole = await story(`GLM ${T}`);
    const launch = await fact(whole.id, "launch"), listing = await fact(whole.id, "listing");
    const released = await report({ ...pmda("PMDA 发布研究"), source: OFFICIAL, at: at(0), fact: launch });
    const covered = await report({ ...pmda("PMDA 研究在线发表"), at: at(1), fact: launch });
    const listed = await report({ ...pmda("PMDA 研究出现勘误"), at: at(2), fact: listing });
    const reviewed = await report({ ...pmda("讨论 PMDA 研究"), source: own, at: at(3), fact: launch });
    // An event the topic keeps part of: home leads that day with a fact outside the topic.
    const partial = await story(`Gemini ${T}`);
    const big = await fact(partial.id, "usp"), small = await fact(partial.id, "pmda");
    const google = await report({ title: `USP 发布标准草案 ${T}`, subjects: ["usp"], source: OFFICIAL, at: at(4), fact: big });
    await report({ title: `标准草案公布 ${T}`, subjects: ["usp"], at: at(5), fact: big });
    const joined = await report({ ...pmda("PMDA 参与标准修订"), at: at(6), fact: small });
    // Reports of other days, one row each: 21 seats in 20 rows, one page as rows (two as seats were).
    for (let i = 1; i <= 17; i++) await report({ ...pmda(`PMDA 动态 ${i}`), at: at(-24 * i) });

    const first = await page("pmda");
    const rows = new Map<string, TopicPageRow>();
    for (let p = 1; p <= first.pageCount; p++) {
      const data = p === 1 ? first : await page("pmda", p);
      data.items.forEach((it, i) => rows.set(it.id, data.rows![i]!));
    }
    const now = new Date();
    const home = (await leadRowOf(released, launch, now))!;
    assert.deepEqual(rows.get(released)?.developments?.map((d) => d.id), [listed], "the listing under the launch");
    assert.deepEqual(rows.get(released)?.group, home.group, "home's counts and members");
    assert.deepEqual(rows.get(released)?.developments, home.developments);
    assert.ok(!rows.has(listed) && !rows.has(covered), "neither a development nor a report its fact's seat does not hold takes a row");
    assert.ok(rows.has(reviewed) && !rows.get(reviewed)?.developments, "the owner's own article keeps a row of its own");
    assert.ok(!rows.has(google), "a fact outside the topic takes no row");
    assert.equal(rows.get(joined)?.developments, undefined, "nor sits under the topic's fact");
    assert.ok(Date.parse(rows.get(joined)!.anchorAt) >= at(6).getTime(), "placed by the topic's fact, not the earlier one outside it");
    assert.deepEqual((await leadRowOf(google, big, now))?.developments?.map((d) => d.id), [joined], "home leads that day with the other fact");
    assert.equal(rows.size, 20);
    assert.equal(first.topic.total, 20, "the total counts rows");
    assert.equal(first.pageCount, 1, "pages count rows");
    assert.equal(await loadTopicPage("pmda", 2, new Date()), null);
  } finally { installModules([]); }
});
