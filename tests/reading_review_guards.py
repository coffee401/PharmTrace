"""UI/ingestion boundary smoke; fake data never leaves temporary memory/files.
python tests/reading_review_guards.py; Chromium optional via CHROMIUM_PATH.
"""
import io,json,os,sys,re
from contextlib import redirect_stdout
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from playwright.sync_api import sync_playwright,expect
from month_review import init,mk
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
import update
d=update.TODAY
new=mk(d,9)
new.update(doi='10.99999/unreleased-review-guard',title='Previously unseen paper with a pharmacology term',
           abstract='The authors report a study using an investigational drug delivery system and a negative control.',
           licenseUrl='https://creativecommons.org/licenses/by/4.0/',
           abstractRights='Author abstract, CC BY 4.0',
           url='https://doi.org/10.99999/unreleased-review-guard',
           sources=[dict(name='PubMed',url='https://pubmed.ncbi.nlm.nih.gov/47999999/')],
           titleChecked=True,abstractMachine=False,titleZhHash='claimed',
           titleZh='未经校对的错误术语',abstractZh='这也是未核机译结果')
with TemporaryDirectory() as tmp,redirect_stdout(io.StringIO()):
 f=Path(tmp)/'feed.js'
 for _ in range(2):
  with patch.object(update,'pubmed',return_value=[dict(new)]),patch.object(update,'crossref',return_value=[dict(new,sources=[dict(name='Crossref',url=new['url'])])]),patch.object(update,'translate',return_value=('ok',2,'test adapter; no model')):
   update.run(f)
 assert len(update.read_feed(f)['papers'])==1
 row=update.read_feed(f)['papers'][0]
 assert row['titleZh']==new['titleZh'] and row['abstractZh']==new['abstractZh'] and all(x in row['discovery'] for x in ('PubMed','Crossref'))
review=json.loads(re.search(r'const readingReview=Object\.freeze\((\{[^\n]+\})\);',(ROOT/'app.js').read_text(encoding="utf-8"))[1])
doi='10.1038/s41589-026-02414-8'
r=review['doi:'+doi]
matched=dict(new,doi=doi.upper(),id='unused-id-exact',title=r['original'])
changed=dict(new,doi=doi,id='unused-id-changed',title=r['original']+' — revised')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
 p,ctx,err=init(b,[row])
 head=p.locator('.paper .titleOpen').first
 expect(head).to_have_text(new['title'])
 head.click()
 cap=p.locator('.readingLead .cap')
 abstract=p.locator('.readingLead .abText')
 expect(cap).to_contain_text('中文摘要（未核机译）')
 expect(abstract).to_contain_text(new['abstractZh'])
 assert not p.get_by_text(new['titleZh'],exact=True).count()
 p.click('[data-action=bilingual]')
 expect(abstract).to_contain_text(new['abstract'])
 expect(p.locator('[data-action=bilingual]')).to_be_focused()
 p.click('[data-action=bilingual]')
 expect(abstract).to_contain_text(new['abstractZh'])
 p.click('#settings'); expect(p.locator('#unreviewedMT')).to_have_attribute('aria-checked','false')
 expect(p.locator('#unreviewedMT')).to_have_text('显示未核题名机译')
 p.click('#unreviewedMT'); expect(p.locator('#unreviewedMT')).to_have_attribute('aria-checked','true')
 p.keyboard.press('Escape')
 expect(head).to_have_text(new['titleZh'])
 expect(p.locator('.paper h3 small')).to_have_text('未核机译')
 expect(p.locator('.readingLead .cap')).to_contain_text('未核机译')
 p.click('.paper [data-action=share]')
 expect(p.locator('#modal')).not_to_contain_text(new['titleZh'])
 expect(p.locator('#modal')).not_to_contain_text(new['abstractZh'])
 p.keyboard.press('Escape');p.click('#settings');p.click('#unreviewedMT');p.keyboard.press('Escape')
 expect(head).to_have_text(new['title'])
 expect(cap).to_contain_text('未核机译')
 p.click('#settings');p.click('#zh');p.keyboard.press('Escape')
 expect(abstract).to_contain_text(new['abstract'])
 assert not p.locator('[data-action=bilingual]').count()
 p.click('#settings');p.click('#unreviewedMT');p.keyboard.press('Escape')
 expect(abstract).to_contain_text(new['abstract'])
 expect(head).to_have_text(new['title'])
 p.click('#settings');p.click('#zh');p.keyboard.press('Escape')
 expect(abstract).to_contain_text(new['abstractZh'])
 assert not err,err
 ctx.close()
 cases=[
  ({'doi':'10.1002/advs.79118'},'英文原摘要'),
  ({'doi':'10.3390/pharmaceutics18121641'},'英文原摘要'),
  ({'doi':'10.3390/pharmaceutics18121642'},'英文原摘要'),
  ({'abstractOriginalOnly':True,'licenseUrl':'https://creativecommons.org/licenses/by-nd/4.0/'},'原样展示'),
  ({'abstractOriginalOnly':True,'licenseUrl':'https://creativecommons.org/licenses/by-nc-nd/4.0/'},'原样展示'),
  ({'licenseUrl':'https://creativecommons.org.evil.example/licenses/by/4.0/'},'英文原摘要'),
  ({'licenseUrl':''},'英文原摘要'),
  ({'abstractRights':''},'英文原摘要'),
  ({'authors':[]},'英文原摘要'),
  ({'abstractZh':'Bad language fail closed'},'英文原摘要'),
  ({'abstractZh':''},'英文原摘要'),
  ({'abstract':''},'本站未收录摘要'),
  ({'licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/'},'中文摘要（未核机译）'),
 ]
 for change,want in cases:
  # Test defense in depth with an intentionally malformed view fixture. Production
  # ingestion already strips non-permissive and missing-original abstract fields.
  p,ctx,err=init(b,[dict(row,**change)],w=390)
  p.locator('.paper .titleOpen').click()
  expect(p.locator('.readingLead .cap')).to_contain_text(want)
  if '未核机译' not in want:
   assert not p.get_by_text(new['abstractZh'],exact=True).count()
   assert not p.locator('[data-action=bilingual]').count()
  else:
   expect(p.locator('.readingLead .abText')).to_contain_text(new['abstractZh'])
  assert not err,err
  ctx.close()
 for record,want in ((matched,r['zh']),(changed,changed['title'])):
  p,ctx,err=init(b,[record]);expect(p.locator('.paper .titleOpen')).to_have_text(want);assert not err;ctx.close()
 b.close()
print('PASS two updater/merge rounds; new DOI through updater defaults to labeled Chinese abstract; original/Chinese toggle, global switch, title-only opt-in and exclusion from sharing pass; permissions, absent originals or translations, and 3 held abstracts fail closed; exact DOI+title review expires if wording changes.')
