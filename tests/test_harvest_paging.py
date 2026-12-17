"""Offline provider fixtures for automated pagination and incomplete runs."""
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import harvest as h


class Paging(unittest.TestCase):
    def setUp(self):
        for key, value in [("END", float("inf")), ("JOURNALS", [{"issn":"1234-5678", "core":True}]),
                           ("SETTINGS", {"topics":[]})]:
            ctx = patch.object(h, key, value)
            ctx.start()
            self.addCleanup(ctx.stop)

    def test_pubmed_navigates_and_deduplicates(self):
        searches, downloaded = [], []

        def fake(url, params):
            if url.endswith("esearch.fcgi"):
                start, size = params["retstart"], params["retmax"]
                searches.append((start, size))
                self.assertLessEqual(start + size, 9999)
                ids = [str(n+1) for n in range(start, min(1003, start+size))]
                if start:
                    ids[0] = "1000"   # Page overlap after upstream insertions.
                return json.dumps({"esearchresult":{"count":"1003", "idlist":ids}})
            batch = params["id"].split(",")
            downloaded.extend(batch)
            return "<PubmedArticleSet>" + "<PubmedArticle/>"*len(batch) + "</PubmedArticleSet>"

        issues = set()
        with patch.object(h, "fetch", side_effect=fake):
            list(h.pubmed("2024-01-01", 1003, issues))
        self.assertEqual(searches, [(0,1000), (1000,3)])
        self.assertEqual(len(downloaded), 1002)
        self.assertEqual(len(set(downloaded)), 1002)
        self.assertIn("1003", downloaded)
        self.assertTrue(any("重叠" in note for note in issues))

    def test_pubmed_keeps_success_when_next_page_fails(self):
        def fake(url, params):
            if url.endswith("efetch.fcgi"):
                self.assertEqual(params["id"], "12,13")
                return "<Set><PubmedArticle/><PubmedArticle/></Set>"
            if params["retstart"]:
                raise TimeoutError()
            return json.dumps({"esearchresult":{"count":"3","idlist":["12","13"]}})

        issues = set()
        with patch.object(h, "fetch", side_effect=fake), patch.object(h, "pubmed_row", return_value={"found":1}):
            self.assertEqual(len(list(h.pubmed("2024-01-01", 50, issues))), 2)
        self.assertTrue(any("TimeoutError" in x for x in issues))

    def test_crossref_finishes_other_window_before_spending_more(self):
        calls = []
        def fake(url, params):
            online = "from-online-pub-date" in params["filter"]
            pos = params["offset"]
            calls.append((online, pos))
            count = 602 if online else 1
            papers = [{"DOI":f"10.1234/{n}"} for n in range(pos, min(count,pos+params["rows"]))]
            return json.dumps({"message":{"total-results":count, "items":papers}})

        issues = set()
        with patch.object(h, "fetch", side_effect=fake), patch.object(h, "crossref_row", side_effect=lambda m: {"doi":m["DOI"]}):
            records = list(h.crossref("2024-01-01", 700, issues))
        self.assertEqual(calls, [(True,0),(True,200),(True,400),(False,0),(True,600)])
        self.assertEqual(len(records), 602)
        self.assertEqual(issues, set())

    def test_crossref_resumes_short_page_and_flags_empty_gap(self):
        calls = []
        def fake(url, params):
            if "from-index-date" in params["filter"]:
                raise TimeoutError()
            pos = params["offset"]
            calls.append(pos)
            return json.dumps({"message":{"total-results":4, "items":[{}] if pos < 2 else []}})

        issues = set()
        with patch.object(h, "fetch", side_effect=fake):
            list(h.crossref("2024-01-01", 99, issues))
        self.assertEqual(calls, [0, 1, 2])
        self.assertTrue(any("未返回" in x for x in issues))
        self.assertTrue(any("TimeoutError" in x for x in issues))
