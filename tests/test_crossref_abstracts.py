"""Crossref VOR abstract policy, exercised offline."""
import copy
import json
from pathlib import Path
import sys
import time
import unittest
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import crossref_abstracts as cr


BY = "https://creativecommons.org/licenses/by/4.0/"
CC0 = "https://creativecommons.org/publicdomain/zero/1.0/"
RECORD = dict(doi="10.1234/testing", id="doi:10.1234/testing", authors=["A Lee"],
              title="An example of β-sitosterol release.")
BODY = ("<jats:abstract><jats:title>Background</jats:title><jats:p>The "
        "β-sitosterol release was investigated using an illustrative model.</jats:p>"
        "<jats:p>This is a synthetic example (p &lt; 0.05) with CO<sub>2</sub>.</jats:p></jats:abstract>")


def meta(**updates):
    data = {"DOI":RECORD["doi"].upper(), "title":["An example of β‐sitosterol release"],
            "type":"journal-article", "author":[{"family":"Lee"}], "abstract":BODY,
            "license":[{"URL":BY, "content-version":"vor", "start":{"timestamp":1000}}]}
    return {**data, **updates}


def response(*items):
    return json.dumps({"message":{"items":items}}).encode()


class CrossrefAbstracts(unittest.TestCase):
    def setUp(self):
        self.row = copy.deepcopy(RECORD)

    def test_positive_and_metadata(self):
        for license_url, label in ((BY, "CC BY 4.0"), (CC0, "CC0 1.0")):
            row = dict(self.row)
            item = meta()
            item["license"][0]["URL"] = license_url.replace("https:", "http:")
            with patch.object(cr.harvest, "fetch", return_value=response(item)):
                stats = cr.enrich([row])
            self.assertEqual((stats["checked"],stats["added"],stats["remaining"]), (1,1,0))
            self.assertIn("Background The",row["abstract"])
            self.assertIn("p < 0.05",row["abstract"])
            self.assertIn("CO2",row["abstract"])
            self.assertEqual(row["licenseUrl"], license_url)
            self.assertEqual(row["rights"],label)
            self.assertEqual(row["abstractRights"],label)
            self.assertEqual(row["abstractLicenseProof"], cr.ENDPOINT+"/"+row["doi"])
            self.assertEqual(row["abstractUrl"], "https://doi.org/"+row["doi"])

    def test_missing_expired_or_limited_permission(self):
        for delta in [{"content-version":"tdm"}, {"content-version":"am"}, {"start":{}},
                      {"URL":BY.replace("by/","by-nc/")}, {"URL":BY.replace(".org/",".org.example/")},
                      {"start":{"timestamp":int(time.time()*1000)+86400000}}]:
            item = meta()
            item["license"][0].update(delta)
            self.assertFalse(cr.apply(self.row,item,{}))
        self.assertEqual(self.row, RECORD)

    def test_unmatched_or_unsafe_metadata(self):
        for delta in [{"DOI":"10.1234/different"}, {"title":["Not a match"]}, {"author":[]},
                      {"update-to":[{"type":"retraction"}]}, {"type":"posted-content"},
                      {"abstract":BODY+" All rights reserved."}, {"abstract":BODY+"<script>no</script>"},
                      {"abstract":BODY+" CC BY-NC-ND 4.0"}, {"abstract":"x"*9001}]:
            self.assertFalse(cr.apply(self.row,meta(**delta),{}))
        self.assertEqual(self.row, RECORD)

    def test_no_overwrite_of_existing_content_or_restricted_entries(self):
        rows = [dict(self.row, **extra) for extra in [
            {"abstract":"Existing abstract"}, {"abstractOriginalOnly":True},
            {"abstractOriginalLookup":{"pmid":"333"}}, {"licenseUrl":"https://example.org/rights"},
            {"doi":""}, {"authors":[]}]]
        original = copy.deepcopy(rows)
        with patch.object(cr.harvest, "fetch") as request:
            cr.enrich(rows)
            request.assert_not_called()
        self.assertEqual(rows,original)

    def test_budget_failure_and_missing_records(self):
        with patch.object(cr.harvest, "fetch") as request:
            self.assertEqual(cr.enrich([self.row],budget=0)["remaining"],1)
            request.assert_not_called()
            request.return_value = response()
            self.assertEqual(cr.enrich([self.row])["failed"],1)
            request.side_effect = TimeoutError()
            self.assertEqual(cr.enrich([self.row])["failed"],1)
        self.assertEqual(self.row,RECORD)

    def test_missing_abstract_keeps_only_proof(self):
        proofs = {}
        self.assertFalse(cr.apply(self.row,meta(abstract=""),proofs))
        self.assertEqual(proofs[self.row["doi"]]["licenseUrl"],BY)
        self.assertNotIn("abstract",proofs[self.row["doi"]])
        self.assertEqual(self.row, RECORD)
