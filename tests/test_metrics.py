import os, sys, unittest, json
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"scripts"))
import harvest
from metrics import apply_metrics, issn
from translate import protect, restore, Provider
from update import config


class Indicators(unittest.TestCase):
    def test_alias_match_missing_and_conflict(self):
        fixture = {"journal":"Fixture", "issn":"0378-5173", "aliases":["1873-3476"],
                   "year":2024, "value":3.2, "url":"https://example.org/metrics"}
        rows = [dict(journal="Fixture",issns=["1873-3476"]),dict(journal="Absent"),
                dict(journal="Fixture",issns=["0028-0836"])]
        self.assertEqual(apply_metrics(rows,[fixture]),1)
        self.assertEqual(rows[0]["jif"]["year"],2024)
        self.assertNotIn("jif",rows[1])
        self.assertNotIn("jif",rows[2])
        self.assertEqual(apply_metrics(rows[:1],[fixture,dict(fixture,value=3.4)]),1)
        self.assertNotIn("jif",rows[0])
        self.assertRaises(ValueError,apply_metrics,rows,[dict(fixture,url="javascript:alert(1)")])

    def test_published_metrics(self):
        for entry in config("metrics"):
            self.assertTrue(issn(entry["issn"]))
            for alias in entry.get("aliases", []):
                self.assertTrue(issn(alias))
        rows = config("extra") + config("curated") + config("recent")
        self.assertEqual(apply_metrics(rows,config("metrics")),0)

    def test_terminology_loss_is_not_silent(self):
        protected, terms = protect("X-ray induced photodynamic therapy and microneedles")
        self.assertEqual(restore(protected,terms),"X 射线诱导光动力治疗 and 微针")
        self.assertRaises(ValueError,restore,"Unrelated",terms)

    def test_external_provider_requires_explicit_opt_in(self):
        with patch.dict(os.environ,{"DEEPL_AUTH_KEY":"fake","TRANSLATION_PROVIDER":""}):
            self.assertFalse(Provider().key)
        with patch.dict(os.environ,{"DEEPL_AUTH_KEY":"fake:fx","TRANSLATION_PROVIDER":"deepl"}):
            from io import BytesIO
            with patch("translate.urlopen",return_value=BytesIO(json.dumps({"translations":[{"text":"微针"}]}).encode())) as mock:
                self.assertEqual(Provider()("Microneedles"),"微针")
                self.assertEqual(mock.call_args.args[0].full_url,"https://api-free.deepl.com/v2/translate")

    def test_crossref_avoids_incompatible_cursor_sort(self):
        calls=[]
        def fake(url, params):
            calls.append(params)
            return b'{"message":{"items":[],"total-results":0}}'
        with patch("harvest.fetch",side_effect=fake):
            self.assertEqual(list(harvest.crossref("2026-12-01",300,set())),[])
        self.assertTrue(calls)
        for q in calls:
            self.assertNotIn("cursor",q)
            self.assertEqual(q["offset"],0)

