import os
from playwright.sync_api import expect,sync_playwright
import month_review as ui
from continuous_timeline import PAPERS,ALL

def network(browser):
 p,ctx,errors=ui.init(browser,PAPERS,w=390)
 try:
  p.evaluate("""() => {
   window.sourceCalls=0;
   window.searchUmbrellaPubMed=window.searchUmbrellaCrossref=async ({cursor})=>{
    window.sourceCalls++;
    return {items:[],total:2,next:cursor?null:'second-page'};
   };
  }""")
  p.fill('#search','ordinary')
  p.click('#globalSubmit')
  p.wait_for_function('window.sourceCalls===2')
  expect(p.locator('#netNext')).to_be_enabled()
  expected=[i for i in ALL if i%11]
  seen=[]
  while True:
   seen+=ui.seq(p)
   p.evaluate('window.scrollTo(0,document.documentElement.scrollHeight)')
   assert p.evaluate('window.sourceCalls')==2
   if p.locator("#pagination").get_by_role('button',name='下一页').is_disabled():break
   p.locator("#pagination").get_by_role('button',name='下一页').click()
  assert seen==expected
  p.click('#netNext')
  p.wait_for_function('window.sourceCalls===4')
  expect(p.locator('#netNext')).to_be_hidden()
  assert not errors,errors
  print('PASS explicit network boundary, all offline pages',flush=True)
 finally:ctx.close()

def real(browser):
 p,ctx,errors=ui.init(browser,None,w=320)
 try:
  result=p.evaluate("""() => {
   const all=[],scope=document.querySelector('#readProgress').textContent;
   const expected=Number(scope.match(/[/] (\d+) 篇$/)[1]);
   const max=Number(scope.match(/第 1 [/ ]+?(\d+) 页/)[1]);
   const groups=new Map();
   for(let n=1;n<=max;n++){
    const cards=[...document.querySelectorAll('#feed .paper')];
    const days=[...document.querySelectorAll('#feed .dayToggle')].map(b=>b.dataset.day);
    if(!days.length||days.length>7||days.some(d=>groups.has(d)))throw Error('invalid date groups page '+n);
    for(const d of days)groups.set(d,1);
    if(document.querySelector('#pagination [aria-current=page]').textContent!==String(n))throw Error('active page '+n);
    all.push(...cards.map(x=>x.dataset.i));
    if(document.documentElement.scrollWidth>innerWidth+1)throw Error('horizontal overflow page '+n);
    if(n<max)document.querySelector('#pagination button:last-child').click();
   }
   if(new Set(all).size!==expected||all.length!==expected)throw Error('duplicates or missing');
   if(!document.querySelector('#pagination button:last-child').disabled)throw Error('last button');
   document.querySelector('#pagination [data-page-number="1"]').click();
   if(document.querySelector('#pagination [aria-current=page]').textContent!=='1')throw Error('return to first');
   return {pages:max,items:expected};
  }""")
  assert not errors,errors
  print('PASS complete real feed traversal',result,flush=True)
 finally:ctx.close()

def boundaries(browser):
 from datetime import date,timedelta
 for n in (1,7,8,14,15):
  dates=[(date(2025,4,15)-timedelta(days=i*2)).isoformat() for i in range(n)]
  papers=[ui.mk(d,i) for i,d in enumerate([day for j,day in enumerate(dates) for _ in range(100 if j==0 else j+1)])]
  p,ctx,errors=ui.init(browser,papers,w=390)
  try:
   assert ui.dates(p)==dates[:7]
   assert len(ui.seq(p))==sum(1 for r in papers if r['date'] in dates[:7])
   if n<=7:assert p.is_hidden('#pagination')
   else:
    last=(n+6)//7
    p.locator("#pagination").get_by_role('button',name='第 '+str(last)+' 页',exact=True).click()
    assert ui.dates(p)==dates[(last-1)*7:]
    assert p.locator("#pagination").get_by_role('button',name='下一页').is_disabled()
   p.fill('#search','absolutely-not-a-matching-phrase')
   assert p.is_hidden('#readTail')
   assert not errors,errors
  finally:ctx.close()
 print('PASS date boundary cases 0/1/7/8/14/15 and a 100-paper day',flush=True)

if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--disable-dev-shm-usage','--disable-gpu'])
  try:
   network(b)
   boundaries(b)
   real(b)
  finally:b.close()
