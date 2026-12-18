"""Offline calendar drill-down tests. Run with python tests/periods_v2.py."""
import os
import traceback

from playwright.sync_api import sync_playwright

from month_review import dates, hscroll, init, mk, month, newer, older, seq, txt


# The latest week straddles two calendar years. Two Friday records ensure a
# day/month filter never hides the second article or picks a January namesake.
JOURNAL = "Journal of Controlled Release"
LONG = "International Journal of Pharmaceutical Technology and Biopharmaceutics"
DAYS = ["2025-01-05", "2025-01-03", "2025-01-03", "2025-01-01",
        "2024-12-31", "2024-12-30", "2024-12-20", "2024-02-29"]
PAPERS = [
    dict(mk(day, i, t="闪烁体" if i in (1, 3, 4) else "纳米药物",
            kw="beta" if i == 2 else "alpha"),
         journal=JOURNAL if i in (0, 1, 2, 4, 7) else LONG,
         type="综述" if i in (0, 3, 4, 7) else "研究论文")
    for i, day in enumerate(DAYS)
]


def check(p, mode, expected):
    assert p.locator(".range [aria-pressed=true]").count() == 1
    assert p.get_attribute("#" + mode, "aria-pressed") == "true"
    assert seq(p) == expected, (mode, seq(p), expected)
    hscroll(p)
    if mode != "daily":
        assert p.is_visible("#week")
        assert p.locator("#week").evaluate("el=>el.scrollWidth<=el.clientWidth+1")


def weekly(p):
    p.click("#weekly")
    check(p, "weekly", list(range(6)))
    assert txt(p) == "2024.12.30 – 2025.01.05"
    controls = p.locator("#week [data-review-day]")
    assert controls.evaluate_all("els=>els.map(e=>e.dataset.reviewDay)") == [
        "2024-12-30", "2024-12-31", "2025-01-01", "2025-01-02",
        "2025-01-03", "2025-01-04", "2025-01-05"]
    friday = '#week [data-review-day="2025-01-03"]'
    assert p.is_enabled('#week [data-review-day="2025-01-02"]')
    p.click(friday)
    check(p, "weekly", [1, 2])
    assert dates(p) == ["2025-01-03"]
    p.click(friday)
    check(p, "weekly", list(range(6)))
    p.click(older)
    check(p, "weekly", [6])
    p.click(newer)
    check(p, "weekly", list(range(6)))
    p.click("#daily")
    check(p, "daily", list(range(8)))


def shortcuts(p):
    p.click('article[data-i="0"] .bookmark')
    p.locator('article[data-i="1"]').press("r")
    assert p.locator('article[data-i="1"][data-read]').count()
    p.click("#weekly")
    for choice, expected in [
        ("review", [0, 3, 4]), ("saved", [0]), ("unread", [0, 2, 3, 4, 5]),
        ("all", list(range(6))),
    ]:
        p.click(f'#week [data-review="{choice}"]')
        check(p, "weekly", expected)
        assert txt(p) == "2024.12.30 – 2025.01.05"


def monthly_journal(p):
    p.click("#monthly")
    check(p, "monthly", [0, 1, 2, 3])
    p.click(f'#week [data-review-journal="{JOURNAL}"]')
    check(p, "monthly", [0, 1, 2])
    month(p, 2025, 1)


def monthly_topic(p):
    p.click("#monthly")
    p.click('#week [data-breakdown="topics"]')
    p.click('#week [data-review-topic="闪烁体"]')
    check(p, "monthly", [1, 3])
    month(p, 2025, 1)


def yearly(p):
    p.fill("#search", "alpha")
    p.click("#yearly")
    check(p, "yearly", [0, 1, 3])
    assert txt(p) == "2025 年"
    assert p.is_disabled(newer)
    p.click(older)
    check(p, "yearly", [4, 5, 6, 7])
    assert txt(p) == "2024 年"
    assert p.is_disabled(older)
    p.click(newer)
    assert p.locator('#week [data-review-month]').count() == 12
    p.click('#week [data-review-month="2025-02"]')
    assert p.is_visible("#modal #calendar")
    assert p.is_enabled('#calendar [data-date="2025-02-01"]')
    p.keyboard.press("Escape")
    p.click('#week [data-review="review"]')
    check(p, "yearly", [0, 3])
    p.click('#week [data-review-month="2025-01"]')
    check(p, "monthly", [0, 3])
    assert p.get_attribute('#week [data-review="review"]', 'aria-pressed') == 'true'
    p.click('#week [data-review="all"]')
    check(p, "monthly", [0, 1, 3])
    month(p, 2025, 1)
    assert p.input_value("#search") == "alpha"
    p.click(older)
    check(p, "monthly", [4, 5, 6])
    month(p, 2024, 12)


if __name__ == "__main__":
    failures = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
        for width, tz in ((320, "America/Los_Angeles"), (1280, "Asia/Shanghai")):
            for case in (weekly, shortcuts, monthly_journal, monthly_topic, yearly):
                page, context, errors = init(browser, papers=PAPERS, w=width, tz=tz)
                try:
                    case(page)
                    assert not errors, errors
                    print("PASS", width, case.__name__)
                except Exception:
                    print("FAIL", width, case.__name__, errors)
                    failures.append((width, case.__name__))
                    traceback.print_exc()
                finally:
                    context.close()
        browser.close()
    if failures:
        raise SystemExit(str(failures))
