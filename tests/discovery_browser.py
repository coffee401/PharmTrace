"""Offline test of the personal follow editor, independent of network and user state."""
from pathlib import Path
import os

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def exercise(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 735}, reduced_motion="reduce")
    page.set_default_timeout(2500)
    requests = []
    page.on("request", lambda r: requests.append(r.url))
    page.route("**/*", lambda r: r.abort())
    page.set_content('<dialog id="modal"><div class="panel"><div class="dialogHead">'
                     '<h2></h2></div><div id="modalBody"></div></div></dialog>')
    for file in ["styles.css", "discovery.css"]:
        page.add_style_tag(path=ROOT / file)
    page.add_script_tag(path=ROOT / "discovery.js")
    page.evaluate("""() => {
      window.openEditor = query => window.UmbrellaDiscovery.edit({
        openPanel: (title,html) => {
          document.querySelector("h2").textContent=title;
          document.querySelector("#modalBody").innerHTML=html;
          modal.showModal();
          modal.scrollTop=0;
        },
        closePanel: () => modal.close(),
        rules: window.saved,
        query, save: r => window.saved=r
      });
      openEditor('</textarea><img src="https://example.invalid/private">');
    }""")
    assert not page.locator("img").count()
    assert page.locator("textarea").input_value().startswith("</textarea>")
    assert page.locator("dialog").evaluate("el=>el.scrollWidth<=el.clientWidth")
    page.fill("textarea", "oral peptide delivery\nORAL peptide delivery\nmRNA")
    page.check('input[value="微针"]')
    page.check('input[value="静脉"]')
    page.click("button[type=submit]")
    assert page.evaluate("window.saved") == {"topics": ["微针", "静脉"], "keywords": ["oral peptide delivery", "mRNA"]}
    page.evaluate("openEditor()")
    assert page.locator('input[value="微针"]').is_checked()
    page.fill("textarea", "行" * 321)
    page.click("button[type=submit]")
    assert page.locator("textarea").evaluate("x=>!x.validity.valid")
    page.click("#clearFollows")
    page.click("button[type=submit]")
    assert page.evaluate("window.saved") == {"topics": [], "keywords": []}
    assert not requests
    page.close()
    print("PASS", width)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
        for w in (1280, 390, 320):
            exercise(browser, w)
        browser.close()
