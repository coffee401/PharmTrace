"""Offline public news matching checks. No HTTP requests."""
import copy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import coverage_auto as auto


STAMP = "2026-12-17T02:00:00+00:00"
LINK = "https://news.mit.edu/2026/new-example-1216"
PAPER = dict(doi="10.1234/example.10", pmid="543210", reports=[])
DOI = '<a href="https://doi.org/10.1234%2FEXAMPLE.10">paper</a>'


def news(body=DOI, link=LINK, title="An example"):
    return f"""<item><title>{title}</title><link>{link}</link>
        <pubDate>Wed, 16 Dec 2026 07:00:00 -0500</pubDate>
        <content:encoded><![CDATA[{body}]]></content:encoded></item>"""


def rss(*items):
    return ('<rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>'
            + "".join(items) + "</channel></rss>").encode()


class Coverage(unittest.TestCase):
    def fetch(self, content, papers=None, previous=None):
        with patch.object(auto, "FEEDS", {auto.MIT: ("one", "two")}), \
                patch.object(auto, "_read", side_effect=lambda key: content(key) if callable(content) else content):
            return auto.aggregate(papers if papers is not None else [PAPER], previous or {}, STAMP)

    def test_unique_and_read_only(self):
        before = copy.deepcopy(PAPER)
        data = self.fetch(rss(news(), news(link=LINK+"?utm_medium=feed"), news(link=LINK+"-copy")))
        self.assertEqual(PAPER, before)
        self.assertEqual(data["checkedAt"], STAMP)
        self.assertEqual(len(data["links"]), 1)
        self.assertEqual(data["links"][0], dict(doi=PAPER["doi"], pmid=PAPER["pmid"], url=LINK,
                                                date="2026-12-16", title="An example", name=auto.MIT, matchedBy="doi"))
        self.assertEqual(data["sources"][0]["matched"], 1)
        self.assertNotIn("encoded", str(data))
        self.assertEqual(self.fetch(rss(news()), [dict(PAPER, reports=[dict(url=LINK)])])["links"], [])

    def test_exact_pmid_and_conflicting_ids(self):
        link = "https://pubmed.ncbi.nlm.nih.gov/543210/"
        data = self.fetch(rss(news(link)))
        self.assertEqual(data["links"][0]["matchedBy"], "pmid")
        for content in ["PMID: 5432109", "10.1234/example.101", "An example", "references 543210"]:
            self.assertFalse(self.fetch(rss(news(content)))["links"])
        self.assertFalse(self.fetch(rss(news(DOI+" PMID: 543211")), [PAPER, dict(pmid="543211")])["links"])

    def test_partial_failure_and_retention(self):
        prev = self.fetch(rss(news("PMID: 543210")))
        partial = self.fetch(lambda url: rss(news()) if url == "one" else b"bad")
        self.assertEqual(partial["sources"][0]["status"], "partial")
        failed = self.fetch(b"bad", previous=prev)
        self.assertEqual(failed["sources"][0]["status"], "error")
        self.assertEqual(failed["links"], prev["links"])
        self.assertEqual(self.fetch(rss(news("unrelated", LINK+"-new")), previous=prev)["links"], prev["links"])
        self.assertFalse(self.fetch(b"bad", [], prev)["links"])

    def test_additional_institutions(self):
        articles = {
            auto.MICHIGAN: "https://news.umich.edu/how-a-study-starts/",
            auto.HARVARD: "https://news.harvard.edu/gazette/story/2026/12/how-a-study-starts/",
            auto.EMBL: "https://www.embl.org/news/science-technology/how-a-study-starts/",
        }
        for name, url in articles.items():
            with self.subTest(name=name), patch.object(auto, "FEEDS", {name: auto.FEEDS[name]}):
                data = rss(news(link=url), news(link=url+"?utm_source=rss"),
                           news(link=url.replace("starts/", "ends/")))
                with patch.object(auto, "_read", return_value=data) as read:
                    result = auto.aggregate([PAPER], {}, STAMP)
                    read.assert_called_once_with(auto.FEEDS[name][0])
                self.assertEqual(len(result["links"]), 1)
                self.assertEqual(result["links"][0]["url"], url)
                self.assertEqual(result["sources"][0]["matched"], 1)
                with patch.object(auto, "_read", side_effect=TimeoutError):
                    failed = auto.aggregate([PAPER], result, STAMP)
                self.assertEqual(failed["links"], result["links"])
                self.assertEqual(failed["sources"][0]["status"], "error")
                for bad in [url.replace("https:", "http:"), url.replace("/how-a-study-starts/", "/feed/"),
                            url.replace("how-a-study-starts/", "../misdirect/"), LINK,
                            url.replace(".edu/", ".edu.invalid/").replace(".org/", ".org.invalid/")]:
                    self.assertFalse(auto._url(name, bad), bad)
        self.assertFalse(auto._url(auto.HARVARD, articles[auto.HARVARD].replace("/12/", "/19/")))
        self.assertFalse(auto._url(auto.EMBL, articles[auto.EMBL].replace("/science-technology/", "/redirect/")))

    def test_same_title_across_feeds_is_one_lead(self):
        links = {auto.MIT: LINK, auto.MICHIGAN: "https://news.umich.edu/news-about-a-study/"}
        with patch.object(auto, "FEEDS", {name: (name,) for name in links}), \
                patch.object(auto, "_read", side_effect=lambda name: rss(news(link=links[name]))):
            result = auto.aggregate([PAPER], {}, STAMP)
        self.assertEqual(len(result["links"]), 1)
        self.assertEqual(sum(r["matched"] for r in result["sources"]), 1)

    def test_invalid_or_non_article_link(self):
        for url in ["https://news.mit.edu/", "https://news.mit.edu.evil.invalid/2026/a", "javascript:alert(1)"]:
            self.assertFalse(self.fetch(rss(news(link=url)))["links"])
        for xml in [b"<!DOCTYPE rss><rss/>", b"<rss/>", b"x" * (auto.MAX_SIZE + 1)]:
            self.assertEqual(self.fetch(xml)["sources"][0]["status"], "error")


if __name__ == "__main__":
    unittest.main()
