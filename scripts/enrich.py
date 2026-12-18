"""Post-process an existing snapshot without changing the literature refresh timestamp."""
from datetime import datetime, timezone
from pathlib import Path
import json
import re
import coverage_auto
from title_quality import assess, PHARMA_TERMS

ROOT = Path(__file__).resolve().parents[1]


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def title_status(feed, edits=None):
    if edits is None:
        edits = json.loads((ROOT/'config/title-edits.json').read_text(encoding='utf-8'))
    handoff = {r['id']: r for r in edits}
    accepted, blocked, assisted = 0, 0, {}
    for p in feed['papers']:
        key, title = p['id'], p['title']
        correction = handoff.get(key)
        if (correction and correction['original'] == title and not assess(title, correction['zh']) and
                re.search(r"[\u3400-\u9fff]", correction['zh'])):
            assisted[key] = {'original': title, 'zh': correction['zh']}
        p.pop('titleRulePass', None)
        if p.get('titleZhHash') and p.get('titleZh'):
            reason = assess(title, p['titleZh'])
            if reason:
                p['titleZhIssue'] = reason
                p['titleZh'] = ''
                p.pop('titleZhHash', None)
            else:
                p.pop('titleZhIssue', None)
                p['titleRulePass'] = True
                accepted += 1
        if p.get('titleZhIssue'):
            blocked += 1
    feed['pharmaTerms'] = PHARMA_TERMS
    feed['assistedTitles'] = assisted
    feed['titleAudit'] = dict(checkedAt=now(), passed=accepted, held=blocked)


def collect_news(feed, previous):
    old = previous.get('autoCoverage') or {}
    try:
        data = coverage_auto.aggregate(feed['papers'], old, now())
        data['checkedAt'] = now()
    except Exception as e:
        data = dict(checkedAt=now(), links=old.get('links', []), sources=[
            dict(name='公开新闻订阅', status='error', count=0, matched=0,
                 message=f'采集未完成，保留历史链接（{type(e).__name__}）。')])
    feed['autoCoverage'] = data


if __name__ == '__main__':
    import argparse
    import update
    import translate
    parser = argparse.ArgumentParser()
    parser.add_argument('--news', action='store_true')
    parser.add_argument('--titles', action='store_true')
    args = parser.parse_args()
    feed = update.read_feed(update.DATA)
    if args.news:
        collect_news(feed, feed)
        print(feed['autoCoverage']['sources'])
    if args.titles:
        # Never export or modify abstracts during a title-only repair.
        items = [dict(p, abstract='') for p in feed['papers']]
        print(translate.translate(items, budget=450), flush=True)
        for dest, item in zip(feed['papers'], items):
            for k in ('titleZh', 'titleZhHash', 'titleZhIssue'):
                if k in item:
                    dest[k] = item[k]
                else:
                    dest.pop(k, None)
    title_status(feed)
    print(feed['titleAudit'], len(feed['assistedTitles']), flush=True)
    update.write_feed(feed, update.DATA)
