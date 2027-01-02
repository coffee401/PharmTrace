"""Offline UI regression: CHROMIUM_PATH=... PYTHONDONTWRITEBYTECODE=1 python tests/timeline_guards.py. No external requests."""
import os,pathlib,sys,traceback,hashlib
from contextlib import contextmanager
R=pathlib.Path(os.environ.get('UMBRELLA_ROOT') or pathlib.Path(__file__).resolve().parents[1])
sys.path.insert(0,str(R/'tests'))
import month_review as ui
SOURCE='https://publisher.example/article'
def paper(i,ds='2025-01-03',kw='alpha',**kwd):
 return dict(ui.mk(ds,i,seen='2025-02-12',kw=kw),**kwd)
def publish(i,ds='2025-01-03',**other):
 opts=dict(publishedAt='2025-01-03T15:05:25Z',publishedAtSource=SOURCE,publishedAtType='publisher-online',publishedAtPrecision='minute')
 opts.update(other)
 return paper(i,ds,**opts)
def row(p,i):
 return p.locator(f'article[data-i="{i}"]')
def body(p,ds):
 return p.locator('#'+day(p,ds).get_attribute('aria-controls'))
def day(p,ds):
 return p.locator(f'.dayToggle[data-day="{ds}"]')
def assert_open(p,ds,open):
 t,b=day(p,ds),body(p,ds)
 assert t.count()==b.count()==1 and t.is_visible() and t.get_attribute('aria-expanded')==str(open).lower(),(ds,open)
 assert b.is_visible()==open and b.evaluate('e=>e.hasAttribute("inert")')!=open,(ds,open,b.is_visible())
 assert b.locator('article').first.is_visible()==open
def mode(p,k):
 p.click('#filters');p.click('[data-mode='+k+']');p.click('#criteria button[type=submit]')
def width(p):
 ui.hscroll(p)
 assert p.evaluate('''()=>[...document.querySelectorAll('.dayHead')].every(t=>{const a=t.querySelector('.dayToggle').getBoundingClientRect(),b=t.querySelector('.qty').getBoundingClientRect();return a.width>=24&&a.height>=24&&b.width>3&&a.x>=-1&&b.right<innerWidth+1&&(a.bottom<=b.y+1||a.right<=b.left+1)})''')
def markers(p):
 return p.eval_on_selector_all('.timelineTime','arr=>Object.fromEntries(arr.map(e=>[e.closest(".paper").dataset.i,e.textContent]))')
@contextmanager
def page(b,papers,**opts):
 p,c,errors=ui.init(b,papers,**opts)
 try:
  yield p
  assert not errors,errors[:3]
 finally:c.close()
def stamps(b):
 bad=[dict(publishedAt=stamp) for stamp in ('','2025-01-03','2025-01-03T00:00:00Z','2025-01-03T17:00','2025-01-03T22:61:00Z','2025-01-03T24:00:00Z','2025-01-03T17:40:22+14:01','2025-01-03T17:40:22+14:65','2025-01-05T15:05:25Z','2025-02-29T15:05:25Z')]
 bad+=[dict(publishedAtSource=''),dict(publishedAtSource='javascript:void(0)'),dict(publishedAtType='deposited'),dict(publishedAtType='indexed'),dict(publishedAtPrecision='day'),dict(dateType='刊期')]
 articles=[publish(0,firstSeenAt='2025-02-11T17:35:00Z'),publish(1,publishedAt='2025-01-03T22:45:00-05:00'),publish(2,publishedAt='2025-01-03T16:00Z'),paper(3,firstSeenAt='2025-02-10T17:35:00Z',indexed='2025-01-03T05:20:00Z',deposited='2025-01-03T04:00:00Z'),paper(4,ds='2023-12-22',reports=[dict(name='Press',title='Test',date='2025-02-12',url='https://example.org/press',kind='原发')]),publish(5,ds='2025-01-01',publishedAt='2025-01-01T01:10:32+14:00'),publish(6,ds='2024-02-29',publishedAt='2024-02-29T20:06Z')]+[publish(7+i,**opts) for i,opts in enumerate(bad)]
 for tz in ['America/Los_Angeles','Pacific/Kiritimati']:
  with page(b,articles,w=320,reduce=True,tz=tz) as p:
   assert ui.dates(p)==['2025-01-03','2025-01-01','2024-02-29','2023-12-22']
   before=markers(p); order=ui.seq(p)
   assert row(p,0).locator('.metadata .inDate').count()==0
   for i in (0,3):
    row(p,i).locator('.titleOpen').click()
    assert '在线发表 2025-01-03' in row(p,i).locator('.record .pubDate').inner_text()
    stamp=row(p,i).locator('.record .inDate')
    assert stamp.is_visible() and stamp.inner_text()==('本站收录 2025-02-12 01:35' if i==0 else '本站收录 2025-02-12')
    row(p,i).locator('.titleOpen').click()
   assert set(before)==set('01256'),before
   for n,val in [('0','23:05'),('1','01-04 11:45'),('2','01-04 00:00'),('5','12-31 19:10'),('6','03-01 04:06')]:
    assert val in before[n],before
    marker=row(p,n).locator('.timelineTime')
    assert '北京' in marker.get_attribute('title') and row(p,n).locator('.clockSource').get_attribute('href')==SOURCE
   assert row(p,4).locator('xpath=ancestor::section[1]').locator('time').first.get_attribute('datetime')=='2023-12-22'
   width(p)
   for view in ['weekly','monthly','daily']:
    p.click('#'+view);assert ui.seq(p)==[i for i in order if view=='daily' or i not in (4,6)],(view,ui.seq(p),order)
   mode(p,'firstSeen')
   assert ui.dates(p)==['2025-02-12'] and markers(p)=={'0':'本站收录 2025-02-12 01:35'},(ui.dates(p),markers(p))
   assert '2023-12-22' in row(p,4).locator('.metadata').inner_text()
   mode(p,'date');assert ui.seq(p)==order and markers(p)==before
   ui.no_motion(p)
A,B,C='2025-01-03','2025-01-02','2025-01-01'
items=[paper(0,A,kw='needle'),paper(1,A),paper(2,B),paper(3,C)]
def interactions(b):
 with page(b,items,w=320,reduce=True) as p:
  for i in [0,2]:row(p,i).locator('.titleOpen').click()
  for view in ('daily','weekly','monthly'):
   p.click('#'+view);assert ui.seq(p)==[0,1,2,3]
   assert_open(p,A,True);width(p)
   t=day(p,A);t.focus();p.keyboard.press('Enter');assert_open(p,A,False)
   assert t.evaluate('e=>e===document.activeElement')
   assert t.locator('time').get_attribute('datetime')==A and t.locator('xpath=ancestor::section[1]').locator('.qty').inner_text()=='2 篇'
   assert row(p,2).locator('.detail').is_visible()
   p.keyboard.press('Space');assert_open(p,A,True)
   assert row(p,0).locator('.detail').is_visible() and row(p,2).locator('.detail').is_visible()
   day(p,B).click();assert_open(p,B,False);row(p,1).focus();p.keyboard.press('j')
   assert ui.active_idx(p)==3,ui.active_idx(p)
   p.keyboard.press('k');assert ui.active_idx(p)==1
   day(p,B).click();ui.no_motion(p)
  day(p,A).click();day(p,B).click();assert_open(p,A,False);assert_open(p,B,False)
  p.click('#weekly');assert_open(p,A,False);assert_open(p,B,False)
  day(p,B).click();assert_open(p,B,True);assert_open(p,A,False)
  p.fill('#search','needle');assert ui.seq(p)==[0] and row(p,0).is_visible()
  p.fill('#search','');assert_open(p,A,True)
  day(p,A).click();p.click('#filters');p.click('#keywordFacet summary');p.fill('#facetKeyword','needle');p.click('#criteria button[type=submit]')
  assert ui.seq(p)==[0] and row(p,0).is_visible()
  width(p)
def fast(b):
 with page(b,items,w=1280,reduce=False) as p:
  t=day(p,A)
  for n,exp in ((9,False),(11,True),(7,False),(3,True)):
   t.evaluate('''async (e,n)=>{for(let i=0;i<n;i++){e.click();await new Promise(r=>requestAnimationFrame(r))}}''',n)
   p.wait_for_timeout(350);assert_open(p,A,exp);assert_open(p,B,True)
   assert body(p,A).evaluate('e=>!e.getAnimations().length')
  p.click('#settings');p.click('[data-pref=still]');p.click('#modal [data-action=close]')
  t.click();assert_open(p,A,False);ui.no_motion(p)
  t.click();assert_open(p,A,True);ui.no_motion(p);width(p)
def paged(b):
 from datetime import date,timedelta
 # One dense date plus seven earlier dates: page 1 has the complete 43-paper day.
 many=[paper(i,A) for i in range(43)]+[paper(43+j,(date.fromisoformat(A)-timedelta(days=j+1)).isoformat()) for j in range(7)]
 last=many[-1]['date']
 with page(b,many,w=320,reduce=True) as p:
  day(p,A).click();assert_open(p,A,False)
  assert p.locator('.qty').first.inner_text()=='43 篇'
  p.locator("#pagination").get_by_role('button',name='下一页').click()
  assert day(p,A).count()==0 and day(p,last).is_visible() and ui.seq(p)==[49]
  p.locator("#pagination").get_by_role('button',name='上一页').click();assert_open(p,A,False)
  day(p,A).click();assert row(p,42).is_visible()
  day(p,A).click();p.click('[data-batch="'+A+'"]')
  assert_open(p,A,False);assert p.locator('.paper[data-read]').count()==43
  p.click('[data-action=undo]');assert_open(p,A,False);assert not p.locator('.paper[data-read]').count()
  width(p)
def sample(b):
 with page(b,None,w=320,reduce=True) as p:
  if p.evaluate("window.UMBRELLA_FEED.mode==='daily'"):
   p.locator('[data-basis=firstSeen]').click()
   newest=p.evaluate("window.UMBRELLA_FEED.papers.map(r=>r.firstSeen).sort().pop()")
   assert ui.dates(p)[0]==newest
   times=p.locator('.timelineTime').evaluate_all("ts=>ts.map(t=>Date.parse(t.dateTime))")
   assert times==sorted(times,reverse=True)
   p.fill('#search','unlikely-987654-noresult & test')
   assert p.locator('.outside a').count()==2
   assert 'unlikely-987654-noresult%20%26%20test' in p.locator('.outside a').first.get_attribute('href')
   width(p)
 with page(b,None,w=320,reduce=True) as p:
  width(p)
  for d in ui.dates(p):
   t=day(p,d);t.click();assert_open(p,d,False);t.click();assert_open(p,d,True)
  ui.no_motion(p)
if __name__=='__main__':
 print('APP',hashlib.sha256((R/'app.js').read_bytes()).hexdigest())
 failures=[]
 with ui.sync_playwright() as pw:
  for browser in (sys.argv[1:] or ['chromium']):
   b=getattr(pw,browser).launch(**(dict(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--disable-dev-shm-usage','--disable-gpu']) if browser=='chromium' else ({'executable_path':os.environ['WEBKIT_EXECUTABLE']} if browser=='webkit' and os.environ.get('WEBKIT_EXECUTABLE') else {})))
   for test in [stamps,interactions,fast,paged,sample]:
    try:test(b);print('PASS',browser,test.__name__,flush=True)
    except Exception as e:traceback.print_exc();failures.append((browser,test.__name__,str(e)[:150]));print('FAIL',*failures[-1],flush=True)
   b.close()
 if failures:raise SystemExit(str(failures))
