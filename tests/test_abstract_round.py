import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import update


class AbstractRound(unittest.TestCase):
    def test_failure_isolated_and_restricted_excluded(self):
        rows = [dict(id='stored', doi='a', abstract='Existing'),
                dict(id='private', doi='b', abstractOriginalLookup={'pmid':'123'}),
                dict(id='eligible', doi='c', abstract='')]
        def supply(items, budget):
            self.assertEqual([r['id'] for r in items], ['eligible'])
            items[0]['abstract']='Added'
            return dict(checked=1, added=1, failed=0, remaining=0)
        with patch('crossref_abstracts.enrich', side_effect=supply), patch('abstracts.enrich', side_effect=TimeoutError):
            state = update.supplement_abstracts(rows)
        self.assertEqual(state['added'], 1)
        self.assertEqual(state['databases']['error'], 'TimeoutError')
        self.assertEqual(rows[0]['abstract'], 'Existing')
        self.assertNotIn('abstract', rows[1])
        self.assertEqual(rows[2]['abstract'], 'Added')
