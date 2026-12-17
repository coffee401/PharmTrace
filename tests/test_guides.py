"""No scientific text is sent to any model or server by the guide path."""
import io
import json
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from guides import make, apply
from harvest import TODAY, crossref_row
from update import run, read_feed
from test_pipeline import record

WHEN = "2026-12-16T14:30:00+00:00"
CROSSREF_FIXTURE = {
    "DOI": "10.12345/controlled-example",
    "title": ["Liposome and nanomedicine analysis for drug delivery"],
    "container-title": ["Synthetic journal"],
    "author": [{"given": "Synthetic", "family": "Example"}],
    "published-online": {"date-parts": [[2026, 12, 12]]},
    "abstract": ("The existing methods had several limitations. Here we investigated a different formulation. "
                 "We assessed drug release and cell viability in vitro under matched conditions. "
                 "Measurements of drug release included a control formulation. No clinical trial was performed."),
    "license": [{"URL": "https://creativecommons.org/licenses/by/4.0/",
                 "content-version": "vor", "start": {"timestamp": 0}}],
}

def oi(**kw):
    return dict(crossref_row(CROSSREF_FIXTURE), **kw)


class Guide(unittest.TestCase):
    def test_realistic_evidence_and_roundtrip(self):
        r = oi()
        g = make(r, WHEN)
        assert g
        self.assertEqual(g["review"], "automatic-unreviewed")
        self.assertEqual(g["sourceUrl"], r["url"])
        self.assertEqual([v["label"] for v in g["insights"]], ["体外或细胞线索", "药物释放"])
        self.assertEqual(g["insights"][0]["evidence"], "摘要第 3 句")
        self.assertNotIn("matched conditions", json.dumps(g))
        self.assertEqual(apply([r],WHEN), (1,1))
        self.assertEqual(apply([r],"2026-12-16T14:32:00+00:00"), (0,1))
        self.assertEqual(r["autoGuide"]["generatedAt"], WHEN)
        r["abstract"] += " Another measurement was evaluated."
        self.assertEqual(apply([r],WHEN), (1,1))
        self.assertNotEqual(r["autoGuide"]["inputHash"],g["inputHash"])

    def test_not_title_or_restricted_or_ambiguous(self):
        self.assertIsNone(make(oi(abstract="",title="This study assessed drug release"),WHEN))
        self.assertIsNone(make(oi(note="人工导读优先"),WHEN))
        self.assertIsNone(make(oi(licenseUrl="https://creativecommons.org/licenses/by-nc-nd/4.0/"),WHEN))
        ambiguous = ("Pharmacokinetics is a broad topic. Here we suggested a future direction. "
                     "Animal experiments will be evaluated in future studies. Nothing was tested in mice. "
                     "The analysis did not assess drug release.")
        self.assertIsNone(make(oi(abstract=ambiguous),WHEN))

    def test_mixed_negations_and_control_direction(self):
        prefix = ("Current methods have repeatedly been shown to be limited. "
                  "Here, we developed dissolving microneedles for this topic. ")
        tests = [
            ("We evaluated drug release in vitro; no patients were enrolled.", "人体研究线索"),
            ("Clinical trials are needed to confirm these observations in mice.", "人体研究线索"),
            ("We evaluated drug release in vitro without conducting a clinical trial.", "人体研究线索"),
            ("We measured release profiles in mouse-derived cultured cells in vitro.", "动物或体内模型线索"),
            ("No in vivo testing was conducted.", "动物或体内模型线索"),
            ("Only in vitro drug release was measured, not in vivo.", "动物或体内模型线索"),
            ("Drug release was measured, pending validation in animal models.", "动物或体内模型线索"),
            ("Future research should prioritize drug-release testing in vivo.", "动物或体内模型线索"),
            ("We measured release kinetics in a mouse cell model in vitro.", "动物或体内模型线索"),
            ("We cannot confirm accelerated lesion-area reduction in rats.", "病灶面积读数"),
            ("Prior studies reported accelerated lesion-area reduction in rats.", "病灶面积读数"),
        ]
        for clause, disallowed in tests:
            with self.subTest(clause=clause):
                clues=(make(oi(abstract=prefix+clause),WHEN) or {}).get("insights", [])
                self.assertFalse(any(x["label"]==disallowed for x in clues))
        for clause in ("Treated rats showed reduced lesion-area reduction compared with controls.",
                       "We observed reduced lesion area only among controls, while treated mice worsened."):
            clues=make(oi(abstract=prefix+clause),WHEN)["insights"]
            self.assertIn("病灶面积读数",{x["label"] for x in clues})
            self.assertFalse(any("面积缩小" in x["text"] or "下降" in x["text"] for x in clues))

    def test_local_glossary_does_not_silently_drop_paper_specific_terms(self):
        from translate import protect, restore
        source = "Sebocyte-targeted microneedles remodel collagen in acne without activating fibroblasts."
        substituted, placeholders = protect(source)
        expected = {"靶向皮脂腺细胞的", "胶原蛋白", "痤疮", "成纤维细胞"}
        self.assertTrue(expected.issubset(set(placeholders.values())))
        restored = restore(substituted,placeholders)
        self.assertTrue(all(term in restored for term in expected))
        with self.assertRaises(ValueError):
            restore(substituted.replace(next(iter(placeholders)), ""),placeholders)

    def test_regular_update_generates_and_fails_open(self):
        with TemporaryDirectory() as d, redirect_stdout(io.StringIO()):
            p = Path(d) / "feed.js"
            with patch("update.pubmed", return_value=iter([oi(date=TODAY)])), patch("update.crossref", return_value=iter([])):
                snapshot = run(p,skip_translation=True)
            stored=next(r for r in snapshot["papers"] if r["doi"]==CROSSREF_FIXTURE["DOI"])
            self.assertIn("autoGuide",stored)
            with patch("update.pubmed", return_value=iter([])), patch("update.crossref", return_value=iter([])), patch("update.auto_guides",side_effect=TypeError):
                current=run(p,skip_translation=True)
            kept=next(r for r in current["papers"] if r["doi"]==CROSSREF_FIXTURE["DOI"])
            self.assertNotIn("autoGuide",kept)
            self.assertEqual(stored["abstract"],kept["abstract"])
            self.assertEqual(current["sources"][-1]["status"], "error")
            self.assertEqual(read_feed(p),current)


if __name__=="__main__":
    unittest.main()
