"""No network required. Check the feed/display contract for enhanced titles and leads."""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import enrich


class TitlesAndNews(unittest.TestCase):
    def test_mismatching_original_discards_translation(self):
        p = dict(id='a', title='Study of 20 mg', titleZh='研究 10 mg', titleZhHash='old')
        feed = dict(papers=[p])
        enrich.title_status(feed, [dict(id='a', original='Study of 10 mg', zh='研究 10 mg')])
        self.assertFalse(feed['assistedTitles'])
        self.assertEqual(p['titleZh'], '')
        self.assertNotIn('titleZhHash', p)
        self.assertEqual(feed['titleAudit']['held'], 1)

    def test_repair_keeps_id_and_source(self):
        p = dict(id='a', title='Microneedle patch for wound repair',
                 titleZh='用于创面修复的微针贴片', titleZhHash='old')
        feed = dict(papers=[p])
        enrich.title_status(feed, [dict(id=p['id'], original=p['title'], zh='用于伤口修复的微针贴片')])
        self.assertEqual(feed['assistedTitles']['a']['original'], p['title'])
        self.assertTrue(p['titleRulePass'])
        self.assertEqual(feed['titleAudit']['passed'], 1)

    def test_failure_retains_links_and_literature_time(self):
        previous = dict(autoCoverage={'links': [{'name': 'example'}]})
        feed = dict(papers=[], generatedAt='2026-01-01T00:00:00Z')
        with patch.object(enrich.coverage_auto, 'aggregate', side_effect=TimeoutError):
            enrich.collect_news(feed, previous)
        self.assertEqual(feed['autoCoverage']['sources'][0]['status'], 'error')
        self.assertEqual(feed['autoCoverage']['links'], previous['autoCoverage']['links'])
        self.assertEqual(feed['generatedAt'], '2026-01-01T00:00:00Z')
