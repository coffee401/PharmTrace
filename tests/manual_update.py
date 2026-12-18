"""Offline behavior for both date axes, collection guidance and a manual check."""
import json
import os
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build import FILES
from update import read_feed, DATA

def exercise(browser):
    base = "https://reader.test/PharmTrace/"
    context = browser.new_context(viewport={"width": 320, "height": 840}, reduced_motion="reduce")
    page = context.new_page()
    page.set_default_timeout(6000)
    requests, errors = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    src = read_feed(DATA)
    day = datetime.now(timezone(timedelta(hours=8))).date()
    journal = next(j for j in src["catalog"]["journals"] if j["core"])
    pmid, doi = "98765432", "10.99999/umbrella-test-doi"
    title = "Controlled release and drug delivery <i>in vitro</i>"
    pm = dict(uid=pmid, title=title, fulljournalname=journal["name"], issn=journal["issn"],
              epubdate=str(day), articleids=[dict(idtype="doi",value=doi)])
    cr = {"type":"journal-article","title":[title],"DOI":doi.upper(),"container-title":[journal["name"]],
          "ISSN":[journal["issn"]],"published-online":{"date-parts":[[day.year,day.month,day.day]]}}
    behavior = "ok"

    def serve(route):
        u = urlsplit(route.request.url)
        if u.hostname == "reader.test":
            name = u.path.removeprefix("/PharmTrace/") or "index.html"
            if name == "data/feed.js":
                return route.fulfill(body="window.UMBRELLA_FEED = "+json.dumps(src)+";",content_type="application/javascript")
            if name in FILES:
                return route.fulfill(path=ROOT / "site" / name)
            return route.abort()
        requests.append(route.request.url)
        if behavior == "failed" or (behavior == "limited" and u.hostname == "api.crossref.org"):
            return route.abort()
        if u.hostname == "api.crossref.org":
            payload = {"message":{"items":[cr],"total-results":1}}
        elif u.hostname == "eutils.ncbi.nlm.nih.gov":
            payload = ({"esearchresult":{"idlist":[pmid],"count":"1"}} if "esearch" in u.path
                       else {"result":{"uids":[pmid],pmid:pm}})
        else:
            return route.abort()
        return route.fulfill(json=payload,headers={"Access-Control-Allow-Origin":"*"})

    def check():
        page.click("#manualUpdate")
        expect(page.locator('#manualStatus [data-action="quickInfo"]')).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        return page.inner_text("#manualStatus")

    context.route("**/*",serve)
    page.goto(base)
    expect(page.locator(".dayHead time").first).to_be_visible()
    expect(page.locator(".metadata .inDate")).to_have_count(0)
    assert '已收录' not in page.inner_text('#notice')
    page.click("#filters")
    page.click("#modal [data-action=close]")
    page.click("[data-basis=firstSeen]")
    expect(page.locator("[data-basis=firstSeen]")).to_have_attribute("aria-pressed","true")
    expect(page.locator(".metadata .inDate").first).to_be_visible()
    expect(page.locator(".metadata .pubDate").first).to_be_visible()
    page.click("[data-basis=date]")
    page.click("#dateJump")
    page.fill("#jumpDay","2024-02-29")
    page.click("[data-action=jumpToDay]")
    expect(page.locator('[data-action=lookupDay]')).to_be_visible()
    assert '2024-02-29' in page.inner_text('#applied')
    page.click('[data-clear=date]')
    page.fill("#search","personal-test-never-send")
    page.click("#notice [data-action=sources]")
    expect(page.locator("#supplementQuery")).to_have_value("personal-test-never-send")
    assert page.locator(".dbLinks a").count()==2
    page.keyboard.press("Escape")
    assert not requests
    assert "新增 1 篇" in check()
    assert not any("personal-test" in url for url in requests)
    page.click("[data-action=quickView]")
    expect(page.locator(".paper")).to_have_count(1)
    assert "本机查到" in page.inner_text(".paper")
    page.click(".bookmark")
    page.click(".titleOpen")
    expect(page.locator(".readingLead")).to_be_visible()
    page.reload()
    behavior = "limited"
    status = check()
    assert "未发现新增" in status and "部分" in status, status
    page.click("[data-action=quickView]")
    expect(page.locator(".paper")).to_have_count(1)
    expect(page.locator(".bookmark")).to_have_attribute("aria-pressed","true")
    # Once the daily index contains this paper, a manual duplicate disappears.
    src["papers"].append(dict(src["papers"][0],doi=doi,id="doi:"+doi,pmid=pmid,title=title))
    page.reload()
    expect(page.locator("[data-action=quickView]")).to_have_count(0)
    behavior = "failed"
    assert "暂时无法" in check()
    page.fill("#search",doi)
    expect(page.locator(".paper")).to_have_count(1)
    expect(page.locator(".bookmark")).to_have_attribute("aria-pressed","true")
    assert not errors, errors
    context.close()
    print("PASS dates, manual update, deduplication, local library, archive reconciliation, partial and full outages")

if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        try:
            exercise(browser)
        finally:
            browser.close()
