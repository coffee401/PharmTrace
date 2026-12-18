"""Independent, synthetic tests: no requests, no restricted article strings."""
import copy, json, sys, unittest, io
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
from tempfile import TemporaryDirectory
BASE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(BASE/'scripts'))
import update,translate,harvest,guides

ND='https://creativecommons.org/licenses/by-nd/4.0/'
NCND='https://creativecommons.org/licenses/by-nc-nd/4.0/'
BY='https://creativecommons.org/licenses/by/4.0/'
CC0='https://creativecommons.org/publicdomain/zero/1.0/'
AB='An original-only abstract used as a sentinel. Here, we developed dissolving microneedles for this topic. We compared in vitro drug release with that of a matched control and evaluated cell viability in several samples. Further research is suggested.'
ZH='防止向外传播未经许可的翻译'
PROOF='https://publisher.example/paper/right-statement'
ARTICLE='https://doi.org/10.12345/ndtest'
WH='2026-12-16T15:00:00Z'
FAKE={"sourceUrl":ARTICLE,"review":"automatic-unreviewed","insights":[{"label":"LEAK"}]}
ROW=dict(doi='10.12345/ndtest',id='doi:10.12345/ndtest',authors=['One Author'],journal='Testing Journal',title='Formulation and controlled release for controlled testing',titleZh='既有题名',language='en',topics=['药物递送'],date='2026-12-16',url=ARTICLE,abstract=AB,abstractZh=ZH,abstractZhHash='old-ZH',abstractMachine=True,abstractRights="CC BY-ND 4.0",licenseUrl=ND,abstractOriginalOnly=True,abstractLicenseProof=PROOF,abstractUrl=ARTICLE,autoGuide=FAKE)
def original(**kw):
    return dict(ROW,**kw)
def by(**kw):
    r=original(licenseUrl=BY,abstractRights='CC BY 4.0')
    for k in ('abstractOriginalOnly','abstractLicenseProof'):
        r.pop(k)
    return dict(r,**kw)
class Rights(unittest.TestCase):
    def assert_no_derivatives(self,r):
        self.assertFalse(r.get('abstractZh'))
        self.assertFalse(r.get('abstractZhHash'))
        self.assertFalse(r.get('abstractMachine'))
        self.assertFalse(r.get('autoGuide'))
    def test_hand_verified_original_only(self):
        for license,right in [(ND,'CC BY-ND 4.0')]:
            with self.subTest(right=right):
                r=update.sanitize(original(licenseUrl=license,abstractRights=right))
                self.assertEqual(r.get('abstract'),AB)
                self.assertIs(r.get('abstractOriginalOnly'),True)
                self.assertEqual(r.get('licenseUrl'),license)
                self.assertEqual(r.get('abstractLicenseProof'),PROOF)
                self.assert_no_derivatives(r)
    def test_fail_closed_on_no_proof(self):
        for bad in ("",None,"https://evil.example@publisher.example/copyright","javascript:void(0)","http://publisher.example/statement"):
            with self.subTest(url=bad):
                r=update.sanitize(original(abstractLicenseProof=bad))
                self.assertFalse(r.get("abstract"))
                self.assert_no_derivatives(r)
    def test_flag_requires_literal_true(self):
        for bad in ("true","false",1,False,None):
            with self.subTest(flag=bad):
                self.assertFalse(update.sanitize(original(abstractOriginalOnly=bad)).get('abstract'))
    def test_licensing_and_authorship_gate(self):
        for kwargs in [dict(authors=[]),dict(abstract=''),dict(licenseUrl='https://creativecommons.org/licenses/by-nc/4.0/'),dict(licenseUrl='https://example.org/licenses/by-nd/4.0/'),dict(licenseUrl='https://creativecommons.org.evil.example/licenses/by-nd/4.0/'),dict(licenseUrl='javascript:invalid'),dict(abstractRights=''),dict(licenseUrl=NCND,abstractRights='CC BY-NC-ND 4.0')]:
            with self.subTest(kwargs=kwargs):
                r=update.sanitize(original(**kwargs))
                self.assertFalse(r.get('abstract'))
                self.assert_no_derivatives(r)
    def test_normal_licensed_abstract_unchanged(self):
        for url,rights in [(BY,"CC BY 4.0"),(CC0,"CC0 1.0")]:
            row=by(abstractZhHash='',licenseUrl=url,abstractRights=rights)
            s=update.sanitize(row)
            self.assertEqual(s.get('abstract'),AB)
            self.assertEqual(s.get('abstractZh'),ZH)
            self.assertFalse(s.get('abstractOriginalOnly'))
            self.assertTrue(guides.make(s,WH))
    def test_actual_index_never_contains_an_unlicensed_translation(self):
        rows=update.read_feed(update.DATA).get('papers', [])
        for row in rows:
            if row.get('abstractZh'):
                self.assertIn(row.get('licenseUrl'),(BY,CC0))
                self.assertTrue(row.get('abstract'))
                self.assertFalse(row.get('abstractOriginalOnly'))
            if row.get('licenseUrl')==NCND:
                self.assert_no_derivatives(row)
                self.assertFalse(row.get('abstract'))
    def test_provider_is_not_given_original_only_abstract(self):
        row=original(titleZh='',abstractZh='',abstractZhHash='',abstractMachine=False)
        seen=[]
        def factory():
            def show(s):
                seen.append(s)
                return '受控测试用制剂与控释'
            return show
        translate.translate([row],factory=factory)
        self.assertEqual(seen,[ROW['title']])
        self.assertFalse(row.get('abstractZh'))
    def test_guide_never_uses_no_derivatives(self):
        self.assertIsNone(guides.make(original(),WH))
        self.assertIsNone(guides.make(original(licenseUrl=BY),WH))
    def test_no_auto_discovery_of_nd_abstracts(self):
        raw=dict(DOI=ROW['doi'],title=[ROW['title']+" of Liposomes"],**{'container-title':[ROW['journal']],'published-online': {'date-parts':[[2026,12,16]]}},abstract=AB,author=[{'given':'One','family':'Author'}])
        for license in (ND,NCND):
            with self.subTest(license=license):
                r=harvest.crossref_row(dict(raw,license=[{'URL':license,'content-version':'vor','start':{'timestamp':0}}]))
                self.assertTrue(r)
                self.assertFalse(r.get('abstract'))
                self.assertFalse(r.get('abstractOriginalOnly'))
        for ver,ts in [('am',0),('vor',9999999999999)]:
            with self.subTest(ver=ver,ts=ts):
                r=harvest.crossref_row(dict(raw,license=[{'URL':BY,'content-version':ver,'start':{'timestamp':ts}}]))
                self.assertTrue(r)
                self.assertFalse(r.get('abstract'))
    def test_merge_updates_from_translatable_to_reviewed_original_only(self):
        c=update.Catalog()
        self.assertTrue(c.add(by()))
        self.assertTrue(c.add(original(),curated=True))
        r=c.rows()[0]
        self.assertEqual(r.get('abstract'),AB)
        self.assertIs(r.get('abstractOriginalOnly'),True)
        self.assertEqual(r.get('licenseUrl'),ND)
        self.assert_no_derivatives(r)
        self.assertTrue(c.add(by()))
        r=c.rows()[0]
        self.assertIs(r.get('abstractOriginalOnly'),True)
        self.assertEqual(r.get('licenseUrl'),ND)
        self.assert_no_derivatives(r)
    def test_roundtrip_to_data_does_not_include_translation(self):
        row=update.sanitize(original())
        with TemporaryDirectory() as tmp:
            out=Path(tmp,'feed.js')
            update.write_feed({'papers':[row]},out)
            result=update.read_feed(out)['papers'][0]
            self.assertEqual(result.get('abstract'),AB)
            self.assert_no_derivatives(result)
    def test_daily_pipeline_applies_and_revokes_reviewed_nd_whitelist(self):
        fieldnames=('abstract','abstractOriginalOnly','abstractRights','licenseUrl','abstractLicenseProof','abstractUrl')
        whitelist={ROW['doi']:{k:ROW[k] for k in fieldnames}}
        curated=by(abstract=AB,abstractZh=ZH,abstractZhHash='old-ZH')
        upstream=lambda name: {
            'curated':[copy.deepcopy(curated)],
            'extra':[],
            'recent':[],
            'original-abstracts':whitelist
        }.get(name,real_config(name))
        # Avoid needing the synthetic record to pass journal-map matching; it is already manually classified.
        with TemporaryDirectory() as d,patch.object(update,'pubmed',return_value=[]),patch.object(update,'crossref',return_value=[]),redirect_stdout(io.StringIO()):
            real_config=update.config
            data=Path(d,'feed.js')
            with patch.object(update,'config',side_effect=upstream):
                f=update.run(data,skip_translation=True)
                r=f['papers'][0]
                self.assertEqual(r.get('abstract'),AB)
                self.assertEqual(r.get('licenseUrl'),ND)
                self.assertIs(r.get('abstractOriginalOnly'),True)
                self.assert_no_derivatives(r)
                stable=r['id']
                # Audit can be changed from a reviewed original to withholding, keeping identities.
                whitelist.clear()
                curated.update(abstract='',abstractZh='',abstractZhHash='',licenseUrl='',abstractRights='')
                r=update.run(data,skip_translation=True)['papers'][0]
                self.assertEqual(r.get('id'),stable)
                self.assertFalse(r.get('abstract'))
                self.assertFalse(r.get('abstractOriginalOnly'))
                self.assertFalse(r.get('abstractLicenseProof'))
                self.assertEqual(r.get('abstractUrl'),ARTICLE)
                self.assert_no_derivatives(r)

    def test_ncnd_lookup_is_only_an_allowlisted_public_pointer(self):
        lookup=dict(pmid='99999',licenseUrl=NCND,licenseProof=PROOF,
                    sourceUrl='https://pubmed.ncbi.nlm.nih.gov/99999/#abstract',
                    attribution='Copyright 2026; please attribute the publisher')
        row=original(pmid='99999',licenseUrl=NCND,abstractOriginalLookup=dict(lookup,abstract=AB,translation=ZH))
        n=update.sanitize(row)
        self.assertEqual(n.get('abstractOriginalLookup'),lookup)
        self.assertFalse(n.get('abstract'))
        self.assert_no_derivatives(n)
        for bad in (dict(pmid='99998'),dict(licenseUrl=BY),dict(sourceUrl='https://pubmed.ncbi.nlm.nih.gov.fake.example/99999/'),
                    dict(sourceUrl='https://pubmed.ncbi.nlm.nih.gov/99998/'),dict(licenseProof='file:/synthetic-test-path'),
                    dict(attribution=''),dict(sourceUrl='https://pubmed.ncbi.nlm.nih.gov/99999/#unverified'),dict(sourceUrl='https://pubmed.ncbi.nlm.nih.gov/99999/?access_token=secret')):
            with self.subTest(bad=bad):
                self.assertFalse(update.sanitize(dict(row,abstractOriginalLookup=dict(lookup,**bad))).get('abstractOriginalLookup'))
    def test_real_curated_ncnd_entries_only_store_pointer(self):
        catalog=update.read_feed(update.DATA)['papers']
        feed={row['doi']:row for row in catalog}
        lookup_rows=update.config('original-abstract-lookups')
        self.assertTrue(isinstance(lookup_rows,dict))
        for doi,lookup in lookup_rows.items():
            with self.subTest(doi=doi):
                row=feed[doi]
                self.assertTrue(row.get('abstractOriginalLookup'))
                self.assertEqual(row.get('abstractOriginalLookup'),lookup)
                self.assertFalse(row.get('abstract'))
                self.assertFalse(row.get('abstractZh'))
                self.assertFalse(row.get('abstractOriginalOnly'))
                self.assertFalse(row.get('autoGuide'))
        self.assertNotIn('10.1016/j.ijpharm.2026.127772',lookup_rows)
if __name__=='__main__': unittest.main(verbosity=2)

