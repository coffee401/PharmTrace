"""Offline numbered-pagination regressions (the former continuous timeline)."""
import os
from playwright.sync_api import expect, sync_playwright
import month_review as ui

DAYS=(("2025-04-03",47),("2025-04-02",57),("2025-03-30",59),("2025-03-24",68))
DATES=[day for day,n in DAYS for _ in range(n)]
PAPERS=[ui.mk(day,i,kw="narrowmatch" if i%11==0 else "ordinary") for i,day in enumerate(DATES)]
ALL=list(range(len(PAPERS)))

def test(b,width):
    p,ctx,errors=ui.init(b,PAPERS,w=width)
    try:
        assert ui.seq(p)==ALL[:40]
        p.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)")
        p.wait_for_timeout(350)
        assert ui.seq(p)==ALL[:40], "Scroll must not append results"
        assert p.locator('#pagination [aria-current=page]').inner_text()=='1'
        assert p.get_by_role('button',name='上一页').is_disabled()
        seen=[]
        for page in range(1,7):
            actual=ui.seq(p)
            assert actual==ALL[(page-1)*40:page*40],(page,actual)
            assert ui.dates(p)==list(dict.fromkeys(DATES[i] for i in actual))
            assert p.locator('#pagination [aria-current=page]').inner_text()==str(page)
            ui.hscroll(p)
            seen+=actual
            if page<6:p.get_by_role('button',name='下一页').click()
        assert seen==ALL and p.get_by_role('button',name='下一页').is_disabled()
        p.get_by_role('button', name='第 1 页',exact=True).click()
        assert ui.seq(p)==ALL[:40]
        p.locator('article').last.focus()
        p.keyboard.press('j')
        assert ui.seq(p)==ALL[40:80] and ui.active_idx(p)==40
        p.keyboard.press('k')
        assert ui.seq(p)==ALL[:40] and ui.active_idx(p)==39
        p.get_by_role('button',name='第 2 页',exact=True).click()
        p.fill('#search','narrowmatch')
        assert ui.seq(p)==[i for i in ALL if i%11==0] and p.is_hidden('#pagination')
        p.fill('#search','nomatchesforpagination')
        assert p.is_hidden('#readTail') and p.locator('.empty').count()
        p.fill('#search','')
        assert ui.seq(p)==ALL[:40]
        assert not errors, errors
        print('PASS pagination, no automatic append, same-day boundaries, mobile, keyboard and filtering',width,flush=True)
    finally:
        ctx.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--disable-dev-shm-usage','--disable-gpu','--no-sandbox'])
        try:
            for w in (1350,390,320):test(b,w)
        finally:b.close()
