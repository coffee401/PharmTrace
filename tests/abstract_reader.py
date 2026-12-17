"""Offline browser test for transient bilingual abstracts and numerical guards."""
import os
from playwright.sync_api import sync_playwright, expect
from month_review import init, mk, feed

feed["mode"] = "daily"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    for bad in (False, True):
        page, ctx, errors = init(browser, [mk("2025-04-01", 1)], w=390)
        page.evaluate("""bad=>{
            window.readPublicAbstract=async()=>({source:'PubMed',url:'https://pubmed.ncbi.nlm.nih.gov/123/',
                text:'The daily dose was 5 mg.'});
            Object.defineProperty(window,'Translator',{configurable:true,value:{
                availability:async()=>'available',create:async()=>({
                    translate:async()=>bad?'每日剂量为50 mg。':'每日剂量为5 mg。'
                })
            }});
        }""", bad)
        page.locator(".titleOpen").first.click()
        lead = page.locator(".readingLead")
        expect(lead).to_have_attribute("data-reading", "live")
        if bad:
            expect(lead).to_contain_text("未显示")
            expect(lead).to_contain_text("The daily dose")
            expect(lead).not_to_contain_text("50 mg")
        else:
            expect(lead).to_contain_text("每日剂量为5 mg")
            lead.locator("[data-action=bilingual]").click()
            expect(lead).to_contain_text("The daily dose")
            lead.locator("[data-action=bilingual]").click()
            expect(lead).to_contain_text("每日剂量为5 mg")
        page.locator(".titleOpen").first.click()
        assert page.evaluate("!Object.values(localStorage).some(t=>/每日剂量|daily dose/.test(t))")
        assert not errors, errors
        ctx.close()
    browser.close()
print("PASS bilingual abstract, numerical guard, ephemeral storage")
