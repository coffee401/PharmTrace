"""Offline numbered-pagination regressions (the former continuous timeline)."""
import os
from playwright.sync_api import expect, sync_playwright
import month_review as ui

from datetime import date,timedelta
COUNTS=(61,4,2,7,80,3,9,10,8,2,15,4,7,5,14)
DAYS=tuple(((date(2025,4,15)-timedelta(days=2*i)).isoformat(),n) for i,n in enumerate(COUNTS))
DATES=[day for day,n in DAYS for _ in range(n)]
PAPERS=[ui.mk(day,i,kw="narrowmatch" if i%11==0 else "ordinary") for i,day in enumerate(DATES)]
ALL=list(range(len(PAPERS)))

def date_pages(indices,dates=DATES):
    keys=list(dict.fromkeys(dates[i] for i in indices))
    return [[i for i in indices if dates[i] in keys[j:j+7]] for j in range(0,len(keys),7)]

PAGES=date_pages(ALL)

def test(b,width):
    p,ctx,errors=ui.init(b,PAPERS,w=width)
    nav=p.locator('#pagination')
    try:
        assert ui.seq(p)==PAGES[0]
        p.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)")
        p.wait_for_timeout(350)
        assert ui.seq(p)==PAGES[0], "Scroll must not append results"
        assert nav.locator('[aria-current=page]').inner_text()=='1'
        assert nav.get_by_role('button',name='上一页').is_disabled()
        seen=[]
        for n,expected in enumerate(PAGES,1):
            actual=ui.seq(p)
            assert actual==expected,(n,actual)
            assert ui.dates(p)==list(dict.fromkeys(DATES[i] for i in actual))
            assert nav.locator('[aria-current=page]').inner_text()==str(n)
            ui.hscroll(p)
            seen+=actual
            if n<len(PAGES):nav.get_by_role('button',name='下一页').click()
        assert seen==ALL and nav.get_by_role('button',name='下一页').is_disabled()
        nav.get_by_role('button',name='第 1 页',exact=True).click()
        assert ui.seq(p)==PAGES[0]
        p.locator('article').last.focus()
        p.keyboard.press('j')
        assert ui.seq(p)==PAGES[1] and ui.active_idx(p)==PAGES[1][0]
        p.keyboard.press('k')
        assert ui.seq(p)==PAGES[0] and ui.active_idx(p)==PAGES[0][-1]
        nav.get_by_role('button',name='第 2 页',exact=True).click()
        p.fill('#search','narrowmatch')
        assert ui.seq(p)==date_pages([i for i in ALL if i%11==0])[0]
        p.fill('#search','nomatchesforpagination')
        assert p.is_hidden('#readTail') and p.locator('.empty').count()
        p.fill('#search','')
        assert ui.seq(p)==PAGES[0]
        assert not errors, errors
        print('PASS date pagination, no automatic append, complete day groups, mobile, keyboard and filtering',width,flush=True)
    finally:ctx.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--disable-dev-shm-usage','--disable-gpu','--no-sandbox'])
        try:
            for w in (1350,390,320):test(b,w)
        finally:b.close()
