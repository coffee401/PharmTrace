"""Date coverage tested in current data, empty state, and direct offline navigation."""
import json,os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from build import FILES,SNAPSHOT
from update import DATA,read_feed
from harvest import ymd


def test(b,base,width,empty=False):
    feed=read_feed(DATA)
    ctx=b.new_context(viewport={'width':width,'height':800},reduced_motion='reduce')
    pg=ctx.new_page()
    errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        u=urlsplit(r.request.url)
        if u.scheme in ('file','data','blob'):return r.continue_()
        key=u.path.removeprefix('/umbrella/').strip('/') or 'index.html'
        if u.hostname!='umbrella.test' or key not in FILES:return r.abort()
        if key=='data/feed.js' and empty:
            data=dict(feed,papers=[])
            return r.fulfill(content_type='application/javascript',body='window.UMBRELLA_FEED='+json.dumps(data)+';')
        return r.fulfill(path=ROOT/'site'/key)
    ctx.route('**/*',route)
    pg.goto(base)
    pg.locator('#timeInfo').press('Enter')
    span=pg.locator('#modal .timeSpan').inner_text()
    assert pg.locator('#modalTitle').inner_text()=='时间说明'
    if empty:
        assert '暂无' in span and '不代表没有' in span
    else:
        days=sorted(row['date'] for row in feed['papers'])
        assert days[0] in span and days[-1] in span and '不表示期间查全' in span
    pg.locator('#modal a[href="#about-time"]').click()
    pg.locator('#about-time').wait_for(state='visible')
    assert pg.locator('#aboutTimeCount').inner_text()==span
    assert '90' in pg.locator('#about-time').inner_text()
    pg.locator('#about .backToReading').click()
    pg.locator('#readerHome').wait_for(state='visible')
    assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    p=ctx.new_page();p.goto(base+'#about-time')
    p.wait_for_function("document.activeElement?.id === 'aboutTimeTitle'")
    assert not errors,errors
    ctx.close()
    print('PASS time disclosure',base,width, '-empty' if empty else '')


if __name__=='__main__':
    assert ymd([1900])=='' and ymd([1900,12])=='' and ymd([1900,2,29])==''
    assert ymd([1900,8,18])=='1900-08-18' and ymd([2000,2,29])=='2000-02-29'
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--disable-dev-shm-usage'])
        test(b,SNAPSHOT.as_uri(),320)
        test(b,'https://umbrella.test/umbrella/',390)
        test(b,'https://umbrella.test/',1360,True)
        b.close()
