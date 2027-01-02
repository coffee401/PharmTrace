"""Offline browser checks for daily, weekly and monthly review.

Setup: python -m pip install playwright && python -m playwright install chromium
Run:   python tests/month_review.py
Optional: CHROMIUM_PATH for a local browser; selected case names after the script.
The test runner intercepts every HTTP request. Dates, papers and exports are
synthetic and never written to the project. The final check also loads the
project's bundled data/feed.js. Use a populated feed for that check.
"""
import hashlib
import json
import os
import pathlib
import re
import sys
import traceback
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

R = pathlib.Path(os.environ.get('UMBRELLA_ROOT') or pathlib.Path(__file__).resolve().parents[1])
feed = {'mode': 'seed', 'topics': ['X-PDT', '闪烁体'], 'sources': []}
p0 = dict(journal='Synthetic Journal', authors=['Test Author'], language='en', url='https://example.invalid/', oaUrl='', dateType='在线发表', note='', scope='直接', type='研究论文', sources=[], reports=[])


def mk(ds, i, seen='', t='X-PDT', kw='alpha'):
    return dict(p0, id='t' + str(i), date=ds, firstSeen=seen or ds, title='Test ' + kw + ' ' + str(i), titleZh='虚拟样例 ' + kw + ' ' + str(i), doi='10.99999/qa.' + str(i), pmid='', topics=[t], abstract='', abstractZh='', reports=[])
edge = ['2025-03-01', '2025-02-28', '2025-02-01', '2025-01-05', '2025-01-01', '2024-12-31', '2024-12-30', '2024-12-01', '2024-03-01', '2024-02-29', '2024-02-28', '2024-02-01', '2023-12-31']
edges = [mk(d, i, seen='2025-04-01' if i < 6 else '2025-03-03') for i, d in enumerate(edge)]
older = '#week [data-action=earlier]'
newer = '#week [data-action=later]'
prev = '#calendar [data-action=prev]'
nextcal = '#calendar [data-action=next]'


def init(b, papers=edges, w=1350, reduce=True, tz='Asia/Shanghai'):
    ctx = b.new_context(viewport=dict(width=w, height=800), timezone_id=tz, reduced_motion='reduce' if reduce else 'no-preference', accept_downloads=True)
    p = ctx.new_page()
    p.set_default_timeout(20000 if papers is None else 8000)
    err = []
    p.on('pageerror', lambda e: err.append(str(e)))

    def rt(r):
        path = urlsplit(r.request.url).path.removeprefix('/qa/')
        if urlsplit(r.request.url).hostname != 'umbrella.test':
            return r.abort()
        if path == 'data/feed.js' and papers is None:
            return r.fulfill(path=R / path)
        if path == 'data/feed.js':
            return r.fulfill(content_type='application/javascript', body='window.UMBRELLA_FEED=' + json.dumps(dict(feed, papers=papers)) + ';')
        if path in ['index.html', 'styles.css','journals.css','journals.js','discovery.css','discovery.js', 'app.js', 'refresh.js','search-pubmed.js','search-crossref.js','abstract-check.js','abstract-reader.js']:
            return r.fulfill(path=R / path)
        return r.abort()
    ctx.route('**/*', rt)
    p.goto('https://umbrella.test/qa/index.html')
    p.wait_for_selector('.paper')
    return (p, ctx, err)


def txt(p, q='#week h2'):
    return p.locator(q).first.text_content()


def dates(p):
    return p.eval_on_selector_all('#feed .dayHead time', 'arr=>arr.map(e=>e.dateTime)')


def foc(p):
    return p.evaluate('document.activeElement.id||document.activeElement.dataset.action||document.activeElement.tagName')


def choose(p, ds):
    p.click('#filters')
    p.click('#calMobile')
    for _ in range(50):
        if p.locator(f'#calendar [data-date="{ds}"]').count():
            break
        year, month = map(int, re.findall('\\d+', txt(p, '#calendar h2')))
        p.click(prev if ds[:7] < f'{year}-{month:02d}' else nextcal)
    p.click(f'#calendar [data-date="{ds}"]')


def key(p, s):
    p.focus(s)
    p.keyboard.press('Enter')

qa = []


def case(name, papers=edges, **opts):

    def wrap(fn):
        qa.append((name, fn, papers, opts))
        return fn
    return wrap


def month(p, y, m):
    assert txt(p) == f'{y} 年 {m} 月', (txt(p), y, m)


def realclick(p, q):
    """Click at the real pointer location: locator.click() can scroll a sticky header before dispatch."""
    box = p.locator(q).bounding_box()
    p.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)


def count(p):
    return p.locator('.paper').count()


def seq(p):
    return p.eval_on_selector_all('.paper', 'arr=>arr.map(e=>Number(e.dataset.i))')


def active_idx(p):
    return p.evaluate("Number(document.activeElement.closest('article')?.dataset.i??-1)")


def hscroll(p):
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')


def no_motion(p):
    items = p.evaluate("document.getAnimations().filter(a=>a.effect.getTiming().duration>1).map(a=>[a.animationName??'WAAPI',a.effect.target.tagName,a.effect.target.id,a.effect.getTiming().duration])")
    assert not items, items[:5]


def ris(p):
    p.click('#filters')
    with p.expect_download() as dn:
        p.click('#export')
    s = pathlib.Path(dn.value.path()).read_text(encoding="utf-8")
    return re.findall('^DO  - (.+)$', s, re.M)


def topic(p, t):
    p.click('#filters')
    p.click('#topicFacet summary')
    p.fill('#topicFind',t)
    p.get_by_role('option',name=re.compile(re.escape(t))).first.click()
    p.click('#criteria [type=submit]')


@case('month_walk')
def sm(p):
    p.click('#monthly')
    for j, mo in enumerate(sorted(set((d[:7] for d in edge)), reverse=True)):
        if j:
            key(p, older)
        mlist = [d for d in edge if d[:7] == mo]
        month(p, *map(int, mo.split('-')))
        assert dates(p) == mlist, (dates(p), mlist)
        assert p.is_disabled(newer) == (j == 0)
        if j:
            assert foc(p) == ('later' if mo == '2023-12' else 'earlier'), foc(p)
        no_motion(p)
        hscroll(p)
    assert p.is_disabled(older)
    key(p, newer)
    month(p, 2024, 2)


@case('week_dec31_to_month')
def anchor(p):
    choose(p, '2024-12-31')
    assert dates(p) == ['2024-12-31']
    p.click('#weekly')
    assert txt(p) == '2024.12.30 – 2025.01.05'
    assert dates(p) == edge[3:7]
    p.click('#monthly')
    month(p, 2024, 12)
    p.click('#weekly')
    assert dates(p) == edge[3:7]
    p.click('#monthly')
    month(p, 2024, 12)


@case('leap_anchor_minus8', tz='America/Los_Angeles')
def leap(p):
    choose(p, '2024-02-29')
    assert dates(p) == ['2024-02-29']
    p.click('#monthly')
    month(p, 2024, 2)
    assert dates(p) == edge[9:12]
    p.click('#weekly')
    assert dates(p) == edge[8:11], dates(p)
    p.click('#monthly')
    month(p, 2024, 2)


@case('common_feb_plus14', tz='Pacific/Kiritimati')
def common(p):
    choose(p, '2025-02-28')
    p.click('#monthly')
    month(p, 2025, 2)
    assert dates(p) == edge[1:3]
    p.click('#filters')
    p.click('#calMobile')
    assert not p.locator('[data-date="2025-02-29"]').count()
    assert p.locator('#calendar [data-date]').count() == 28
    assert p.is_enabled('#calendar [data-date="2025-02-27"]')
    p.click('#calendar [data-date="2025-02-01"]')
    p.click('#weekly')
    assert dates(p) == ['2025-02-01'], dates(p)


@case('calendar_prev_focus')
def cal(p):
    p.click('#filters')
    p.click('#calMobile')
    for _ in range(8):
        if p.is_disabled(prev):
            break
        key(p, prev)
    assert p.is_enabled(prev) and p.is_enabled(nextcal)
    assert '2024 年 7 月' in txt(p, '#calendar h2')
    assert foc(p) == 'prev', foc(p)


@case('calendar_next_focus')
def cal2(p):
    p.click('#filters')
    p.click('#calMobile')
    key(p, prev)
    key(p, nextcal)
    assert '2025 年 3 月' in txt(p, '#calendar h2')
    p.click('[data-action=calToday]')
    assert p.is_disabled(nextcal) and p.is_enabled(prev)


@case('first_seen')
def fst(p):
    p.click('#monthly')
    p.click('#filters')
    p.click('[data-mode=firstSeen]')
    p.click('#criteria [type=submit]')
    assert p.locator('#modal').is_hidden()
    month(p, 2025, 4)
    assert dates(p) == ['2025-04-01'] and seq(p) == list(range(6))
    p.click(older)
    month(p, 2025, 3)
    assert dates(p) == ['2025-03-03'] and seq(p) == list(range(6, len(edge)))
    p.click('#weekly')
    assert dates(p) == ['2025-03-03']
    p.click('#daily')
    assert dates(p) == ['2025-04-01', '2025-03-03']
    p.click('#monthly')
    p.click('#filters')
    p.click('[data-mode=date]')
    p.click('#criteria [type=submit]')
    assert p.locator('#modal').is_hidden()
    month(p, 2025, 3)
    assert dates(p) == [edge[0]]
extras = [mk('2025-02-27', 30, t='闪烁体'), mk('2025-02-15', 31, kw='bravo')]


@case('filter_search_ris', edges + extras)
def fil(p):
    p.fill('#search', 'alpha')
    topic(p, 'X-PDT')
    choose(p, '2025-02-28')
    p.click('#monthly')
    month(p, 2025, 2)
    assert seq(p) == [1, 2], seq(p)
    assert ris(p) == ['10.99999/qa.1', '10.99999/qa.2']
    p.click(older)
    assert seq(p) == [3, 4]
    p.click('#weekly')
    assert seq(p) == [3, 4, 5, 6]
    p.click('#daily')
    assert seq(p) == list(range(7))
    assert ris(p)==['10.99999/qa.'+str(i) for i in range(len(edge))]
    assert p.input_value('#search') == 'alpha' and 'X-PDT' in txt(p, '#applied')
    p.click('#monthly')
    p.fill('#search', 'empty-range-qa')
    assert not count(p) and (not p.is_visible('#week')) and p.is_visible('.empty')
    assert foc(p) == 'search'
    p.fill('#search', 'alpha')
    assert foc(p) == 'search' and count(p) > 0


@case('empty_month_reset', w=320)
def empty(p):
    p.click('#monthly')
    p.fill('#search', 'no-such-results')
    assert not count(p) and p.is_hidden('#week')
    p.click('#filters')
    assert p.is_disabled('#export')
    p.click('#calMobile')
    assert p.locator('[data-date]:enabled').count()
    assert p.is_enabled(prev)
    p.click('#modal [data-action=close]')
    p.click('.empty [data-action=reset]')
    assert count(p) == 1 and p.get_attribute('#monthly', 'aria-pressed') == 'true'
    hscroll(p)
    no_motion(p)
bulk = [mk(f'2024-02-{29 - i % 29:02d}', i) for i in range(93)] + [mk('2024-01-31', 93)]
order = sorted(range(93), key=lambda i: bulk[i]['date'], reverse=True)
keys=list(dict.fromkeys(bulk[i]['date'] for i in order))
ordered_pages=[[i for i in order if bulk[i]['date'] in keys[j:j+7]] for j in range(0,len(keys),7)]


@case('pagination_ris', bulk)
def pages(p):
    p.click('#monthly')
    assert '93 篇论文' in txt(p, '#week')
    assert seq(p) == ordered_pages[0] and p.is_visible('#pagination')
    assert ris(p) == ['10.99999/qa.' + str(i) for i in order]
    p.locator("#pagination").get_by_role('button', name='下一页').click()
    assert seq(p) == ordered_pages[1] and p.is_visible('#pagination')
    for expected in ordered_pages[2:]:
        p.locator("#pagination").get_by_role('button', name='下一页').click()
        assert seq(p)==expected
    assert p.locator("#pagination").get_by_role('button', name='下一页').is_disabled()
    p.click(older)
    assert seq(p) == [93]
    p.click(newer)
    assert seq(p) == ordered_pages[0]


@case('keyboard_pagination', bulk, w=390)
def hot(p):
    p.click('#monthly')
    p.locator('article').last.focus()
    p.keyboard.press('j')
    assert seq(p) == ordered_pages[1] and active_idx(p) == ordered_pages[1][0]
    p.keyboard.press('k')
    assert active_idx(p) == ordered_pages[0][-1]
    p.keyboard.press('j')
    assert active_idx(p) == ordered_pages[1][0]
    hscroll(p)
    no_motion(p)


@case('viewport_day_month', bulk)
def visible(p):
    p.locator('article').nth(10).evaluate("el=>el.scrollIntoView({block:'center'})")
    y = p.locator('article').nth(10).bounding_box()['y']
    realclick(p, '#monthly')
    y2 = p.locator('article').nth(10).bounding_box()['y']
    assert abs(y2 - y) < 3, (y, y2)


@case('day_visible_boundary', edges + [mk('2024-12-30',100+i) for i in range(8)])
def dail(p):
    p.locator('article[data-i="5"]').evaluate("el=>window.scrollBy(0,el.getBoundingClientRect().top-document.querySelector('.toolbar').getBoundingClientRect().bottom-3)")
    realclick(p, '#monthly')
    month(p, 2024, 12)


@case('rapid_period_keyboard', reduce=False, w=390)
def stress(p):
    p.click('#monthly')
    p.focus(older)
    for _ in range(5):
        p.keyboard.press('Enter')
    assert foc(p) == 'earlier', foc(p)
    month(p, 2024, 2)
    for _ in range(3):
        p.focus(newer)
        p.keyboard.press('Enter')
        p.focus(older)
        p.keyboard.press('Enter')
    p.wait_for_timeout(450)
    month(p, 2024, 2)
    assert dates(p) == edge[9:12]
    assert foc(p) == 'earlier', foc(p)
    assert p.evaluate("document.querySelector('#feed').getAnimations().length===0")
    assert p.evaluate("getComputedStyle(document.querySelector('#feed')).opacity==='1'")
    hscroll(p)


@case('rapid_toggle', reduce=False, w=320)
def burst(p):
    p.evaluate("()=>{for(let i=0;i<12;i++)for(const id of ['weekly','daily','monthly']){const el=document.getElementById(id);el.focus();el.click()}}")
    p.wait_for_timeout(450)
    assert foc(p) == 'monthly' and p.get_attribute('#monthly', 'aria-pressed') == 'true'
    assert p.locator('.range [aria-pressed=true]').count() == 1
    month(p, 2025, 3)
    assert dates(p) == [edge[0]]
    hscroll(p)


@case('still_user', reduce=False)
def off(p):
    p.click('#settings')
    p.click('[data-pref=still]')
    p.click('#modal [data-action=close]')
    p.click('#monthly')
    no_motion(p)
    p.click(older)
    no_motion(p)
    p.click('#weekly')
    no_motion(p)
    p.reload()
    p.click('#monthly')
    no_motion(p)


@case('pagination_anchor', bulk)
def deep(p):
    p.locator("#pagination").get_by_role('button',name='第 2 页',exact=True).click()
    p.locator('article').nth(5).evaluate("el=>el.scrollIntoView({block:'center'})")
    idx = ordered_pages[1][5]
    y = p.locator(f'article[data-i="{idx}"]').bounding_box()['y']
    realclick(p, '#monthly')
    out = p.locator(f'article[data-i="{idx}"]')
    assert out.count(), ('anchor not rendered', idx, count(p))
    assert abs(out.bounding_box()['y'] - y) < 3


@case('selected_day_deep_month', bulk)
def deep_day(p):
    choose(p, '2024-02-01')
    assert dates(p) == ['2024-02-01']
    p.click('#monthly')
    month(p, 2024, 2)
    assert '2024-02-01' in dates(p), ('selected day not rendered', dates(p)[-1])


@case('real_snapshot')
def actual(p):
    p.click('#monthly')
    no_motion(p)
    assert p.locator('#week').is_visible() and count(p) > 0
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')


def run():
    print('SHA256', hashlib.sha256((R / 'app.js').read_bytes()).hexdigest())
    failed = []
    total = 0
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None, args=['--disable-dev-shm-usage', '--disable-gpu'])
        for name, test, papers, args in qa:
            if len(sys.argv) > 1 and name not in sys.argv[1:]:
                continue
            total += 1
            p, ctx, err = init(b, papers=None if name == 'real_snapshot' else papers, **args)
            try:
                test(p)
                assert not err, err
                print('PASS', name)
            except Exception as e:
                print('FAIL', name, repr(e), 'extra errors:', err[:2])
                traceback.print_exc()
                failed.append(name)
            finally:
                ctx.close()
        b.close()
    print(f'Passed {total - len(failed)}/{total}')
    if not total:
        sys.exit('No matching tests')
    if failed:
        sys.exit('Failed: ' + ', '.join(failed))
if __name__ == '__main__':
    run()
