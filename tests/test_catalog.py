"""Offline catalog integrity tests and retrieval sentinels; no dependency beyond Python."""
import json
import re
import sys
import unittest
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import harvest  # noqa: E402
from update import DATA, read_feed  # noqa: E402


def load(name):
    return json.loads((ROOT / "config" / f"{name}.json").read_text(encoding="utf-8"))


def check_issn(issn):
    if not re.fullmatch(r"\d{4}-\d{3}[\dX]", issn):
        return False
    numbers = (10 if c == "X" else int(c) for c in issn.replace("-", ""))
    return sum(n * (8 - i) for i, n in enumerate(numbers)) % 11 == 0


class CatalogTest(unittest.TestCase):
    def test_topics_and_catalog(self):
        cfg = load("topics")
        names = {t["name"] for t in cfg["topics"]}
        self.assertEqual(len(names), len(cfg["topics"]))
        for t in cfg["topics"]:
            self.assertTrue(t["terms"])
            words = [harvest.plain(v) for v in t["terms"]]
            self.assertNotIn("", words)
            self.assertEqual(len(words), len(set(words)), t["name"])
        used = set()
        for j in cfg["journals"]:
            self.assertIn(j["topic"], names)
            self.assertIs(type(j["core"]), bool)
            for code in [j["issn"], *j.get("aliases", [])]:
                self.assertTrue(check_issn(code), code)
                self.assertNotIn(code, used, code)
                used.add(code)
                self.assertEqual(harvest.journal_info("", [code])["name"], j["name"])
        self.assertFalse(check_issn("0378-5174"))

    def test_index_evidence(self):
        names = {t["name"] for t in load("topics")["topics"]}
        used = set()
        rows=read_feed(DATA).get("papers",[])
        for p in rows:
            with self.subTest(doi=p.get("doi")):
                key = harvest.doi_id(p.get("doi")) or p.get("pmid", "")
                self.assertTrue(key)
                self.assertNotIn(key, used)
                used.add(key)
                self.assertEqual(p["date"], date.fromisoformat(p["date"]).isoformat())
                self.assertTrue(p["topics"] and set(p["topics"]).issubset(names))
                self.assertTrue(p["title"] and p["journal"])
                self.assertTrue(harvest.safe_url(p["url"]))
                self.assertTrue(p["sources"])
                for src in p["sources"]:
                    self.assertTrue(harvest.safe_url(src["url"]))
                if p.get("abstractZh") or p.get("abstract"):
                    self.assertTrue(p.get("abstract"))
                    self.assertTrue(p.get("abstractRights") or p.get("rights"))
                    permits={"https://creativecommons.org/licenses/by/4.0/","https://creativecommons.org/publicdomain/zero/1.0/"}
                    if p.get("abstractOriginalOnly") and not p.get("abstractZh"):
                        permits.add("https://creativecommons.org/licenses/by-nd/4.0/")
                    self.assertIn(p.get("licenseUrl"),permits)
                seen_reports = set()
                for rpt in p.get("reports", []):
                    self.assertTrue(harvest.safe_url(rpt["url"]))
                    self.assertNotIn(rpt["url"], seen_reports)
                    seen_reports.add(rpt["url"])
                    self.assertNotIn(urlsplit(rpt["url"]).hostname,
                                     {"doi.org", "api.crossref.org", "pubmed.ncbi.nlm.nih.gov"})
                    self.assertTrue(rpt["title"] and rpt["name"])
                    if rpt.get("date"):
                        date.fromisoformat(rpt["date"])

    def test_journal_fallback_and_negative_controls(self):
        def tagged(title, code="", abstract=""):
            rec = {"title": title, "journal": ""}
            harvest.label(rec, [code], abstract)
            return set(rec["topics"])

        # Core IJP electronic ISSN: keep an otherwise unmatched technical title.
        self.assertTrue(tagged("Solid-state tablet architecture", "1873-3476"))
        # Nature and Nature Communications membership alone must not qualify papers.
        self.assertFalse(tagged("High-speed data delivery in fibre networks", "0028-0836"))
        self.assertFalse(tagged("RTP packet loss at a remote server", "2041-1723"))
        self.assertFalse(tagged("New perovskite solar cells for photovoltaics", "2041-1723"))
        self.assertIn("制剂工程", tagged("New amorphous solid dispersions"))
        self.assertIn("生物药剂学", tagged("Oral bioavailability of a model compound"))
        self.assertIn("药代动力学", tagged("Population pharmacokinetics of a drug"))
        self.assertIn("缓控释与长效制剂", tagged("Long-acting injectables"))
        self.assertIn("经皮与黏膜给药", tagged("Microneedles for skin treatment"))
        self.assertIn("药用材料", tagged("A novel pharmaceutical excipient"))
        self.assertIn("药物递送", tagged("An approach to drug-delivery"))
        self.assertTrue({"纳米药物", "核酸与生物药"} <=
                        tagged("Lipids", "0028-0836", "Optimized lipid nanoparticles."))
        self.assertEqual(tagged("Room-temperature phosphorescence from organic crystals"),
                         {"室温磷光"})
        self.assertEqual(tagged("Organic scintillators for imaging"), {"闪烁体"})
        self.assertTrue({"闪烁体", "X-PDT"} <=
                        tagged("A nanoscintillator for X-ray-induced photodynamic therapy"))


if __name__ == "__main__":
    unittest.main()

