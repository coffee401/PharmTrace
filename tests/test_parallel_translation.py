"""Offline integration tests for the scheduled translation jobs."""
from contextlib import nullcontext
from copy import deepcopy
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
import parallel_translation as tr


class TestParallel(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prompt = tr.neural.Prompt()

    def example(self, n=2):
        rows = [dict(id=str(i), title='Microneedle patch for drug delivery') for i in range(n)]
        rows.append(dict(id='curated', title='Microneedle study', titleZh='微针研究'))
        return dict(papers=rows, generatedAt="unchanged")

    def test_partitions_and_no_work(self):
        for n, size in [(0,0), (1,1), (81,2), (269,4)]:
            shards = tr.plan(self.example(n), self.prompt)
            self.assertEqual(len(shards), size)
            self.assertCountEqual([i for part in shards for i in part['title']], map(str, range(n)))

    def test_real_worker_interface_and_gate(self):
        prompt = self.prompt
        class Stub:
            def __call__(self, text, **kw):
                return '用于药物递送的微针贴片'
        engine = Stub()
        engine.prompt = prompt
        feed = self.example(3)
        spec = dict(digest='abc', shards=tr.plan(feed, prompt))
        with TemporaryDirectory() as tmp:
            def save(name, data):
                (Path(tmp)/name).write_text(json.dumps(data))
            with patch.object(tr.neural,'local_server',return_value=nullcontext(engine)), patch.object(tr,'dump',side_effect=save):
                tr.worker(deepcopy(feed),spec,0,(10,10))
            part = json.loads((Path(tmp)/'part-0.json').read_text())
        part['fields']['title']['changes']['1'][1]='不明的5 mg'
        part['fields']['title']['changes']['2'][0]='wrong source'
        report = tr.merge(feed, spec, {0:part}, prompt)
        self.assertEqual(report['title']['added'],1)
        self.assertEqual(report['title']['failed'],1)
        self.assertEqual(report['title']['errors'],1)
        self.assertEqual(report['title']['missing'],2)
        self.assertEqual(feed['papers'][-1]['titleZh'],'微针研究')
        self.assertEqual(feed['generatedAt'],'unchanged')
        self.assertTrue(feed['papers'][0]['titleRulePass'])

    def test_stale_result_and_lost_worker(self):
        feed = self.example(100)
        spec = dict(digest='abc', shards=tr.plan(feed,self.prompt))
        report = tr.merge(feed,spec,{0:dict(digest='old')},self.prompt)
        self.assertEqual(report['status'],'unavailable')
        self.assertEqual(report['title']['queued'],100)
        self.assertEqual(feed['papers'][-1]['titleZh'],'微针研究')
