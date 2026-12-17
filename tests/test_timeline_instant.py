"""An author date, a verified publication instant and an ingest time are distinct."""
import unittest
from test_pipeline import record
from update import Catalog, sanitize


def seed(**kwargs):
    row=record(date="2026-12-15")
    row.update(publishedAt="2026-12-15T21:42:05-05:00",publishedAtType="publisher-online",
               publishedAtPrecision="minute",publishedAtSource="https://publisher.example/paper",
               firstSeen="2026-12-16",firstSeenAt="2026-12-15T22:01:00Z")
    row.update(kwargs)
    return row


class TimelineInstants(unittest.TestCase):
    def test_cross_midnight_time_does_not_move_the_timeline_day(self):
        r=sanitize(seed())
        self.assertEqual(r["date"],"2026-12-15")
        self.assertEqual(r["publishedAt"],"2026-12-15T21:42:05-05:00")
        self.assertEqual(r["firstSeenAt"],"2026-12-15T22:01:00+00:00")
        self.assertNotEqual(r["publishedAt"],r["firstSeenAt"])

    def test_missing_publisher_or_explicit_precision_leaves_blank(self):
        for changed in (
            dict(publishedAt="2026-12-15"),dict(publishedAt="2026-12-15T00:00:00+00:00"),
            dict(publishedAt="2026-12-15T18:00"),dict(publishedAt="2026-12-15T18:00+27:00"),
            dict(publishedAt="2026-12-15T18:00+10:65"),dict(publishedAt="2026-12-15T18:00+14:01"),
            dict(publishedAtPrecision="day"),dict(publishedAtSource="javascript:void(0)"),
            dict(publishedAtType="crossref-index"),dict(dateType="刊期"),
            dict(publishedAtSource="https://api.crossref.org/works/test"),
        ):
            with self.subTest(changed=changed):
                self.assertFalse(sanitize(seed(**changed))["publishedAt"])

    def test_curation_or_later_sync_never_moves_first_ingestion(self):
        c=Catalog()
        self.assertTrue(c.add(seed()))
        self.assertTrue(c.add(seed(firstSeenAt="2026-12-16T13:00:00+08:00"),curated=True))
        self.assertEqual(c.rows()[0]["firstSeenAt"],"2026-12-15T22:01:00+00:00")
        c=Catalog()
        self.assertTrue(c.add(seed(firstSeenAt="")))
        self.assertTrue(c.add(seed()))
        self.assertEqual(c.rows()[0]["firstSeenAt"],"")


if __name__=="__main__":
    unittest.main()
