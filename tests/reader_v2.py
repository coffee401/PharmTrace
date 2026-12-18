"""Offline functional tests for the v2 reading loop, running at desktop and phone widths."""
import os
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright, expect
import month_review as ui


def exercise(browser, w):
    ui.feed.update(mode="daily", generatedAt="2026-12-18T00:00:00Z", titleAudit={})
    rows = [dict(ui.mk("2026-12-16", i), journal="Test Journal", journalIssns=["1234-5678"],
                 id=f"doi:10.99999/qa.{i}", firstSeenAt="2026-12-16T01:00:00Z") for i in range(4)]
    rows[0].update(title="Microneedles for insulin delivery", type="综述", firstSeen="2026-12-18",
                   firstSeenAt="2026-12-17T17:00:00Z",jif=dict(year=2025,value=12.2,url="https://example.org/"))
    rows[1].update(title="Oral delivery of peptides")
    rows[2].update(journal="Other Journal", journalIssns=["1234-5661"])
    p, ctx, errors = ui.init(browser, rows, w=w)
    p.set_default_timeout(6000)
    p.evaluate("localStorage.setItem('umbrella-v1:/qa/',JSON.stringify({lastSnapshot:Date.parse('2026-12-17T13:00:00Z')}))")
    p.reload()
    p.click('[data-shelf=since]')
    assert ui.seq(p) == [0]
    p.click('[data-shelf=all]')
    p.click('#editFollows')
    p.fill('#followQueries','insulin delivery\npeptides')
    p.click('#followEditor button[type=submit]')
    p.click('[data-shelf=mine]')
    assert ui.seq(p) == [0,1]
    p.reload()
    assert ui.seq(p) == [0,1]
    p.click('#filters')
    p.select_option('[name=kind]', '综述')
    p.fill('[name=minJif]', '10')
    p.click('#criteria button[type=submit]')
    assert ui.seq(p)==[0]
    p.click('.paper .titleOpen')
    expect(p.locator('.read')).to_have_attribute('aria-pressed','true')
    p.click('.paper [data-action=note]')
    p.fill('#noteFolder','My folder')
    p.fill('#noteText','<b>Notes</b> my-paper-2026')
    p.click('#editNote button[type=submit]')
    p.click('nav [data-view=saved]')
    p.select_option('#libraryFolder','My folder')
    p.fill('#search','my-paper-2026')
    p.press('#search','Enter')
    expect(p.locator('#globalSubmit')).to_be_hidden()
    expect(p.locator('#queryOptions')).to_be_hidden()
    assert ui.seq(p)==[0]
    assert '<b>Notes</b>' in p.inner_text('.notePreview') and not p.locator('.notePreview b').count()
    with p.expect_download() as download:
        p.click('[data-action=bibtex]')
    assert '10.99999/qa.0' in download.value.path().read_text(encoding='utf-8')
    p.reload()
    p.click('[data-action=resume]')
    expect(p.locator('.paper[data-i="0"]')).to_be_focused()
    p.click('[data-shelf=unread]')
    assert ui.seq(p)==[1]
    p.click('[data-shelf=all]')
    p.locator('.metadata .journal').first.click()
    assert ui.seq(p)==[0,1,3]
    expect(p.locator('#globalSubmit')).to_have_text("联网查本刊")
    calls = []
    def route(r):
        u=urlsplit(r.request.url)
        q=parse_qs(u.query)
        calls.append(q)
        body = {'message':{'total-results':0,'items':[]}} if 'crossref' in u.hostname else {'esearchresult':{'idlist':[],'count':'0'}}
        r.fulfill(json=body,headers={'Access-Control-Allow-Origin':'*'})
    ctx.route("https://api.crossref.org/**", route)
    ctx.route("https://eutils.ncbi.nlm.nih.gov/**",route)
    p.fill('#search','insulin')
    assert not calls
    p.click('#globalSubmit')
    expect(p.locator('#globalSubmit')).to_have_attribute('aria-busy','false')
    assert len(calls)==2 and any('issn:1234-5678' in q.get('filter',[''])[0] for q in calls),calls
    assert any('"1234-5678"[jour]' in q.get('term',[''])[0] for q in calls),calls
    assert ui.seq(p)==[0]
    p.click('[data-action=netExit]')
    p.click('#yearly')
    p.click('[data-action=findYear]')
    p.fill('#reviewYear','2023')
    p.fill('#reviewQuery','pharmaceutics')
    p.click('#findYear button.primary')
    expect(p.locator('#globalSubmit')).to_have_attribute('aria-busy','false')
    assert len(calls)==4 and any('from-pub-date:2023-01-01' in q.get('filter',[''])[0] for q in calls),calls
    assert any('2023/01/01:2023/12/31' in q.get('term',[''])[0] for q in calls),calls
    expect(p.locator('#yearly')).to_have_attribute('aria-pressed','true')
    p.click('[data-action=netExit]')
    p.click('#settings')
    p.click('#modal [data-action=release]')
    expect(p.locator('#modalTitle')).to_contain_text('v2.1.1')
    ui.hscroll(p)
    assert not errors,errors
    ctx.close()
    print('PASS v2 reading workflow', w)


if __name__ == '__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        for width in (1280,390,320):
            exercise(b,width)
        b.close()
