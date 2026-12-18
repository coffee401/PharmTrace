"""Test the actual archive queue without downloading a model or contacting a service."""
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from contextlib import nullcontext

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from translate_archive import audit, run, worklist
from translate import fingerprint


class Fake:
    prompt = SimpleNamespace(version="new")
    def __call__(self, text, retry=False):
        if text == "The value was 5 mg.":
            return "测量值为50 mg。"
        return "用于药物递送的微针贴片"


class Rotation(unittest.TestCase):
    def test_archive_migration_and_permissions(self):
        row = dict(id="a", title="Microneedle patch for drug delivery",
                   titleZh="药物交付微针补丁", abstract="The value was 5 mg.",
                   licenseUrl="https://creativecommons.org/licenses/by/4.0/")
        row["titleZhHash"] = fingerprint(row, "title")
        curated = dict(id="b", title="Independent study", titleZh="独立研究")
        feed = dict(generatedAt="before", papers=[row, curated])
        with patch("neural.local_server", return_value=nullcontext(Fake())):
            stats = run(feed, 5, 5)
        self.assertEqual(feed["generatedAt"], "before")
        self.assertEqual(row["titleZh"], "用于药物递送的微针贴片")
        self.assertEqual(stats["title"]["added"], 1)
        self.assertEqual(stats["abstract"]["failed"], 1)
        self.assertFalse(row.get("abstractZh"))
        self.assertEqual(curated["titleZh"], "独立研究")
        self.assertFalse(worklist(feed["papers"], "title", "new"))
        self.assertEqual(worklist(feed["papers"], "title", "newer"), [row])
        row["abstractOriginalOnly"] = True
        self.assertFalse(worklist(feed["papers"], "abstract", "newer"))
        row["title"] += " revised"
        audit(feed)
        self.assertFalse(row["titleZh"])

    def test_no_inference_about_groups_without_evidence(self):
        from translate_archive import clarify_groups
        paper = dict(title="Ibuprofen- and Curcumin-Containing Formulations")
        draft = "含布洛芬和姜黄素的制剂"
        self.assertEqual(clarify_groups(paper, draft), draft)
        paper["abstract"] = "Groups with ibuprofen or curcumin were evaluated."
        self.assertIn("分别含布洛芬或姜黄素", clarify_groups(paper, draft))

    def test_unavailable_maintains_last_accepted_translation(self):
        row = dict(id="a", title="Microneedle patch", titleZh="微针贴片")
        row["titleZhHash"] = fingerprint(row, "title")
        with patch("neural.local_server", side_effect=OSError):
            stats=run(dict(papers=[row]), 1, 1)
        self.assertEqual(stats["status"], "unavailable")
        self.assertEqual(row["titleZh"], "微针贴片")
