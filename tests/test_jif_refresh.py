"""Deterministic year rollover, policy, extraction, and atomic refresh coverage."""
from datetime import datetime, timezone
from pathlib import Path
import json
import sys
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from urllib.error import HTTPError

R=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(R/"scripts"))
from refresh_metrics import (Refuse, official_metric, robot_rules, refresh, run,
                             plan, TERMS, HOST, read_feed, write_feed)
from metrics import apply_metrics
from harvest import TODAY

source={"journal":"Pharmaceutics","issn":"1999-4923","aliases":[],
        "provider":"mdpi-imprint","address":"https://www.mdpi.com/journal/pharmaceutics/imprint",
        "accessBasis":TERMS}
NOW=datetime(2026,12,16,15,0,tzinfo=timezone.utc)
STAMP="2026-12-16T15:00:00+00:00"
OLD={"journal":source["journal"],"issn":source["issn"],"aliases":[],
     "value":6.0,"year":2024,"url":source["address"],"checkedAt":"2025-07-01T00:00:00+00:00"}
RULES="User-agent: *\nAllow: /\nDisallow: /journal/unknown/\n"
LEGIT='''<tr><td>Full Journal Title</td><td>Pharmaceutics</td></tr>
<tr><td><a>ISSN (electronic)</a></td><td><a>1999-4923</a></td></tr>
<tr><td>5-Year Impact Factor</td><td>9.9 (2025)</td></tr>
<tr><td>CiteScore</td><td>15.4 (2025)</td></tr>
<tr><td>Impact Factor</td><td><strong>6.9</strong> (2025)</td></tr>'''
def page(body=LEGIT,title='Journal Imprint | Pharmaceutics | MDPI'):
    return '<title>'+title+'</title><script>"Impact Factor"</script><table>'+body+'</table>'
def regular(body=LEGIT,robots=RULES):
    def f(url, accept):
        assert url in (source["address"],f"https://{HOST}/robots.txt")
        return robots if accept=="text/plain" else page(body)
    return f

class PublisherPolicy(TestCase):
    def test_exact_jif_and_year(self):
        self.assertEqual(official_metric(page(),source,2026),(2025,6.9))
    def test_wrong_indicators_and_wrong_journal(self):
        for label in ("CiteScore","5-Year Impact Factor","Journal Citation Indicator","SJR"):
            html=page(LEGIT.replace('<td>Impact Factor</td>',f'<td>{label}</td>'))
            with self.subTest(label=label),self.assertRaises(Refuse):
                official_metric(html,source,2026)
        for body in (LEGIT.replace("1999-4923","1424-8247"),
                     LEGIT.replace(">Pharmaceutics<",">Pharmaceutics Reports<")):
            with self.assertRaises(Refuse):
                official_metric(page(body),source,2026)
    def test_no_year_and_future_and_ambiguous(self):
        for body in (LEGIT.replace("6.9</strong> (2025)","6.9</strong>"),
                     LEGIT.replace("6.9</strong> (2025)","6.9</strong> (2026)"),
                     LEGIT+'<tr><td>Impact Factor</td><td>7.9 (2025)</td></tr>'):
            with self.subTest(body=body[-120:]),self.assertRaises(Refuse):
                official_metric(page(body),source,2026)
    def test_robots_specific_and_special_patterns(self):
        a=robot_rules('User-agent: *\nAllow: /journal/pharmaceutics/imprint\nUser-agent: UmbrellaJIF\nDisallow: /\n')
        self.assertFalse(a('/journal/pharmaceutics/imprint'))
        a=robot_rules('User-agent: *\nAllow: /\nDisallow: /journal/*/imprint$\n')
        self.assertFalse(a('/journal/pharmaceutics/imprint')); self.assertTrue(a('/journal/pharmaceutics/home'))
    def test_reject_insecure_other_origins_or_paths(self):
        for url in ("http://"+HOST+"/journal/pharmaceutics/imprint","https://example.org/journal/pharmaceutics/imprint",
                    "https://"+HOST+"/journal/pharmaceutics/imprint?redirect=127.0.0.1","https://"+HOST+"/lookup"):
            with self.subTest(url=url),self.assertRaises(Refuse):
                plan(dict(source,address=url))

class AnnualRefresh(TestCase):
    def test_new_year_updates_prior_and_existing_works(self):
        out,s=refresh([OLD],[source],NOW,regular())
        self.assertEqual((out[0]["year"],out[0]["checkedAt"],s["updated"]), (2025,STAMP,1))
        rows=[dict(journal=source["journal"],issns=[source["issn"]],doi=str(i)) for i in range(2)]
        apply_metrics(rows,out)
        self.assertEqual([p["jif"]["value"] for p in rows],[6.9,6.9])
        self.assertEqual([p["jif"]["checkedAt"] for p in rows],[STAMP,STAMP])
        next_table,next_status=refresh(out,[source],NOW,regular())
        self.assertEqual(next_status["updated"],0);self.assertEqual(next_table,out)
    def test_failure_retains_provenance_and_refused_robot_has_zero_page_requests(self):
        for robots in ('User-agent: *\nDisallow: /\n',
                       'User-agent: *\nAllow: /\nUser-agent: UmbrellaJIF\nDisallow: /\n'):
            called=[]
            def blocked(url, accept):
                called.append(url)
                return robots
            table,s=refresh([OLD],[source],NOW,blocked)
            self.assertEqual(called,[f'https://{HOST}/robots.txt'])
            self.assertEqual((table[0]["value"],table[0]["year"],table[0]["checkedAt"],s["retained"],s["failed"]),
                             (6.0,2024,OLD["checkedAt"],1,1))
        def denied(url,accept):
            if accept=="text/plain":return RULES
            raise HTTPError(url,403,"denied",None,None)
        table,s=refresh([OLD],[source],NOW,denied)
        self.assertEqual(s["rows"][0]["reason"],"HTTP 403")
        self.assertEqual(table[0]["value"],6.0)
    def test_older_year_conflicting_and_missing_never_overwrite(self):
        for body,phrase in [(LEGIT.replace("(2025)</td></tr>","(2023)</td></tr>"),"older"),
                            (LEGIT.replace("6.9</strong> (2025)","6.9</strong> (2024)"),"conflict"),
                            (LEGIT.replace("6.9</strong> (2025)","6.9</strong>"),"year")]:
            out,s=refresh([OLD],[source],NOW,regular(body))
            self.assertEqual(out[0]["year"],2024)
            self.assertIn(phrase,s["rows"][0]["reason"])
        out,s=refresh([],[source],NOW,regular(LEGIT.replace("6.9</strong> (2025)","6.9</strong>")))
        self.assertEqual(out,[]);self.assertEqual(s["rows"][0]["status"],"missing")
        self.assertEqual((s["directory"],s["total"]),(1,0))
    def test_real_feed_refresh_preserves_all_non_jif_fields(self):
        with TemporaryDirectory() as t,patch("refresh_metrics.refresh",wraps=lambda entries,sources,now:
              refresh(entries,sources,now,regular())):
            repo=Path(t)
            (repo/"data").mkdir()
            (repo/"config").mkdir()
            before=read_feed(R/"data/feed.js")
            for p in before["papers"]:
                p.pop("jif",None)
            write_feed(before,repo/"data/feed.js")
            (repo/"config/metrics.json").write_text(json.dumps([OLD]))
            (repo/"config/metrics-sources.json").write_text(json.dumps({"allowed":[source]}))
            run(repo)
            post=read_feed(repo/"data/feed.js")
            matched=[p for p in post["papers"] if p.get("jif")]
            self.assertTrue(matched)
            self.assertTrue(all(p["jif"]["year"]==2025 for p in matched))
            post.pop("metricRefresh")
            before.pop("metricRefresh",None)
            for p in post["papers"]:p.pop("jif",None)
            self.assertEqual(before,post)
