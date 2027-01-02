"""Root, repository subpath, and standalone HTML smoke using actual packaged metadata.
CHROMIUM_PATH=/tmp/chromium python fresh_browser_smoke.py ./source ./offline.html
No crawling: every HTTP(S) request is intercepted, static files only.
"""
import hashlib,json,os,re,sys
from pathlib import Path
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright,expect

if len(sys.argv) not in (1,3):raise SystemExit(__doc__)
ROOT=(Path(sys.argv[1]) if len(sys.argv)==3 else Path(__file__).resolve().parents[1]).resolve()
STANDALONE=(Path(sys.argv[2]) if len(sys.argv)==3 else ROOT/"安布雷拉-Coffee401版-真实抓取-离线预览.html").resolve()
MAIN=('index.html','app.js','refresh.js','search-pubmed.js','search-crossref.js','abstract-check.js','abstract-reader.js','styles.css','journals.css','journals.js','discovery.css','discovery.js','data/feed.js','assets/about-timeline.webp','assets/umbrella.svg','assets/umbrella-32.png','assets/umbrella-touch.png')
HOST='umbrella.qa'
FEED=ROOT/'data/feed.js'
RAW=FEED.read_text(encoding="utf-8")
MODEL=json.loads(re.fullmatch(r'window\.UMBRELLA_FEED\s*=\s*(\{.*\})\s*;\s*',RAW,re.S)[1])
ROWS=MODEL['papers']
PAPER=next((p for p in ROWS if p.get('doi') and p.get('abstract')),next((p for p in ROWS if p.get('doi') or p.get('pmid')),None))
DATE=re.compile(r'^\d{4}-\d{2}-\d{2}$')
DAYS=sorted({p['date'] for p in ROWS if DATE.fullmatch(p['date'])})
DATE_INFO=(DAYS[0],DAYS[-1]) if DAYS else ()
QUERY=(PAPER.get('doi') or PAPER.get('pmid') or PAPER['title']) if PAPER else None
FP=lambda b:hashlib.sha256(b).hexdigest()
SOURCE=(ROOT/'app.js').read_text(encoding="utf-8")
match=re.search(r'const readingReview=Object\.freeze\((\{[^\n]+\})\);',SOURCE)
REVIEW=json.loads(match[1]) if match else {}
heldMatch=re.search(r'const abstractReviewHold=new Set\((\[[^\n]+\])\);',SOURCE)
HELD=set(json.loads(heldMatch[1])) if heldMatch else set()
AB_REVIEW=json.loads(re.search(r'const abstractReadingReview=Object\.freeze\((\{[^\n]+\})\);',SOURCE)[1])
def expected_title(p):
    if not p:
        return None
    for source in [REVIEW, MODEL.get('assistedTitles', {})]:
        entry = source.get(p['id'], {})
        if entry.get('original') == p['title']:
            return entry['zh'].strip()
    if p.get('titleRulePass') and not p.get('titleZhIssue'):
        return p['titleZh'].strip()
    return p['title'].strip()
TITLE=expected_title(PAPER)
PAGE_ERRORS=[]

def check(browser,base,width,tz):
    ctx=browser.new_context(viewport={"width":width,"height":820},reduced_motion="reduce",timezone_id=tz)
    external,errors,failed,visited=[],[],[],[]
    hosted=base.startswith("https://")
    def route(r):
        v=urlsplit(r.request.url)
        if v.scheme in ('file','data','blob'):
            return r.continue_()
        if hosted and v.hostname==HOST:
            prefix=urlsplit(base).path
            path=unquote(v.path)
            name=path.removeprefix(prefix).strip('/') or 'index.html'
            if path.startswith(prefix) and name in MAIN:
                visited.append(name)
                return r.fulfill(path=ROOT/name)
        external.append(v.geturl());return r.abort()
    ctx.route("**/*",route)
    pg=ctx.new_page()
    pg.on("pageerror",lambda e:errors.append(str(e)))
    pg.on("requestfailed",lambda r:failed.append(r.url))
    pg.set_default_timeout(4500)
    try:
        pg.goto(base,timeout=20000);expect(pg.locator('#readerHome')).to_be_visible()
        assert pg.locator("meta[name=author]").get_attribute("content")=="Coffee401"
        same=pg.evaluate("f=>JSON.stringify(window.UMBRELLA_FEED)===JSON.stringify(f)",MODEL)
        assert same,'Rendered feed differs from archive data/feed.js'
        assert pg.locator("#sample").is_hidden(), "placeholder sample mode"
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        if REVIEW:
            assert '新安非他明' not in pg.locator('#feed').inner_text()
        if PAPER:
            pg.fill('#search',QUERY)
            article=pg.locator('.paper[data-i="'+str(ROWS.index(PAPER))+'"]')
            expect(article).to_be_visible()
            button=article.locator('.titleOpen');assert button.inner_text().strip()==TITLE
            assert article.locator("xpath=ancestor::section[1]").locator(".dayHead time").get_attribute("datetime")==PAPER["date"]
            button.press('Enter')
            expect(article.locator('.readingLead')).to_be_visible()
            assert button.get_attribute('aria-expanded')=='true'
            body=article.locator('.readingLead')
            if PAPER.get('abstract'):
                assert body.get_attribute('data-reading')=='abstract','allowed author abstract should expand inline'
                displayed=' '.join(body.locator('.abText').inner_text().split())
                assert len(displayed)>30
                checked=AB_REVIEW.get(PAPER['id'])
                if checked:
                    assert checked['abstract']==PAPER['abstract']
                    assert '中文摘要（校译）' in body.locator('.cap').inner_text()
                    assert displayed==' '.join(checked['zh'].split())
                    body.locator('[data-action="bilingual"]').click()
                    assert '英文原摘要' in body.locator('.cap').inner_text()
                    assert ' '.join(body.locator('.abText').inner_text().split())==' '.join(PAPER['abstract'].split())
                    body.locator('[data-action="bilingual"]').click()
                else:
                    if PAPER['id'] in HELD:
                        assert '英文原摘要' in body.locator('.cap').inner_text()
                        assert '为避免术语误译' in body.inner_text()
                        assert body.locator('[data-action="bilingual"]').count()==0
                    assert re.sub(r'\W','',displayed,flags=re.UNICODE)[:42] in ''.join(re.sub(r'\W','',PAPER.get(key,'') or '',flags=re.UNICODE) for key in ('abstract','abstractZh')), 'author abstract provenance' 
            else:
                assert body.get_attribute('data-reading') in ('guide','missing','lookup'),'non-author content label'
        else:
            assert pg.locator('.paper').count()==0
            expect(pg.locator('#feed .empty')).to_be_visible()
        pg.locator('#timeInfo').press('Enter')
        span=pg.locator('#modal .timeSpan').inner_text()
        if DATE_INFO:
            assert DATE_INFO[0] in span and DATE_INFO[1] in span and '不表示期间查全' in span,span
        else:
            assert '暂无' in span and '不代表没有' in span
        pg.locator('#modal a[href="#about-time"]').click()
        about=pg.locator('#about')
        expect(about).to_be_visible()
        assert 'Coffee401' in about.inner_text() and span==pg.locator('#aboutTimeCount').inner_text()
        image=about.locator('img').first
        pg.wait_for_function("document.querySelector('#about img').naturalWidth > 0")
        assert image.evaluate('e=>[e.naturalWidth,e.naturalHeight]')==[1536,1024]
        src=image.get_attribute("src")
        assert src=="./assets/about-timeline.webp" if hosted else src.startswith("data:image/webp;base64,")
        assert not (about.locator('a[href^="mailto:"],a[href^="tel:"]').count())
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        about.locator('.backToReading').click()
        expect(pg.locator('#readerHome')).to_be_visible()
        if PAPER:
            assert pg.input_value('#search')==QUERY
            expect(article.locator('.readingLead')).to_be_visible()
            assert button.get_attribute('aria-expanded')=='true'
        cold=ctx.new_page()
        cold.on('pageerror',lambda e:errors.append(str(e)))
        cold.goto(base+'#about-time',timeout=20000);cold.wait_for_function("document.activeElement?.id === 'aboutTimeTitle'")
        assert not errors and not external and not failed,(errors,external,failed)
        icons=pg.evaluate("""async () => Promise.all([...document.querySelectorAll('link[rel~=icon],link[rel=apple-touch-icon]')].map(async link=>{
          const img=new Image();
          img.src=link.href;
          await img.decode();
          return [img.naturalWidth, img.naturalHeight, link.href.startsWith('data:')];
        }))""")
        assert icons==[[32,32,not hosted],[32,32,not hosted],[180,180,not hosted]],icons
        if hosted:assert set(visited)==set(MAIN),(base,visited)
        else:assert not visited
        print('PASS',base,width,tz,'shell/assets/search/dates/inline/About/history',flush=True)
    finally:ctx.close()

if __name__=="__main__":
    if not STANDALONE.is_file():raise SystemExit("先运行 python scripts/build.py --single 生成单文件快照。")
    print('feed SHA-256',FP(FEED.read_bytes()),'standalone SHA-256',FP(STANDALONE.read_bytes()))
    print('records',len(ROWS),'author abstracts',sum(bool(p.get('abstract')) for p in ROWS),'tested inline evidence',bool(PAPER and PAPER.get('abstract')), 'date range',DATE_INFO, 'test identifier',QUERY)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--disable-dev-shm-usage','--disable-gpu'])
        check(b,f'https://{HOST}/',1360,'Asia/Shanghai')
        check(b,f'https://{HOST}/umbrella/',390,'America/Los_Angeles')
        check(b,STANDALONE.as_uri(),320,'Pacific/Kiritimati')
        b.close()
