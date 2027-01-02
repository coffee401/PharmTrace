"""Chromium checks: same About screen in root, GitHub-style subpath, and file://."""
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"scripts"))
from build import FILES, SNAPSHOT
from update import DATA, read_feed
PAPER=next(p for p in read_feed(DATA)["papers"] if p.get("doi"))


def exercise(browser, base, size):
    ctx=browser.new_context(viewport={"width":size,"height":820},reduced_motion="reduce")
    pg=ctx.new_page()
    pg.set_default_timeout(8000)
    external,errors=[],[]
    pg.on("pageerror",lambda err:errors.append(str(err)))

    def routed(r):
        u=urlsplit(r.request.url)
        if u.scheme in ("file","blob","data"):
            return r.continue_()
        if u.hostname!="umbrella.test":
            external.append(u.hostname)
            return r.abort()
        name=unquote(u.path).removeprefix("/umbrella/").strip("/") or "index.html"
        if name not in FILES:return r.abort()
        return r.fulfill(path=ROOT/"site"/name)
    ctx.route("**/*",routed)
    pg.goto(base,timeout=30000)
    assert pg.locator("meta[name=author]").get_attribute("content")=="Coffee401"
    assert pg.locator(".paper").first.is_visible()
    pg.fill("#search",PAPER["doi"])
    assert pg.locator(".paper").count()==1
    opener=pg.locator('a[href="#about"]').first
    assert opener.is_visible()
    opener.press("Enter")
    active=pg.locator("#about")
    active.wait_for(state="visible")
    assert "Coffee401" in active.inner_text()
    assert not any(term in active.inner_text().lower() for term in ("umbrella","安布雷拉","游戏公司","保护伞"))
    assert pg.title()=="关于 · Coffee401"
    assert pg.locator("#wordmark").is_hidden()
    assert pg.locator(".aboutMastLabel").is_visible()
    assert active.get_by_role("heading",name="网站声明").is_visible()
    assert active.locator('#aboutFeatureTitle').is_visible()
    assert active.locator('.aboutFeatureList>div').count()==4
    assert not active.locator('#aboutTimeDetails').evaluate('el=>el.open')
    assert not active.locator('#aboutNoticeDetails').evaluate('el=>el.open')
    active.locator('#aboutNoticeDetails summary').click()
    assert active.locator('#aboutNoticeDetails').evaluate('el=>el.open')
    assert '非商业性' in active.locator('#aboutNoticeDetails .aboutDetailBody').inner_text()
    active.locator('#aboutNoticeDetails summary').click()
    active.locator('#aboutTimeDetails summary').click()
    assert active.locator('#aboutTimeDetails').evaluate('el=>el.open')
    assert '90' in active.locator('#aboutTimeDetails').inner_text()
    active.locator('#aboutTimeDetails summary').click()
    assert not pg.locator(".paper").first.is_visible()
    assert pg.url.endswith("#about")
    pg.wait_for_function("document.querySelector('#about img').naturalWidth > 0")
    image=active.locator("img").first
    assert image.get_attribute("alt") is not None
    src=image.get_attribute("src")
    assert ((src.startswith("data:image/webp;base64,") if urlsplit(base).scheme=="file" else
             src=="./assets/about-timeline.webp"))
    assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    assert active.locator('a[href^="mailto:"],a[href^="tel:"]').count()==0
    active.get_by_role("link",name="返回",exact=False).first.click()
    pg.locator(".paper").first.wait_for(state="visible")
    assert pg.locator("#wordmark").is_visible()
    assert pg.locator(".aboutMastLabel").is_hidden()
    assert pg.title()=="安布雷拉 · 药剂学文献追踪"
    pg.locator('#readingFooter [data-action=release]').click()
    assert 'v2.2.0' in pg.locator('#modalTitle').inner_text()
    assert '按日期翻页' in pg.locator('#modalBody').inner_text()
    assert not any(term in pg.locator('#modalBody').inner_text().lower() for term in ("umbrella","保护伞","六角","红白","游戏公司","安布雷拉"))
    pg.keyboard.press('Escape')
    assert pg.input_value("#search")==PAPER["doi"]
    assert pg.locator(".paper").count()==1
    pg.go_back()
    active.wait_for(state="visible")
    cold=ctx.new_page()
    cold.on("pageerror",lambda err:errors.append(str(err)))
    cold.goto(base+"#about",timeout=30000)
    cold.locator("#about").wait_for(state="visible")
    assert "Coffee401" in cold.locator("#about").inner_text()
    assert cold.title()=="关于 · Coffee401" and cold.locator("#wordmark").is_hidden()
    cold.wait_for_function("document.activeElement?.id === 'aboutTitle'")
    assert not errors and not external,(errors,external)
    ctx.close()
    print("PASS About",urlsplit(base).scheme,urlsplit(base).path,size)


def main():
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,
                             args=["--disable-dev-shm-usage"])
        try:
            exercise(b,SNAPSHOT.as_uri(),320)
            exercise(b,"https://umbrella.test/",1360)
            exercise(b,"https://umbrella.test/umbrella/",390)
        finally:
            b.close()


if __name__=="__main__":
    main()
