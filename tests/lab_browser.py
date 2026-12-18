"""Two groups, exact PubMed fields, automatic updates and year-scoped results."""
import os
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright, expect
import month_review as ui


def exercise(browser, width):
    ui.feed.update(mode="daily")
    rows = [dict(ui.mk("2025-01-01", i), journal="Local Journal") for i in range(2)]
    p, ctx, errors = ui.init(browser, rows, w=width)
    p.set_default_timeout(5500)
    terms, crossref = [], []

    def route(r):
        u = urlsplit(r.request.url)
        q = parse_qs(u.query)
        if "crossref" in u.hostname:
            crossref.append(q)
            return r.abort()
        if "esearch" in u.path:
            term = q["term"][0]
            terms.append(term)
            if "Smith" in term:
                records = ["101"]
                total = "1"
            elif "2023/01/01:2023/12/31" in term or q["retstart"][0] != "0":
                records = ["103"]
                total = "3" if q["retstart"][0] != "0" else "1"
            else:
                records, total = ["101", "102"], "3"
            result = {"esearchresult": {"idlist": records, "count": total}}
        else:
            ids = q["id"][0].split(",")
            data = {"uids": ids}
            for uid in ids:
                year = {"101": 2025, "102": 2024, "103": 2023}[uid]
                doi = "10.99999/qa.0" if uid == "101" else "10.99999/group." + uid
                data[uid] = dict(uid=uid, title="Live publication " + uid, fulljournalname="Remote Journal",
                                 epubdate=str(year) + " Jan 01", articleids=[dict(idtype="doi", value=doi)])
            result = {"result": data}
        r.fulfill(json=result, headers={"Access-Control-Allow-Origin": "*"})

    ctx.route("https://eutils.ncbi.nlm.nih.gov/**", route)
    ctx.route("https://api.crossref.org/**", route)
    p.click("#editFollows")
    p.click("#addLab")
    p.fill(".labName", "私有课题组")
    p.fill(".labAuthors", "0000-0001-5027-4445")
    p.click("#followEditor button[type=submit]")
    assert p.locator(".labAuthors").evaluate("e=>!e.validity.valid")
    p.fill(".labAuthors", "Zhang XY\n0000-0001-5027-4446")
    p.fill(".labAffiliation", "Fudan University")
    p.click("#addLab")
    p.locator(".labName").last.fill("Other Lab")
    p.locator(".labAuthors").last.fill("Smith AB")
    assert not terms
    ui.hscroll(p)
    p.click("#followEditor button[type=submit]")
    expect(p.locator("[data-shelf=mine]")).to_have_attribute("aria-pressed", "true")
    expect(p.locator(".labLinks")).not_to_contain_text("更新中")
    expect(p.locator("[data-lab]")).to_have_count(2)
    assert ui.seq(p) == [0, 2], (ui.seq(p), errors, terms)
    assert any('("Zhang XY"[au] OR orcid 0000-0001-5027-4446[auid]) AND "Fudan University"[ad]' in t for t in terms)
    assert all("私有课题组" not in t and "Other Lab" not in t for t in terms)
    p.click("[data-lab='0']")
    expect(p.locator("#queryStatus")).to_contain_text("私有课题组")
    expect(p.locator("#globalSubmit")).to_have_attribute("aria-busy", "false")
    assert ui.seq(p) == [0, 2]
    p.click("#netNext")
    expect(p.locator("#globalSubmit")).to_have_attribute("aria-busy", "false")
    assert ui.seq(p) == [0, 2, 3], (ui.seq(p), errors)
    p.locator(".paper [data-action=bookmark]").last.click()
    p.fill("#yearFrom", "2023")
    p.fill("#yearTo", "2023")
    p.click("#queryOptions [data-action=network]")
    expect(p.locator("#globalSubmit")).to_have_attribute("aria-busy", "false")
    assert ui.seq(p) == [3]
    assert "2023/01/01:2023/12/31" in terms[-1] and "[auid]" in terms[-1]
    p.click("[data-action=netExit]")
    ui.hscroll(p)
    n = len(terms)
    p.reload()
    expect(p.locator(".labLinks")).not_to_contain_text("更新中")
    expect(p.locator("[data-lab]")).to_have_count(2)
    assert len(terms) == n + 2
    p.click("[data-lab='1']")
    expect(p.locator("#globalSubmit")).to_have_attribute("aria-busy", "false")
    assert ui.seq(p) == [0]
    p.click("nav [data-view=saved]")
    expect(p.locator(".titleOpen")).to_contain_text("Live publication 103")
    p.click("nav [data-view=all]")
    p.click("#editFollows")
    p.locator(".labRemove").first.click()
    p.click("#followEditor button[type=submit]")
    expect(p.locator("[data-lab]")).to_have_count(1)
    assert ui.seq(p) == [0]
    assert not crossref and not errors, (crossref, errors)
    ctx.close()
    print("PASS research groups", width)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
        for w in (1280, 320):
            exercise(browser, w)
        browser.close()
