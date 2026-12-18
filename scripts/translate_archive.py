"""Upgrade and audit the complete bilingual archive, without re-dating the papers."""
import argparse
from concurrent.futures import ThreadPoolExecutor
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
                row.update(titleZh="", titleZhIssue="原题或术语表已更新")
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
            if not row.get(field+"Zh"):
                row.pop(field+"Engine", None)


def worklist(rows, field, version):
    out = []
    for row in rows:
        if not row.get(field) or row.get("language", "eng") not in ("", "en", "eng"):
            continue
        if field == "abstract" and not abstract_jobs.eligible(row):
            continue
        if title_quality.HAN.search(row[field]):
            continue
        if row.get(field+"Zh") and (not row.get(field+"ZhHash") or row.get(field+"Engine") == version):
            continue
        out.append(row)

    def order(row):
        # Unvisited rows first. Reserve a share for legacy translations in each batch.
        attempt = row.get(field+"NeuralAt", "")
        priority = 0
        if field == "title":
            priority = -min(8, len(list(title_quality.TERM_PATTERN.finditer(title_quality.normalize(row[field])))))
        return (attempt, priority)

    missing = sorted((r for r in out if not r.get(field+"Zh")), key=order)
    legacy = sorted((r for r in out if r.get(field+"Zh")), key=order)
    queue = []
    for i in range(max((len(missing)+2)//3, len(legacy))):
        queue.extend(missing[3*i:3*i+3])
        queue.extend(legacy[i:i+1])
    return queue


def sections(text):
    """Prefer paragraphs; split long blocks on sentence boundaries, never truncate."""
    for block in re.split(r"\n\s*\n", text.strip()):
        if not block.strip():
            continue
        if len(block) <= 1500:
            yield block
            continue
        current = ""
        for sentence in re.split(r"(?<=[.?!])\s+(?=[A-Z])", block):
            if current and len(current)+len(sentence) > 1150:
                yield current
                current = ""
            current = (current+" "+sentence).strip()
        if current:
            yield current


def generate(engine, field, text, retry):
    if field == "title":
        zh = engine(text, retry=retry).strip().rstrip("。.")
        return zh, title_quality.assess(text, zh)
    body = re.sub(r"^\s*abstract(?:\s+|:\s*)", "", text, flags=re.I)
    parts = []
    for section in sections(body):
        heading = abstract_quality.HEADINGS.get(section.strip().rstrip(":").lower())
        if heading is not None:
            parts.append(heading)
            continue
        zh = engine(section, retry=retry).strip()
        reason = abstract_quality.assess(section, zh)
        if reason:
            return "", reason
        parts.append(zh)
    result = "\n\n".join(parts)
    return result, (abstract_quality.assess(text, result) or
                    title_quality.term_issue(title_quality.normalize(text), title_quality.normalize(result)))


def process(engine, rows, field, seconds):
    version = engine.prompt.version
    key = field + "Zh"
    queue = worklist(rows, field, version)
    deadline = time.monotonic() + seconds
    stats = dict(added=0, upgraded=0, failed=0, errors=0, queued=len(queue))

    def one(row):
        issue = "译文未通过自动检查"
        try:
            for retry in ((True, False) if row.get(field+"NeuralAt") else (False, True)):
                try:
                    result, issue = generate(engine, field, row[field], retry)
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
        for i in range(0, len(queue), 4):
            if time.monotonic() >= deadline or stats["errors"] >= 8:
                break
            group = queue[i:i+4]
            for row, (result, reason) in zip(group, pool.map(one, group)):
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
                row[key] = clarify_groups(row, result) if field == "title" else result
                row[key+"Hash"] = translate.fingerprint(row, field)
                row[field+"Engine"] = version
                row.pop(key+"Issue", None)
                stats["queued"] -= 1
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
