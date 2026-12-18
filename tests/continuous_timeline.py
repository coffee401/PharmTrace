"""Offline checks for automatic timeline continuation in desktop/mobile Chromium.

Run with python tests/continuous_timeline.py after installing Playwright.
All data is synthetic. month_review.init intercepts the page's requests.
"""
import os
import re

from playwright.sync_api import expect, sync_playwright

import month_review as ui


# Date groups span several batch boundaries, including a month transition.
DAYS = (("2025-04-03", 47), ("2025-04-02", 57), ("2025-03-30", 59), ("2025-03-24", 68))
DATES = [day for day, amount in DAYS for _ in range(amount)]
PAPERS = [ui.mk(day, i, kw="narrowmatch" if i % 11 == 0 else "ordinary")
          for i, day in enumerate(DATES)]
ALL = list(range(len(PAPERS)))
APRIL = [i for i in ALL if DATES[i].startswith("2025-04")]
MARCH = [i for i in ALL if DATES[i].startswith("2025-03")]
NARROW = [i for i in ALL if i % 11 == 0]


def settled(page):
    page.evaluate("""() => new Promise(done =>
        requestAnimationFrame(() => requestAnimationFrame(() => done(true))))""")


def check_list(page, expected, *, complete=False):
    actual = ui.seq(page)
    assert actual and actual == expected[:len(actual)], ("Missing, duplicated or reordered papers", actual)
    headers = list(dict.fromkeys(DATES[i] for i in actual))
    assert ui.dates(page) == headers, ("A repeated date heading", ui.dates(page), headers)
    assert (actual == expected) == complete, (len(actual), len(expected))
    assert page.is_hidden("#more"), "Automatic mode still requires a manual button"
    if complete:
        expect(page.locator("#end")).to_be_visible()
    else:
        expect(page.locator("#end")).to_be_hidden()
        expect(page.locator("#readProgress")).to_be_visible()
    progress = page.locator("#readProgress:visible, #end:visible").evaluate_all(
        """nodes => nodes.map(el => [el.innerText, el.getAttribute('aria-label'),
            el.getAttribute('aria-valuetext')].join(' ')).join(' ')""")
    if expected == ALL:
        assert str(len(expected)) not in re.findall(r"\d+", progress)
    else:
        assert str(len(expected)) in re.findall(r"\d+", progress), (len(expected), progress)
    assert "再看" not in progress
    ui.hscroll(page)


def reach_next(page, expected):
    """Scroll like a reader. Recording the anchor in the same task avoids racing the observer."""
    before = ui.seq(page)
    position = page.evaluate("""() => {
        const tail = [...document.querySelectorAll('#feed .paper')].at(-1);
        window.scrollTo({top:document.documentElement.scrollHeight, behavior:'instant'});
        return [window.scrollY, tail.getBoundingClientRect().top];
    }""")
    page.wait_for_function("n => document.querySelectorAll('#feed .paper').length > n",
                           arg=len(before), timeout=5000)
    settled(page)
    top = page.locator(f'article[data-i="{before[-1]}"]').bounding_box()["y"]
    assert abs(top - position[1]) < 3, ("Paper moved during automatic loading", position, top)
    assert abs(page.evaluate("window.scrollY") - position[0]) < 3, "Unexpected scroll jump"
    check_list(page, expected, complete=ui.count(page) == len(expected))


def check_reading(browser, width):
    page, context, errors = ui.init(browser, PAPERS, w=width)
    try:
        initial = ui.count(page)
        check_list(page, ALL)
        first = page.locator('article[data-i="0"]')
        first.locator(".titleOpen").click()
        expect(first.locator(".detail")).to_be_visible()
        settled(page)
        while ui.count(page) < len(ALL):
            reach_next(page, ALL)
            expect(first.locator(".detail")).to_be_visible()
            expect(first.locator(".titleOpen")).to_be_focused()
        # Moving at the end must not duplicate the final batch.
        page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
        settled(page)
        check_list(page, ALL, complete=True)

        # A new filter must not inherit the old window size or stale observer callbacks.
        page.fill("#search", "narrowmatch")
        settled(page)
        check_list(page, NARROW, complete=True)
        page.fill("#search", "nomatchesforcontinuation")
        expect(page.locator(".empty")).to_be_visible()
        for selector in ("#more", "#readProgress", "#end"):
            expect(page.locator(selector)).to_be_hidden()
        page.fill("#search", "")
        settled(page)
        assert ui.count(page) == initial, (ui.count(page), initial)
        check_list(page, ALL)

        page.click("#monthly")
        ui.month(page, 2025, 4)
        check_list(page, APRIL)
        while ui.count(page) < len(APRIL):
            reach_next(page, APRIL)
        ui.key(page, ui.older)
        settled(page)
        ui.month(page, 2025, 3)
        assert ui.count(page) == initial, (ui.count(page), initial)
        check_list(page, MARCH)
        reach_next(page, MARCH)
        assert not errors, errors
        print("PASS continuous scrolling, date groups, progress, filter and month reset", width)
    finally:
        context.close()


def check_preferences(browser):
    page, context, errors = ui.init(browser, PAPERS, w=320)
    try:
        # Keyboard users can reach the footer without it moving out of view.
        page.locator('a[href="#readingFooter"]').focus()
        page.keyboard.press("Enter")
        expect(page.locator("#readingFooter")).to_be_focused()
        settled(page)
        initial = ui.count(page)
        expect(page.locator("#readingFooter")).to_be_in_viewport()
        page.click("#autoContinue")
        expect(page.locator("#more")).to_be_visible()
        page.reload()
        expect(page.locator("#autoContinue")).to_have_attribute("aria-checked", "false")
        page.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)")
        settled(page)
        assert ui.count(page) == initial
        page.click("#autoContinue")
        expect(page.locator("#autoContinue")).to_have_attribute("aria-checked", "true")
        assert ui.count(page) > initial and ui.active_idx(page) == initial
        page.reload()
        expect(page.locator("#autoContinue")).to_have_attribute("aria-checked", "true")
        assert not errors, errors
        print("PASS access to footer, preference persistence, switching modes")
    finally:
        context.close()


def check_network_boundary(browser):
    page, context, errors = ui.init(browser, PAPERS, w=390)
    try:
        # Both sources have another page. Scrolling may reveal local data only.
        page.evaluate("""() => {
            window.sourceCalls=0;
            window.searchUmbrellaPubMed=window.searchUmbrellaCrossref=async ({cursor}) => {
                window.sourceCalls++;
                return {items:[], total:2, next:cursor ? null : 'second-page'};
            };
        }""")
        page.fill("#search", "ordinary")
        page.click("#globalSubmit")
        page.wait_for_function("window.sourceCalls===2")
        expect(page.locator("#netNext")).to_be_enabled()
        expected = [i for i in ALL if i not in NARROW]
        while (before := ui.count(page)) < len(expected):
            y = page.evaluate("() => {window.scrollTo(0,document.documentElement.scrollHeight);return scrollY}")
            page.wait_for_function("n=>document.querySelectorAll('.paper').length>n", arg=before)
            settled(page)
            assert abs(page.evaluate("scrollY") - y) < 3, "Network button moved the scroll position"
        settled(page)
        assert ui.seq(page) == expected and page.evaluate("window.sourceCalls") == 2
        expect(page.locator("#end")).to_be_hidden()
        page.click("#netNext")
        page.wait_for_function("window.sourceCalls===4")
        expect(page.locator("#end")).to_be_visible()
        expect(page.locator("#netNext")).to_be_hidden()
        assert not errors, errors
        print("PASS loading local results never starts another online request")
    finally:
        context.close()


def check_fallback(browser):
    page, context, errors = ui.init(browser, PAPERS, w=390)
    try:
        context.add_init_script("delete window.IntersectionObserver;")
        page.reload()
        expect(page.locator("#more")).to_be_visible()
        before = ui.count(page)
        page.click("#more")
        assert ui.count(page) > before
        assert ui.seq(page) == ALL[:ui.count(page)]
        assert ui.active_idx(page) == ALL[before], "Keyboard focus must reach the first new paper"
        assert not errors, errors
        print("PASS manual fallback without IntersectionObserver")
    finally:
        context.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        try:
            for width in (1360, 390):
                check_reading(browser, width)
            check_preferences(browser)
            check_network_boundary(browser)
            check_fallback(browser)
        finally:
            browser.close()
