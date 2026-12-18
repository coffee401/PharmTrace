"""Offline regression checks for annual JIF lookup and source precedence."""
import contextlib
import io
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import annual_metrics as annual
from metrics import apply_metrics

HEADER = "Journal,ISSN,EISSN,IF(2025)\n"
SAMPLE = HEADER + "Alpha,0378-5173,1873-3476,6.5\nBeta,0168-3659,1873-4995,12\n"


def reference():
    return annual.parse(SAMPLE.encode("utf-8-sig"), 2025)


class AnnualMetrics(unittest.TestCase):
    def test_no_year_inference_or_implicit_zero(self):
        bad = ("Missing,0028-0836,,N/A\n"
               "Not precise,0028-0836,,<0.1\n"
               "Blank,0028-0836,,\n"
               "Invalid code,1234-5678,,8.8\n")
        rows = annual.parse((SAMPLE + bad).encode(), 2025)
        self.assertEqual([r["value"] for r in rows], [6.5, 12.0])
        self.assertEqual(rows[0]["aliases"], ["1873-3476"])
        self.assertTrue(all(r["checkStatus"] == "reference" for r in rows))
        with self.assertRaises(ValueError):
            annual.parse(SAMPLE.encode(), 2026)
        with self.assertRaises(ValueError):
            annual.parse(SAMPLE.replace("IF(", "5-Year IF(").encode(), 2025)

    def test_publisher_priority_even_if_print_and_electronic_ids_are_reversed(self):
        a, b = reference()
        publisher = dict(a, issn="1873-3476", aliases=["0378-5173"], value=6.7,
                         checkStatus="confirmed", url="https://example.org/alpha")
        wanted = {"0378-5173", "1873-4995"}
        refs, overrides, ambiguous = annual.select([a, b], wanted, [publisher], [a])
        self.assertEqual((refs, overrides, ambiguous), ([b], 1, 0))
        papers = [dict(journal="Alpha", issns=["0378-5173"]),
                  dict(journal="B.", issns=["1873-4995"]),
                  dict(journal="Another", issns=["0028-0836"])]
        self.assertEqual(apply_metrics(papers, [publisher] + refs), 0)
        self.assertEqual(papers[0]["jif"]["value"], 6.7)
        self.assertEqual(papers[1]["jif"]["checkStatus"], "reference")
        self.assertNotIn("jif", papers[2])

    def test_colliding_values_not_used_and_unrelated_rows_not_archived(self):
        a, b = reference()
        refs, _, conflicts = annual.select([a, b, dict(a, value=2.5)], {"0378-5173"}, [], [])
        self.assertFalse(refs)
        self.assertGreater(conflicts, 0)
        self.assertEqual(annual.select([a, b], {"1873-3476"}, [], [b])[0], [a])

    def test_cache_survives_network_failure_truncation_and_schema_changes(self):
        def offline(_):
            raise TimeoutError("offline fixture")

        for fetch in (offline, lambda _: SAMPLE.encode(), lambda _: b"unexpected schema"):
            a, b = reference()
            feed = dict(catalog=dict(journals=[dict(name="Beta", issn=b["issn"])]),
                        metricIndex=[a, b],
                        annualCheck=dict(year=2025, checkedAt="2026-08-01T12:30:00+00:00"),
                        papers=[dict(journal="Alpha", issns=a["aliases"], title="Untouched")])
            with self.subTest(fetch=fetch), contextlib.redirect_stdout(io.StringIO()):
                annual.supplement(feed, [], fetch)
                self.assertEqual(feed["annualCheck"]["status"], "retained")
                self.assertEqual(feed["annualCheck"]["checkedAt"], "2026-08-01T12:30:00+00:00")
                self.assertEqual(feed["metricIndex"], [a, b])
                self.assertEqual(feed["papers"][0]["jif"]["value"], a["value"])
                self.assertEqual(feed["papers"][0]["title"], "Untouched")


if __name__ == "__main__":
    unittest.main()
