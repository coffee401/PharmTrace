"""Upgrade and audit the complete bilingual archive, without re-dating the papers."""
import argparse
from collections import deque
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait
from functools import lru_cache
import json
import re
import time

import abstract_jobs
import abstract_quality
import enrich
import neural
import title_quality
import translate
from update import DATA, read_feed, utc_stamp, write_feed


def clarify_groups(row, zh):
    """Disambiguate coordinated modifiers only with independent English evidence."""
    title = title_quality.normalize(row["title"])
    abstract = title_quality.normalize(row.get("abstract", ""))
    for a, b in re.findall(r"\b([a-z]+)- and ([a-z]+)-containing\b", title, re.I):
        if not re.search(r"\b"+re.escape(a)+r"\s+or\s+"+re.escape(b)+r"\b", abstract, re.I):
            continue
        left, right = [title_quality.PHARMA_TERMS.get(x.lower(), "").split("|")[0] for x in (a,b)]
        if left and right:
            pair = r"含有?\s*"+re.escape(left)+r"\s*[和与及]\s*"+re.escape(right)+r"的"
            zh = re.sub(pair, "分别含"+left+"或"+right+"的 ", zh)
    if re.match(r"Compatibility of .+ and .+ with ", title, re.I):
        zh = re.sub(r"^([^与，。]{1,18})与([^与，。]{1,18})与分别含", r"\1和\2与分别含", zh)
    return zh


def audit(feed):
    """Recheck legacy machine output even on a cache hit or an engine outage."""
    rows = feed["papers"]
    feed["pharmaTerms"] = title_quality.PHARMA_TERMS
    for row in rows:
        if row.get("titleZhHash") and row.get("titleZh"):
            row["titleZh"] = clarify_groups(row, row["titleZh"])
            if row["titleZhHash"] not in (translate.fingerprint(row, "title"),
                                           translate.fingerprint(row, "title", translate.LEGACY_KEY)):
                row.update(titleZh="", titleZhIssue="原题已更新")
                row.pop("titleZhHash", None)
        if row.get("abstractZhHash") and row.get("abstractZh") and abstract_jobs.eligible(row):
            problem = title_quality.term_issue(title_quality.normalize(row["abstract"]),
                                               title_quality.normalize(row["abstractZh"]))
            if problem:
                row.update(abstractZh="", abstractZhIssue=problem)
                row.pop("abstractZhHash", None)
    abstract_jobs.fill(rows, 0)
    enrich.title_status(feed)
    for row in rows:
        for field in ("title", "abstract"):
            old = row.get(field+"Engine", "")
            if not row.get(field+"Zh"):
                row.pop(field+"Engine", None)
            elif (old and row.get(field+"ZhHash") and row.get(field)
                  and current_prompt().compatible(old, row[field]) and not cues_for(row, field)):
                row[field+"Engine"] = engine_key(current_prompt(), row, field)


@lru_cache(maxsize=1)
def current_prompt():
    return neural.Prompt()


def cues_for(row, field):
    if field == "title" and abstract_jobs.eligible(row):
        return neural.title_cues(row[field], row["abstract"])
    return ()


def engine_key(prompt, row, field):
    if hasattr(prompt, "signature"):
        return prompt.signature(row[field], cues_for(row, field))
    return getattr(prompt, "version", prompt)


def worklist(rows, field, version):
    """Serve newly discovered papers first without starving retries or history."""
    prompt = current_prompt() if version == neural.PROMPT_VERSION else version
    seen = max((r.get("firstSeen", "") for r in rows), default="")
    fresh, history, upgrade, retry = [], [], [], []
    for row in rows:
        if not row.get(field) or row.get("language", "eng") not in ("", "en", "eng"):
            continue
        if field == "abstract" and not abstract_jobs.eligible(row):
            continue
        if title_quality.HAN.search(row[field]):
            continue
        if row.get(field+"Zh"):
            if not row.get(field+"ZhHash"):  # Editorial translation.
                continue
            if row.get(field+"Engine") and row[field+"Engine"] == engine_key(prompt, row, field):
                continue
            upgrade.append(row)
        elif row.get(field+"NeuralAt"):
            retry.append(row)
        elif row.get("firstSeen", "") == seen:
            fresh.append(row)
        else:
            history.append(row)

    def priority(row):
        # New publication first, then relevant subject matter, then stable ID.
        terms = 0
        if field == "title":
            terms = sum(1 for _ in title_quality.TERM_PATTERN.finditer(title_quality.normalize(row[field])))
        return (row.get("date", ""), min(8, terms), row.get("id", ""))

    fresh = deque(sorted(fresh, key=priority, reverse=True))
    history = deque(sorted(history, key=lambda r: r.get("firstSeen", "")))
    upgrade = deque(sorted(upgrade, key=lambda r: r.get(field+"NeuralAt", "")))
    retry = deque(sorted(retry, key=lambda r: r[field+"NeuralAt"]))
    queue = []
    # Seven positions rotate priorities across 2 or 4 strided workers.
    # Vacant slots go to missing texts before upgrades and repeat attempts.
    slots = (fresh, fresh, history, fresh, upgrade, fresh, retry)
    while fresh or history or upgrade or retry:
        slot = slots[len(queue) % len(slots)]
        queue.append((slot or fresh or history or upgrade or retry).popleft())
    return queue


def sections(text, *, retry=False):
    """Prefer paragraphs; split long blocks on sentence boundaries, never truncate."""
    for block in re.split(r"\n\s*\n", text.strip()):
        if not block.strip():
            continue
        if len(block) <= (720 if retry else 1500):
            yield block
            continue
        current = ""
        for sentence in re.split(r"(?<=[.?!])\s+(?=[A-Z])", block):
            if current and len(current)+len(sentence) > (600 if retry else 1150):
                yield current
                current = ""
            current = (current+" "+sentence).strip()
        if current:
            yield current


def restore_title_codes(title, zh, cues):
    """Reattach an author-defined acronym only at its unique translated expansion."""
    for key, (full, translated) in neural.ACRONYMS.items():
        if key + " 指" + translated not in cues or translated not in zh:
            continue
        codes = re.findall(r"\b"+key+r"s?\b", title)
        if (len(codes) == 1 and key not in zh and zh.count(translated) == 1
                and not re.search(r"\b(?:"+full+r")\b", title, re.I)):
            zh = zh.replace(translated, translated+"（"+codes[0]+"）")
    return zh


def generate(engine, field, text, retry, *, cues=(), deadline=float("inf")):
    if field == "title":
        options = {"cues": cues} if cues else {}
        zh = engine(text, retry=retry, **options).strip().rstrip("。.")
        zh = restore_title_codes(text, zh, cues)
        return zh, title_quality.assess(text, zh)
    body = re.sub(r"^\s*abstract(?:\s+|:\s*)", "", text, flags=re.I)
    parts = []
    for section in sections(body, retry=retry):
        heading = abstract_quality.HEADINGS.get(section.strip().rstrip(":").lower())
        if heading is not None:
            parts.append(heading)
            continue
        # Avoid starting a long chain of new sections after the deadline.
        if parts and time.monotonic() > deadline + 45:
            return "", "摘要分段待重试"
        for alternate in (retry, not retry):
            zh = abstract_quality.clean_draft(section, engine(section, retry=alternate).strip())
            reason = abstract_quality.assess(section, zh) or title_quality.term_issue(
                title_quality.normalize(section), title_quality.normalize(zh))
            # Retry only the rejected section. Never publish a partial abstract.
            if not reason or time.monotonic() >= deadline:
                break
        if reason:
            return "", reason
        parts.append(zh)
    result = "\n\n".join(parts)
    return result, (abstract_quality.assess(text, result) or
                    title_quality.term_issue(title_quality.normalize(text), title_quality.normalize(result)))


def process(engine, rows, field, seconds, *, queue=None):
    """Keep four llama.cpp slots occupied until the budget is exhausted.

    Workers read inputs only. The coordinator applies successful results as
    they finish, so a long abstract never blocks the next available slot.
    """
    key = field + "Zh"
    if queue is None:
        queue = worklist(rows, field, engine.prompt)
    started = time.monotonic()
    deadline = started + seconds
    stats = dict(added=0, upgraded=0, failed=0, errors=0, queued=len(queue), attempted=0)

    def one(row):
        issue = "译文未通过自动检查"
        try:
            cues = cues_for(row, field)
            for retry in ((True, False) if row.get(field+"NeuralAt") else (False, True)):
                try:
                    result, issue = generate(engine, field, row[field], retry, cues=cues, deadline=deadline)
                    if not issue and field == "title":
                        result = clarify_groups(row, result)
                        issue = title_quality.assess(row[field], result)
                except ValueError:
                    issue = "模型返回不完整"
                if not issue:
                    return result, ""
                if field == "abstract" or time.monotonic() >= deadline:
                    break
            return "", issue
        except (OSError, KeyError, TypeError, IndexError):
            return "", None

    with ThreadPoolExecutor(max_workers=4) as pool:
        pending = {}
        while pending or stats["attempted"] < len(queue):
            while (len(pending) < 4 and stats["attempted"] < len(queue)
                   and time.monotonic() < deadline and stats["errors"] < 8):
                row = queue[stats["attempted"]]
                pending[pool.submit(one, row)] = row
                stats["attempted"] += 1
            if not pending:
                break
            finished, _ = wait(pending, return_when=FIRST_COMPLETED)
            for task in finished:
                row = pending.pop(task)
                result, reason = task.result()
                if reason is None:
                    stats["errors"] += 1
                    continue
                row[field+"NeuralAt"] = utc_stamp()
                if reason:
                    stats["failed"] += 1
                    if not row.get(key):
                        row[key+"Issue"] = reason
                    continue
                stats["upgraded" if row.get(key) else "added"] += 1
                row[key] = result
                row[key+"Hash"] = translate.fingerprint(row, field)
                row[field+"Engine"] = engine_key(engine.prompt, row, field)
                row.pop(key+"Issue", None)
                stats["queued"] -= 1
    stats["elapsedSeconds"] = round(time.monotonic() - started, 2)
    print(field, stats, flush=True)
    return stats


def run(feed, titles, abstracts, audit_only=False):
    audit(feed)
    rows = feed["papers"]
    stats = dict(model=neural.MODEL_NAME, status="audit" if audit_only else "ok")
    if not audit_only:
        try:
            with neural.local_server() as worker:
                stats["version"] = worker.prompt.version
                for field, seconds in (("title", titles), ("abstract", abstracts)):
                    stats[field] = process(worker, rows, field, seconds)
                    if stats[field]["errors"]:
                        stats["status"] = "partial"
        except Exception as exc:
            stats["status"] = "unavailable"
            print(f"::warning::Automatic translation is temporarily unavailable ({type(exc).__name__}). Retrying on the next run.")
    stats["checkedAt"] = utc_stamp()
    if not audit_only:
        feed["neuralTranslation"] = stats
    previous = feed.get("abstractTranslation") or {}
    feed["abstractTranslation"] = dict(checkedAt=previous.get("checkedAt", stats["checkedAt"]) if audit_only else stats["checkedAt"],
        added=previous.get("added", 0) if audit_only else stats.get("abstract", {}).get("added", 0),
        translated=sum(bool(r.get("abstractZh")) for r in rows),
        pending=sum(1 for r in rows if abstract_jobs.eligible(r) and not r.get("abstractZh")))
    enrich.title_status(feed)
    for source in feed.get("sources", []):
        if source["name"] == "英中翻译" and not audit_only:
            count = sum(stats.get(f, {}).get(k, 0) for f in ("title", "abstract") for k in ("added", "upgraded"))
            source.update(count=count, status="partial" if stats["status"] != "ok" or
                          any(stats[f]["queued"] for f in ("title","abstract")) else "ok",
                          message=f"本轮新增或更新 {count} 项译文，未完成的任务自动重试。")
            if count:
                source["lastSuccess"] = stats["checkedAt"]
    return stats


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--titles", type=int, default=600)
    parser.add_argument("--abstracts", type=int, default=900)
    parser.add_argument("--audit-only", action="store_true")
    parser.add_argument("--require-model", action="store_true")
    args = parser.parse_args()
    data = read_feed(DATA)
    info = run(data, args.titles, args.abstracts, args.audit_only)
    print(json.dumps(info, ensure_ascii=False))
    if args.require_model and (info["status"] != "ok" or not info.get("title")):
        raise RuntimeError("Translation worker is not healthy")
    write_feed(data, DATA)
