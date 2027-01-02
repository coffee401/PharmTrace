"""Offline, browser-level journal tests. Run python tests/journals_browser.py."""
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check_directory(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=830), timezone_id="America/Los_Angeles")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_content('<main class="frame"><section hidden id="journalDirectory"></section></main>')
    page.add_style_tag(path=ROOT / 'styles.css')
    page.add_style_tag(path=ROOT / 'journals.css')
    page.add_script_tag(path=ROOT / 'journals.js')
    page.evaluate("""()=>{
       Date.now=()=>Date.parse('2026-12-31T16:30:00Z');
       const catalog=[
         {name:'Journal of Controlled Release',issn:'0168-3659',aliases:['1873-4995'],abbr:'J Control Release',core:true},
         {name:'Empty Journal',issn:'0000-000X'}
       ];
       const rows=[
         {journal:'Journal of Controlled Release',date:'2027-01-01',issns:['01683659']},
         {journal:'J Control Release',date:'2026-12-26',journalIssns:['1873-4995']},
         {journal:'J Control Release',date:'2026-12-25'},
         {journal:'<img src=x>',date:'"><img src=x>'},
         {journal:'Biomaterials',date:'2026-12-27'}
       ];
       window.book=UmbrellaJournals.create({
         root:document.querySelector('#journalDirectory'),catalog,papers:()=>rows,
         onChange:keys=>window.followed=keys,onOpen:(...args)=>window.selected=args
       });
       book.show();
    }""")
    rows = page.locator(".jrRow")
    expect(rows).to_have_count(4)
    expect(rows.locator("img")).to_have_count(0)
    search = page.locator("#journalSearch")
    for term in ["J Control Release", "jcr", "18734995", "ISSN 1873-4995", "0168-3659", "journal of controlled release"]:
        search.fill(term)
        expect(rows).to_have_count(1)
    search.fill("18734995")
    expect(rows.locator(".jrDetails")).to_contain_text("ISSN 1873-4995")
    expect(rows.locator(".jrRecent")).to_contain_text("2")
    expect(rows.locator(".jrLast time")).to_have_text("2027-01-01")
    search.press("Enter")
    assert page.evaluate("selected[0]") == ["Journal of Controlled Release", "J Control Release"]
    page.click("[data-jr-follow]")
    assert page.evaluate("book.follows({journal:'Other spelling',issns:['1873-4995']})")
    page.evaluate("book.setFollowed(followed)")
    assert page.evaluate("book.follows({journal:'J Control Release'})")
    page.click("#journalTimeline")
    assert page.evaluate("selected[2].allFollowed")
    search.fill("")
    page.click('[data-jr-tab="following"]')
    expect(rows).to_have_count(1)
    page.click("[data-jr-follow]")
    expect(rows).to_have_count(0)
    assert page.evaluate("followed.length") == 0
    page.click('.jrTabs [data-jr-tab="watch"]')
    expect(rows).to_have_count(2)
    page.click('.jrTabs [data-jr-tab="all"]')
    page.select_option("#journalSort", "recent")
    assert rows.first.locator(".jrLast time").text_content() == "2027-01-01"
    assert rows.nth(1).locator(".jrLast time").text_content() == "2026-12-27"
    search.fill("0000000x")
    search.press("Enter")
    assert page.evaluate("selected[2].empty")
    assert page.evaluate("selected[2].issn") == "0000-000X"
    search.fill("other unknown title")
    page.click("[data-jr-web]")
    assert page.evaluate("selected[1]") == "other unknown title"
    search.fill("")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors, errors
    page.close()
    print("PASS journal identity, aliases, counts, follows and search at", width)


def assert_timeline(page):
    expect(page.locator("#feed .paper").first).to_be_visible()
    assert page.evaluate("""()=>[...document.querySelectorAll('#feed .paper')].every(item=>{
        const p=UMBRELLA_FEED.papers[Number(item.dataset.i)];
        return p.journal==='Journal of Controlled Release'||p.issns?.includes('1873-4995');
    })""")


def check_integration(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=840), reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def route(request):
        url = urlsplit(request.request.url)
        path = ROOT / url.path.removeprefix("/qa/")
        if url.hostname == "umbrella.test" and ROOT in path.resolve().parents and path.is_file():
            return request.fulfill(path=path)
        return request.abort()

    page.route("**/*", route)
    page.set_default_timeout(6000)
    page.goto("https://umbrella.test/qa/index.html",timeout=20000)
    page.click("#journals")
    expect(page.locator("#journalDirectory")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.fill("#journalSearch", "1873-4995")
    expect(page.locator(".jrRow")).to_have_count(1)
    page.click("[data-jr-follow]")
    # A returning user may never open the directory before using their personal feed.
    page.reload()
    page.click('[data-shelf="mine"]')
    assert_timeline(page)
    page.reload()
    expect(page.locator('[data-shelf="mine"]')).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#feed .paper").first).to_be_visible()
    page.click("#journals")
    page.click('.jrTabs [data-jr-tab="following"]')
    expect(page.locator(".jrRow")).to_have_count(1)
    page.click("[data-jr-open]")
    expect(page.locator("#journalDirectory")).to_be_hidden()
    assert_timeline(page)
    page.click("#journals")
    page.click("#journalTimeline")
    expect(page.locator("#journalDirectory")).to_be_hidden()
    expect(page.locator("#feed .paper").first).to_be_visible()
    assert not errors, errors
    page.close()
    print("PASS followed journals survive reload, filtered timeline at", width)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        try:
            for width in (1240, 390, 320):
                check_directory(browser, width)
            for width in (1240, 390):
                check_integration(browser, width)
        finally:
            browser.close()
