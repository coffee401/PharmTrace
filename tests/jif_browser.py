"""Offline JIF acceptance test, including merged PubMed/Crossref results."""
import os
from playwright.sync_api import expect, sync_playwright
import month_review as ui

publisher = dict(journal="Alpha", issn="0378-5173", aliases=["1873-3476"],
                 year=2025, value=5, url="https://example.org/alpha", checkStatus="confirmed")
reference = dict(journal="Beta", issn="0168-3659", aliases=["1873-4995"],
                 year=2025, value=8.5, url="https://example.org/beta", checkStatus="reference")
catalog_only = dict(reference, journal="Gamma", issn="0028-0836", aliases=[], value=10)
journals = [dict(name=r["journal"], issn=r["issn"], aliases=r["aliases"])
            for r in (publisher, reference, catalog_only)]
ui.feed.update(metricIndex=[publisher, reference, catalog_only], catalog=dict(journals=journals))
rows = [dict(ui.mk("2025-04-01", 0), journal="Alpha", issns=["0378-5173"], jif=publisher),
        dict(ui.mk("2025-04-01", 1), journal="Beta", issns=["1873-4995"], jif=reference),
        dict(ui.mk("2025-04-01", 2), journal="Other", issns=[])]


def apply(page, mode, lower, expected, omitted=None):
    page.click("#filters")
    page.select_option("[name=jifMode]", mode)
    if mode == "missing":
        expect(page.locator("[name=minJif]")).to_be_disabled()
    else:
        page.fill("[name=minJif]", lower)
    preview = page.locator("#jifPreview")
    expect(preview).to_contain_text(f"{len(expected)} / {len(rows)}")
    if omitted is not None:
        expect(preview).to_contain_text("已排除" if omitted else "已保留")
    page.click("#criteria button[type=submit]")
    assert sorted(ui.seq(page)) == sorted(expected), (mode, lower, ui.seq(page))


def exercise(browser, width):
    p, ctx, errors = ui.init(browser, rows, w=width)
    try:
        p.set_default_timeout(5000)
        expect(p.locator(".paper .jif")).to_have_count(2)
        expect(p.locator(".paper .jifUnknown")).to_have_count(1)
        expect(p.locator('[data-i="1"] .jif')).to_contain_text("参考")
        expect(p.locator('[data-i="0"] .jif')).not_to_contain_text("参考")
        apply(p, "", "8.5", [1], True)
        apply(p, "keep", "8.5", [1, 2], False)
        apply(p, "missing", "", [2], False)
        apply(p, "publisher", "", [0], True)
        apply(p, "known", "", [0, 1], True)
        apply(p, "", "0", [0, 1], True)
        apply(p, "", "", [0, 1, 2], False)

        # The catalog can show a metric even before the first local paper.
        p.click("#journals")
        p.select_option("#journalSort", "jif")
        directory = p.locator(".jrRow")
        expect(directory.first.locator(".jif")).to_contain_text("10.0")
        expect(directory.last.locator(".jifUnknown")).to_be_visible()
        p.fill("#journalSearch", "18734995")
        expect(directory).to_have_count(1)
        expect(directory.locator(".jif")).to_contain_text("8.5")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        p.click("[data-jr-open]")
        assert ui.seq(p) == [1]
        p.click('[data-clear="journalLabel"]')

        # A second provider supplies the missing eISSN. Same DOI must still be one row.
        p.evaluate("""()=>{
          const one={journal:'Remote alias',title:'Zzremotesample',doi:'10.99999/sample',
                     date:'2025-03-02',issns:[]};
          const two={...one,doi:'10.99999/ambiguous',journal:'Alpha',issns:['1873-4995']};
          window.searchUmbrellaPubMed=async()=>({items:[one,two],total:2,next:null});
          window.searchUmbrellaCrossref=async()=>({
            items:[{...one,issns:['1873-4995']}],total:1,next:null});
        }""")
        p.fill("#search", "Zzremotesample")
        p.press("#search", "Enter")
        expect(p.locator("#feed .paper")).to_have_count(2)
        expect(p.locator("#feed .jif")).to_have_count(1)
        expect(p.locator("#feed .jif")).to_contain_text("8.5")
        expect(p.locator("#feed .jifUnknown")).to_have_count(1)
        p.click("#filters")
        p.fill("[name=minJif]", "8.5")
        expect(p.locator("#jifPreview")).to_contain_text("1 / 2")
        p.click("#criteria button[type=submit]")
        expect(p.locator("#feed .paper")).to_have_count(1)
        expect(p.locator("#feed .jif")).to_contain_text("8.5")
        assert not errors, errors
        print("PASS JIF threshold, missing values, journal directory and live merge", width)
    finally:
        ctx.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
        try:
            for width in (1240, 390):
                exercise(b, width)
        finally:
            b.close()
