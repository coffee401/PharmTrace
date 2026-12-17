import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from abstract_jobs import fill


class Jobs(unittest.TestCase):
    def test_retry_cache_and_invalidation(self):
        row = dict(id="1", abstract="The daily dose was 5 mg.",
                   licenseUrl="https://creativecommons.org/licenses/by/4.0/")
        wrong = lambda: lambda text, **kw: "每日剂量为50 mg。"
        good = lambda: lambda text, **kw: "每日剂量为5 mg。"
        self.assertEqual(fill([row], 1, wrong)["pending"], 1)
        self.assertFalse(row.get("abstractZh"))
        self.assertEqual(fill([row], 1, good)["added"], 1)
        self.assertEqual(fill([row], 1, wrong)["attempted"], 0)
        row["abstract"] = "The daily dose was 5 mg for one week."
        self.assertEqual(fill([row], 0)["pending"], 1)
        self.assertFalse(row.get("abstractZh"))

    def test_protected_and_unavailable(self):
        def absent():
            raise ImportError()
        row = dict(id="1", abstract="Original.", licenseUrl="https://creativecommons.org/licenses/by/4.0/")
        self.assertEqual(fill([row], 1, absent)["pending"], 1)
        self.assertNotIn("abstractTranslationAt", row)
        self.assertEqual(fill([dict(row, abstractOriginalOnly=True), dict(row, licenseUrl="")], 1)["pending"], 0)
