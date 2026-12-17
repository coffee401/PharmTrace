"""No real sharing, navigation to publishers, or OS clipboard. Run: python tests/share_guards.py"""
import os
from playwright.sync_api import sync_playwright
from month_review import mk, init, foc

def check(browser, width):
    article = dict(mk('2000-05-01', 1, seen='2026-12-16'), abstract='PRIVATE_ABSTRACT', note='PRIVATE_NOTE')
    page, ctx, errors = init(browser, [article], w=width)
    try:
        page.evaluate("""() => {
          window.calls=[]; window.messages=[];
          Object.defineProperty(navigator, 'share', {configurable:true, value:async data=>{
            calls.push(data);throw new DOMException('cancel','AbortError');
          }});
          Object.defineProperty(navigator, 'canShare', {value:()=>true});
          Object.defineProperty(navigator, 'clipboard', {value:{writeText:async s=>{
            if(window.denied)throw Error();messages.push(s);
          }}});
        }""")
        btn=page.locator('button[data-action=share]').first
        btn.press('Enter')
        assert page.locator('#modal[open] .sharePreview').count()==1
        assert page.evaluate('!calls.length&&!messages.length')
        url='https://doi.org/'+article['doi']
        assert page.locator('.shareLink').get_attribute('href')==url
        assert page.eval_on_selector('#modal','el=>el.scrollWidth<=el.clientWidth+1')
        page.click('#shareURL')
        page.click('#shareCitation')
        page.click('#shareNative')
        copies,calls=page.evaluate('[messages,calls]')
        assert copies[0]==calls[0]['url']==url
        assert copies[1].endswith(url) and article['title'] in copies[1] and article['date'] in copies[1]
        assert all(x not in str([copies,calls]) for x in ('PRIVATE_',article['firstSeen'],'umbrella.test'))
        assert '取消' in page.locator('#shareStatus').inner_text()
        page.evaluate('window.denied=true')
        page.click('#shareURL')
        assert page.locator('#shareManual').evaluate('el=>el.value.slice(el.selectionStart,el.selectionEnd)')==url
        page.keyboard.press('Escape')
        page.locator('#modal').wait_for(state='hidden')
        assert foc(page)=='share'
        assert not errors,errors
        # The renderer uses a non-mutating view of the fetched index; give each
        # source fixture to the reader before load rather than mutating its evidence.
        for alternate,href,label in (
            (dict(article,doi='10.99999/../private',url='javascript:alert(1)',date='1900-02-29'),None,None),
            (dict(article,doi='10.99999/../private',url='javascript:alert(1)',pmid='12345',
                  dateType='刊期',date='1900'),'https://pubmed.ncbi.nlm.nih.gov/12345/','刊期 1900'),
        ):
            pg,cx,err=init(browser,[alternate],w=width)
            try:
                pg.evaluate("""() => {
                  Object.defineProperty(navigator,'share',{value:undefined});
                  Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error()}}});
                }""")
                pg.click('button[data-action=share]')
                if href:
                    assert pg.locator('.shareLink').get_attribute('href')==href
                    assert pg.locator('.shareHeader span').inner_text()==label
                else:
                    assert not pg.locator('.shareLink,#shareURL,#shareImage,#shareNative').count()
                    pg.click('#shareCitation')
                    assert all(x not in pg.locator('#shareManual').input_value() for x in ('javascript:','1900-02-29','PRIVATE_'))
                assert not err,err
            finally:
                cx.close()
    finally:
        ctx.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--disable-gpu'])
        for width in (1366,390,320):
            check(browser,width)
            print('Sharing passed:',width)
        browser.close()

