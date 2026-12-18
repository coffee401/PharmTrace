"""Offline tests for identity, publication dates, coverage, translations and recovery."""
import io, json, sys, unittest
from contextlib import redirect_stdout
from datetime import datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from harvest import text, doi_id, ymd, pubmed_row, crossref_row, safe_url, add_abstract, TODAY
from update import run, Catalog, sanitize, read_feed, write_feed, config
from translate import translate


def record(**kwargs):
    item = dict(title="Long acting drug delivery systems for testing release profiles",
                authors=["Alex Example"], journal="Example Journal", topics=["药物递送"],
                doi="10.1234/test.001", pmid="1234", date="2024-01-09",
                dateType="在线发表", url="https://example.org/paper")
    item.update(kwargs)
    return item


class Identity(unittest.TestCase):
    def test_mixed_identifiers_and_sources(self):
        c = Catalog()
        self.assertTrue(c.add(record(doi="HTTPS://doi.org/10.1234/TEST.001", pmid="", firstSeen="2024-02-01")))
        self.assertTrue(c.add(record(doi="doi: 10.1234/Test.001", sources=[{"name":"Crossref","url":"https://example.org/c"}])))
        self.assertTrue(c.add(record(doi="", topics=["药用材料"])))
        self.assertEqual(len(c.records), 1)
        self.assertEqual(c.rows()[0]["topics"], ["药物递送", "药用材料"])
        self.assertEqual(c.rows()[0]["firstSeen"], "2024-02-01")
        self.assertEqual(len(c.rows()[0]["sources"]), 1)
        self.assertEqual(c.rows()[0]["pmid"], "1234")

    def test_fallback_requires_all_fields(self):
        c = Catalog()
        c.add(record(doi="", pmid=""))
        before = c.rows()[0]["id"]
        c.add(record())
        self.assertEqual(c.rows()[0]["id"], before)
        c.add(record(doi="", pmid="", authors=["Different Author"]))
        c.add(record(doi="", pmid="", date="2024-01-10"))
        self.assertEqual(len(c.records), 3)
        self.assertFalse(c.add(record(doi="", pmid="", title="Short")))

    def test_conflict_is_not_a_similarity_merge(self):
        c = Catalog()
        c.add(record())
        c.add(record(doi="10.1234/test.002", pmid="4567"))
        self.assertFalse(c.add(record(pmid="4567")))
        self.assertEqual(c.clashes, 1)
        self.assertEqual(len(c.records), 2)

    def test_date_precedence_and_media(self):
        c = Catalog()
        c.add(record(date="2023-01-09", dateType="刊期"))
        c.add(record(date="2023-01-02", dateType="在线发表"))
        s = {"doi":"10.1234/test.001","name":"新闻","title":"背景","url":"https://example.org/story","date":"2023-02-01"}
        self.assertTrue(c.report(s))
        self.assertTrue(c.report(s))
        self.assertFalse(c.report(dict(s,doi="10.2345/unknown")))
        self.assertEqual(c.rows()[0]["date"], "2023-01-02")
        self.assertEqual(len(c.rows()[0]["reports"]), 1)
        self.assertEqual(c.rows()[0]["reports"][0]["date"], "2023-02-01")

    def test_reports_cannot_invent_source_or_link(self):
        p = sanitize(record(reports=[{"name":"B","url":"javascript:alert(1)"}]))
        self.assertEqual(p["reports"], [])
        self.assertFalse(safe_url("data:text/html,<a>"))
        self.assertFalse(safe_url("https://a:b@example.org"))
        self.assertFalse(safe_url("https://bad.org/\nfoo"))
        self.assertFalse(doi_id("not a doi"))

    def test_markup_escaped_and_data_roundtrips(self):
        bad = '</script><img src=x onerror="window.pwned=1">'
        with TemporaryDirectory() as d:
            p = Path(d) / "feed.js"
            write_feed({"title":bad}, p)
            self.assertNotIn("<", p.read_text(encoding="utf-8"))
            self.assertEqual(read_feed(p)["title"], bad)
            p.write_text("alert(1)", encoding="utf-8")
            with self.assertRaises(ValueError):
                read_feed(p)


class Adapters(unittest.TestCase):
    def test_comparisons_survive_markup_cleanup(self):
        self.assertEqual(text("p < 0.05 and response > 80%"), "p < 0.05 and response > 80%")
        self.assertEqual(text("p<0.05 and x>2"), "p<0.05 and x>2")
        xml = ET.fromstring("<AbstractText>p &lt; 0.05 and <i>x</i> &gt; 2</AbstractText>")
        self.assertEqual(text(xml), "p < 0.05 and x > 2")
        body = ('<jats:p id="first">p &lt; 0.05</jats:p><jats:p>'
                '<em title="x > 2">Release</em> > 80%<br/>at 24 h</jats:p>')
        self.assertEqual(text(body), "p < 0.05 Release > 80% at 24 h")

    def test_source_and_snapshot_times_follow_ingestion(self):
        start = datetime.fromisoformat(TODAY + "T01:00:00+00:00")
        with TemporaryDirectory() as d, redirect_stdout(io.StringIO()), patch("update.datetime", wraps=datetime) as clock:
            clock.now.return_value = start

            def pubmed(*args):
                clock.now.return_value = start + timedelta(minutes=1)
                yield record(date=TODAY)
                clock.now.return_value = start + timedelta(minutes=2)

            def crossref(*args):
                clock.now.return_value = start + timedelta(minutes=3)
                return []

            def guides(*args):
                clock.now.return_value = start + timedelta(minutes=4)
                return 0, 0

            with patch("update.pubmed", pubmed), patch("update.crossref", crossref), patch("update.auto_guides", guides):
                result = run(Path(d) / "feed.js", skip_translation=True)
            row = next(p for p in result["papers"] if p["pmid"] == "1234")
            sources = {s["name"]: s for s in result["sources"]}
            self.assertEqual(row["firstSeenAt"], (start + timedelta(minutes=1)).isoformat())
            self.assertEqual(sources["PubMed"]["lastSuccess"], (start + timedelta(minutes=2)).isoformat())
            self.assertEqual(sources["Crossref"]["lastSuccess"], (start + timedelta(minutes=3)).isoformat())
            self.assertEqual(result["generatedAt"], (start + timedelta(minutes=4)).isoformat())
            self.assertEqual(sources["英中翻译"]["lastSuccess"], "")

    def test_pubmed_online_not_entry_or_issue(self):
        row = pubmed_row(ET.fromstring("""
         <PubmedArticle><MedlineCitation><PMID>999</PMID><Article><ArticleTitle>Drug delivery with <i>liposomes</i></ArticleTitle>
         <Journal><Title>Example Journal</Title><JournalIssue><PubDate><Year>2024</Year><Month>Mar</Month>
         <Day>17</Day></PubDate></JournalIssue></Journal>
         <ArticleDate DateType="Electronic"><Year>2024</Year><Month>Jan</Month><Day>07</Day></ArticleDate>
         <Abstract><AbstractText>Do not redistribute</AbstractText></Abstract></Article></MedlineCitation>
         <PubmedData><History><PubMedPubDate PubStatus="entrez"><Year>2024</Year><Month>Apr</Month><Day>11</Day></PubMedPubDate>
         </History></PubmedData></PubmedArticle>"""))
        self.assertEqual(row["date"],"2024-01-07")
        self.assertIn("liposomes", row["title"])
        self.assertNotIn("abstract",row)
        self.assertEqual(row["pmid"],"999")
        self.assertEqual(row["abstractUrl"],"https://pubmed.ncbi.nlm.nih.gov/999/")

    def test_crossref_precise_online_only(self):
        m = {"title":["Nanomedicine"], "DOI":"10.1234/case",
             "container-title":["Test"], "published-online":{"date-parts":[[2023,1,2]]},
             "indexed":{"date-parts":[[2025,2,2]]}}
        self.assertEqual(crossref_row(m)["date"], "2023-01-02")
        m["published-online"]["date-parts"] = [[2023,1]]
        self.assertIsNone(crossref_row(m))
        m["published-print"] = {"date-parts":[[2024,6,4]]}
        self.assertEqual(crossref_row(m)["dateType"], "刊期")
        self.assertFalse(ymd("3000-01-02"))
        self.assertFalse(ymd("2025-02-29"))

    def test_abstract_permissions(self):
        a = record()
        add_abstract(a,"Restricted","https://creativecommons.org/licenses/by-nc-nd/4.0/")
        self.assertNotIn("abstract", a)
        add_abstract(a,"Licensed","https://creativecommons.org/licenses/by/4.0/")
        self.assertEqual(a["abstract"],"Licensed")
        self.assertEqual(sanitize(record(abstract="No rights", abstractZh="不用"))["abstractZh"],"")

    def test_abstract_link_without_redistribution(self):
        c = Catalog()
        c.add(record(abstract="Restricted wording should not persist",
                     abstractUrl="https://pubmed.ncbi.nlm.nih.gov/1234/"))
        p = c.rows()[0]
        self.assertFalse(p["abstract"])
        self.assertFalse(p["note"])
        self.assertEqual(p["abstractUrl"],"https://pubmed.ncbi.nlm.nih.gov/1234/")
        c.add(record(abstractUrl="javascript:alert(1)",noteSourceUrl="javascript:alert(1)",note="人工导读"))
        self.assertEqual(c.rows()[0]["abstractUrl"],p["abstractUrl"])
        cc="https://creativecommons.org/licenses/by/4.0/"
        c.add(record(abstract="Complete open text",abstractRights="CC BY 4.0",licenseUrl=cc,
                     abstractUrl="https://example.org/open",abstractZh="旧文"))
        self.assertEqual(c.rows()[0]["abstractUrl"],"https://example.org/open")
        c.add(record(abstract="Revised full text",abstractRights="CC BY 4.0",licenseUrl=cc,
                     note="人工导读",noteSourceUrl="https://example.org/original"),curated=True)
        self.assertEqual(c.rows()[0]["abstractZh"],"")
        self.assertEqual(c.rows()[0]["noteSourceUrl"],"https://example.org/original")
        self.assertEqual(c.rows()[0]["abstract"],"Revised full text")

    def test_network_loss_retains_history_and_health(self):
        with TemporaryDirectory() as d, redirect_stdout(io.StringIO()):
            path = Path(d) / "feed.js"
            with patch("update.pubmed", return_value=iter([record(date=TODAY)])), patch("update.crossref", return_value=iter([])):
                old = run(path,skip_translation=True)
            with patch("update.pubmed",side_effect=TimeoutError), patch("update.crossref",side_effect=ValueError):
                current = run(path,skip_translation=True)
            self.assertEqual(len(current["papers"]),len(old["papers"]))
            self.assertEqual(current["sources"][0]["status"],"error")
            self.assertEqual(current["sources"][0]["lastSuccess"],old["sources"][0]["lastSuccess"])
            self.assertEqual(read_feed(path),current)


class Language(unittest.TestCase):
    def test_hash_cache_and_fallback(self):
        p = record()
        calls=[]
        def factory():
            def fake(t):
                calls.append(t)
                return "用于释放曲线测试的长效药物递送系统"
            return fake
        self.assertEqual(translate([p],factory=factory)[1],1)
        self.assertEqual(translate([p],factory=factory)[1],0)
        p["title"] += " version two"
        self.assertEqual(translate([p],factory=factory)[1],1)
        self.assertEqual(len(calls),2)
        def failure():
            raise OSError()
        p["title"] += " changed again"
        self.assertEqual(translate([p],factory=failure)[0],"error")
        self.assertNotIn("titleZh", p)
        self.assertIn("changed again", p["title"])

    def test_manual_override_and_absent_abstract(self):
        p = record(titleZh="校订题名")
        self.assertEqual(translate([p])[1], 0)
        self.assertEqual(p["titleZh"],"校订题名")
        self.assertNotIn("abstractZh", p)

    def test_translation_only_for_eligible_fields(self):
        p = record(language="de")
        self.assertEqual(translate([p])[1],0)
        p = record()
        self.assertEqual(translate([p], budget=0)[0],"partial")
        self.assertNotIn("titleZh", p)


if __name__ == "__main__":
    unittest.main()

