"""Direct page input and mirrored pagers: checked on real Edge without network or live UI."""
import os
from playwright.sync_api import sync_playwright
import month_review as ui
from continuous_timeline import PAPERS,ALL,PAGES,date_pages

def current(p,n):
    for nav in ('#paginationTop','#pagination'):
        assert p.locator(nav+' [aria-current=page]').count()==1
        assert p.locator(nav+' [aria-current=page]').inner_text()==str(n)
    assert p.locator('#readProgressTop').inner_text()==p.locator('#readProgress').inner_text()

def test(browser,width):
    p,ctx,errors=ui.init(browser,PAPERS,w=width)
    try:
        current(p,1)
        for n in (1,2,3):
            assert p.locator('#paginationTop').get_by_role('button',name=f'第 {n} 页',exact=True).is_visible()
        p.locator('#paginationTop').get_by_role('button',name='第 2 页',exact=True).click()
        current(p,2);assert ui.seq(p)==PAGES[1]
        p.locator('#pagination').get_by_role('button',name='第 3 页',exact=True).click()
        current(p,3);assert ui.seq(p)==PAGES[2]
        for bad in ('','0','-1','4','1.5','1e2','abc','9'*30):
            field=p.locator('#pageInputTop')
            field.fill(bad);field.press('Enter')
            current(p,3);assert ui.seq(p)==PAGES[2]
            assert field.get_attribute('aria-invalid')=='true'
            assert p.locator('#jumpErrorTop').inner_text()=='请输入 1 至 3 的整数'
        p.locator('#pageInputTop').fill(' ０３ ')
        p.locator('#pageInputTop').press('Enter')
        current(p,3);assert ui.seq(p)==PAGES[2]
        assert p.locator('#paginationTop button:last-child').is_disabled()
        p.locator('#pageInputBottom').fill('1')
        p.locator('#jumpBottom button').click()
        current(p,1);assert ui.seq(p)==PAGES[0]
        p.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
        p.wait_for_timeout(250);assert ui.seq(p)==PAGES[0]
        p.fill('#search','narrowmatch')
        assert ui.seq(p)==date_pages([i for i in ALL if i%11==0])[0]
        p.fill('#search','')
        current(p,1)
        ui.hscroll(p);assert not errors,errors
        print('PASS direct numbered buttons and arbitrary page input, invalid values, filter, no automatic load',width,flush=True)
    finally:ctx.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--disable-dev-shm-usage','--disable-gpu'])
        try:
            for w in (1350,390,320):test(b,w)
        finally:b.close()
