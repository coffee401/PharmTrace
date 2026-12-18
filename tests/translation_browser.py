"""Use a simulated browser translator for reproducible tests. No requests leave the browser."""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright, expect
import month_review as ui

terms = json.loads((Path(__file__).resolve().parents[1]/"config/pharma-terms.json").read_text(encoding="utf-8"))
ui.feed.update(titleAudit={"checkedAt": "2025-01-02"}, pharmaTerms=terms)
rows = [dict(ui.mk("2025-01-01", i), title="Microneedle patch", titleZh="", titleRulePass=False)
        for i in range(47)]
rows[0].update(title="Novel patch", titleZh="小说补丁", titleRulePass=True)
rows[1].update(title="Resveratrol and piceid", titleZh="resveratrol和Piceid", titleRulePass=True)
rows[2].update(title="Oral microbiome", titleZh="口服微生物", titleRulePass=True)
rows[3].update(title="Drug delivery", titleZh="药物递送", titleRulePass=True)
rows[4].update(title="The AUC increased by 5%", titleZh="")
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
    p,ctx,err = ui.init(b, rows, w=390)
    p.set_default_timeout(7000)
    head = lambda i:p.locator(f'article[data-i="{i}"] .titleOpen')
    for i in (0, 1, 2):
        expect(head(i)).to_have_text(rows[i]['title'])
    expect(head(3)).to_have_text("药物递送")
    p.add_init_script("""(()=>{
        Object.defineProperty(window,'Translator',{configurable:true,value:{
            availability:async()=>'available',
            create:async()=>({translate:async src=>{
                await new Promise(r=>setTimeout(r,15));
                if(src==='Novel patch')return '小说补丁';
                if(src==='Resveratrol and piceid')return 'resveratrol和Piceid';
                if(src==='⟦A⟧ and ⟦B⟧')return '⟦A⟧和⟦B⟧';
                if(src==='Oral microbiome')return '口服微生物';
                if(src==='The AUC increased by 5%')return 'AUC下降5%';
                return '微针贴片';
            }})
        }});
    })()""")
    p.reload()
    p.select_option("#titleDisplay","zh")
    p.locator("#readTail").scroll_into_view_if_needed()
    expect(head(46)).to_have_text("微针贴片",timeout=9000)
    expect(head(0)).to_have_text("Novel patch")
    expect(head(1)).to_have_text("白藜芦醇和虎杖苷")
    expect(head(2)).to_have_text("Oral microbiome")
    expect(head(4)).to_have_text("The AUC increased by 5%")
    assert not err, err
    ctx.close()
    b.close()
print("PASS stale translation checks, terminology retry, direction and scrolling")
