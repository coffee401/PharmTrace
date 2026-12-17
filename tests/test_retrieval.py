"""Retrieval and precision sentinels. These are controlled test cases, not recall claims."""
import unittest, json, sys
from unittest.mock import patch
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"scripts"))
import harvest


def classify(title, abstract="", issn=""):
    row={"title":title, "journal":"Unlisted journal"}
    ok=harvest.label(row,[issn],abstract)
    return row if ok else {}


class Precision(unittest.TestCase):
    def test_optical_positive_cases(self):
        cases = [
            ("X-ray-induced photodynamic therapy mediated by scintillators", {"X-PDT","闪烁体"}),
            ("Organic room temperature phosphorescence in molecular crystals", {"室温磷光"}),
            ("Organic room temperature phosphorescent scintillation for X-ray imaging",{"室温磷光","闪烁体"}),
            ("Organic phosphorescent nanoscintillator for low-dose X-ray-induced photodynamic therapy",
             {"室温磷光","闪烁体","X-PDT"}),
        ]
        for title,expected in cases:
            with self.subTest(title=title):
                hit=classify(title)
                self.assertTrue(expected.issubset(hit["topics"]))
                if "X-PDT" in expected:
                    self.assertNotEqual(hit["scope"],"观察")

    def test_nonpharma_detector_preserved_as_observation(self):
        for title in ["A scintillator array for cosmic-ray detection", "A new neutron scintillator"]:
            hit=classify(title)
            self.assertEqual(hit["scope"],"观察")
            self.assertNotIn("X-PDT",hit["topics"])
        self.assertFalse(classify("RTP network protocol for video conferencing"))
        self.assertFalse(classify("X-ray diffraction of unrelated alloys"))

    def test_pk_requires_formulation_context_for_priority(self):
        weak = classify("Population pharmacokinetics of a drug in adult patients")
        self.assertEqual(weak["scope"], "观察")
        direct = classify("Population pharmacokinetics after depot injection of liposomes")
        self.assertEqual(direct["scope"],"专题")
        self.assertIn("药代动力学", direct["topics"])

    def test_sparse_mentions_do_not_overrule_title(self):
        self.assertEqual(classify("Clinical study of a disease","In prior work, drug delivery was discussed.")["scope"],"观察")
        self.assertEqual(classify("Comparing an excipient and a hydrogel","")["scope"],"专题")
        self.assertEqual(classify("A technical evaluation",issn="1873-3476")["scope"],"观察")

    def test_pubmed_cutoff_and_dates(self):
        calls=[]
        def fetch(base,params):
            calls.append(params)
            return json.dumps({"esearchresult":{"count":"9","idlist":[]}}).encode()
        with patch("harvest.fetch",side_effect=fetch),patch("harvest.END",float("inf")):
            issues=set()
            list(harvest.pubmed("2026-12-12",2,issues))
        self.assertIn("检索触及上限",issues)
        self.assertTrue(any("[Journal]" in c["term"] for c in calls))
        self.assertTrue(any("[Title/Abstract]" in c["term"] and "[Journal]" not in c["term"] for c in calls))
        self.assertTrue(all("[epdat]" in c["term"] and "[crdt]" in c["term"] for c in calls))

    def test_timeout_and_crossref_page_caps(self):
        with patch("harvest.END",0):
            issues=set()
            self.assertEqual(list(harvest.pubmed("2026-12-12",2,issues)),[])
            self.assertTrue(issues)
        calls=[]
        def fetch(base,params):
            calls.append(params)
            return json.dumps({"message":{"total-results":333,"items":[{}]*params["rows"]}}).encode()
        with patch("harvest.fetch",side_effect=fetch),patch("harvest.JOURNALS",harvest.JOURNALS[:1]):
            issues=set()
            list(harvest.crossref("2026-12-12",201,issues))
        self.assertIn("部分期刊批次触及上限",issues)
        self.assertEqual([c["offset"] for c in calls],[0,200,0,200])
        self.assertIn("from-index-date",calls[-1]["filter"])
        self.assertIn("from-online-pub-date",calls[0]["filter"])

