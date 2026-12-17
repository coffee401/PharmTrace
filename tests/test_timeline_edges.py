"""Independent sanity fixtures: online date, metadata clocks, ingest and source deadlines."""
import pathlib,os,sys,unittest
from xml.etree import ElementTree as ET
from unittest.mock import patch
R=pathlib.Path(os.environ.get('UMBRELLA_ROOT') or pathlib.Path(__file__).resolve().parents[1])
sys.path.insert(0,str(R/'tests'))
from test_pipeline import record
import harvest as h
from update import sanitize,Catalog
def item(**opts):
 row=record(date='2024-02-29',publishedAt='2024-02-29T20:06Z',publishedAtPrecision='minute',publishedAtSource='https://publisher.example/paper',publishedAtType='publisher-online',firstSeen='2025-01-03',firstSeenAt='2025-01-02T16:30:00Z')
 return dict(row,**opts)
class Timeline(unittest.TestCase):
 def test_leap_and_beijing(self):
  r=sanitize(item());self.assertEqual(r['date'],'2024-02-29')
  self.assertEqual(h.datetime.fromisoformat(r['publishedAt']).astimezone(h.HERE).strftime('%Y-%m-%d %H:%M'),'2024-03-01 04:06')
  self.assertEqual(r['firstSeen'],'2025-01-03');self.assertEqual(r['firstSeenAt'],'2025-01-02T16:30:00+00:00')
 def test_index_does_not_supply_clock(self):
  m={'title':['Nanomedicine'],'DOI':'10.1234/example','container-title':['Test'],'created':{'date-time':'2025-01-03T15:30:37Z'},'indexed':{'date-parts':[[2025,1,4]],'date-time':'2025-01-04T15:11:48Z'},'deposited':{'date-time':'2025-01-01T01:12:41Z'},'published-print':{'date-parts':[[2024,4,28]]},'published-online':{'date-parts':[[2024,2,29]]}}
  r=h.crossref_row(m);self.assertEqual((r['date'],r['dateType']),('2024-02-29','在线发表'));self.assertFalse(r.get('publishedAt'))
  del m['published-print'];m['published-online']={'date-parts':[[2024,2]]};self.assertIsNone(h.crossref_row(m))
  m['published-online']={'date-parts':[[2024,2,30]]};self.assertIsNone(h.crossref_row(m))
 def test_nlm_ignores_index_hour(self):
  def event(kind,day):return f'<PubMedPubDate PubStatus="{kind}"><Year>2024</Year><Month>06</Month><Day>{day}</Day><Hour>15</Hour><Minute>47</Minute></PubMedPubDate>'
  def sample(history):return h.pubmed_row(ET.fromstring(f'<PubmedArticle><MedlineCitation><PMID>123</PMID><Article><ArticleTitle>Liposomes for drug delivery</ArticleTitle><Journal><Title>Test Journal</Title><JournalIssue><PubDate><Year>2024</Year><Month>08</Month><Day>16</Day></PubDate></JournalIssue></Journal></Article></MedlineCitation><PubmedData><History>{history}</History></PubmedData></PubmedArticle>'))
  load=event('entrez',16)+event('medline',18)+event('pubmed',20)
  r=sample(load);self.assertEqual((r['date'],r['dateType']),('2024-08-16','刊期'));self.assertFalse(r.get('publishedAt'))
  r=sample(load+event('epublish',3));self.assertEqual(r['date'],'2024-06-03');self.assertFalse(r.get('publishedAt'))
 def test_ineligible_clock(self):
  values=['2024-02-29','2024-02-29T00:00Z','2024-02-29T06:18','2024-02-29T23:11+14:01','2024-02-29T21:54+08:65','2024-02-29T08:65:00Z','2024-02-29T24:00:00Z','2024-02-30T09:00Z','2023-02-29T09:00Z','2024-03-05T14:01Z']
  for v in values:
   with self.subTest(v=v):self.assertFalse(sanitize(item(publishedAt=v))['publishedAt'])
  for changed in [dict(publishedAtType='indexed'),dict(publishedAtType='crossref-deposit'),dict(publishedAtType='News'),dict(publishedAtPrecision='day'),dict(publishedAtSource=''),dict(dateType='刊期')]:
   with self.subTest(changed=changed):self.assertFalse(sanitize(item(**changed))['publishedAt'])
  for v in ['2025-01-02T14:00Z','2025-01-03T12:30','2025-01-03']:
   self.assertFalse(sanitize(item(firstSeenAt=v))['firstSeenAt'])
 def test_late_report_and_multiple_crawls(self):
  cat=Catalog();self.assertTrue(cat.add(item()));self.assertTrue(cat.add(item(firstSeen='2025-03-09',firstSeenAt='2025-03-09T15:30Z')))
  self.assertTrue(cat.report(dict(doi=item()['doi'],date='2025-02-21',url='https://news.example/article',title='Media report',name='News')))
  r=cat.rows()[0];self.assertEqual((r['date'],r['firstSeen'],r['firstSeenAt'],r['reports'][0]['date']),('2024-02-29','2025-01-03','2025-01-02T16:30:00+00:00','2025-02-21'))
 def test_expired_budget_before_network(self):
  with patch.object(h,'END',0),patch.object(h,'urlopen') as mock:
   with self.assertRaises(TimeoutError):h.fetch('https://example.org/test',{})
   notes=set();self.assertEqual(list(h.pubmed('2024-01-01',3,notes)),[]);self.assertTrue(notes)
   notes=set()
   with self.assertRaises(TimeoutError):list(h.crossref('2024-01-01',3,notes))
   self.assertTrue(notes)
   mock.assert_not_called()
if __name__=='__main__':unittest.main(verbosity=2)
