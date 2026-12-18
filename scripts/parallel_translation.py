"""Translate disjoint parts of a frozen publication snapshot, with one validated writer."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path

import abstract_jobs
import abstract_quality
import neural
import title_quality
import translate
from translate_archive import audit, engine_key, process, worklist
from update import DATA, read_feed, utc_stamp, write_feed

FIELDS = ("title", "abstract")


def dump(path, obj):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)


def plan(feed, prompt):
    queues = {f: [row["id"] for row in worklist(feed["papers"], f, prompt)] for f in FIELDS}
    # Pack small batches together. Parallel workers never process the same (id, field).
    n = min(4, max(math.ceil(len(queues["title"])/80), math.ceil(len(queues["abstract"])/14)))
    shards = [{f: [] for f in FIELDS} for _ in range(n)]
    for f, ids in queues.items():
        for i, key in enumerate(ids):
            shards[(i // 4) % n][f].append(key)
    return shards


def prepare():
    feed = read_feed(DATA)
    audit(feed)
    prompt = neural.Prompt()
    shards = plan(feed, prompt)
    write_feed(feed, DATA)
    dump(Path("plan.json"), dict(shards=shards, version=prompt.version,
                                 digest=hashlib.sha256(DATA.read_bytes()).hexdigest()))
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print("matrix="+json.dumps(list(range(len(shards)))), file=out)
    print(f"{len(shards)} workers scheduled")


def worker(feed, spec, slot, budgets):
    rows = {p["id"]: p for p in feed["papers"]}
    shard = spec["shards"][slot]
    patch = dict(digest=spec["digest"], slot=slot, fields={})
    path = Path(f"part-{slot}.json")
    with neural.local_server() as engine:
        for f, seconds in zip(FIELDS, budgets):
            queue = [rows[i] for i in shard[f]]
            before = {p["id"]: (p.get(f+"NeuralAt"), p.get(f+"Engine")) for p in queue}
            stats = process(engine, feed["papers"], f, seconds, queue=queue.copy())
            changes = {}
            for p in queue:
                stamp, version = before[p["id"]]
                if stamp == p.get(f+"NeuralAt") and version == p.get(f+"Engine"):
                    continue
                accepted = p.get(f+"Engine") == engine_key(engine.prompt, p, f) and p.get(f+"ZhHash") == translate.fingerprint(p, f)
                changes[p["id"]] = [translate.fingerprint(p, f), p[f+"Zh"] if accepted else ""]
            patch["fields"][f] = dict(changes=changes, errors=stats["errors"], elapsed=stats["elapsedSeconds"])
            dump(path, patch)  # Preserve completed titles even if the abstract worker fails.


def valid(f, src, result):
    if not isinstance(result, str) or not result or result != result.strip():
        return False
    if f == "title":
        return not title_quality.assess(src, result)
    return not (abstract_quality.assess(src, result) or
                title_quality.term_issue(title_quality.normalize(src), title_quality.normalize(result)))


def merge(feed, spec, patches, prompt):
    rows = {p["id"]: p for p in feed["papers"]}
    shards = spec["shards"]
    now = utc_stamp()
    summary = dict(model=neural.MODEL_NAME, checkedAt=now, version=prompt.version,
                   workers=len(shards), completed=0, status="ok")
    for f in FIELDS:
        summary[f] = dict(added=0, upgraded=0, failed=0, errors=0, attempted=0, elapsedSeconds=0)
    for slot, shard in enumerate(shards):
        patch = patches.get(slot, {})
        if patch.get("digest") != spec["digest"] or patch.get("slot") != slot:
            continue
        if all(f in patch["fields"] for f in FIELDS):
            summary["completed"] += 1
        for f in FIELDS:
            block = patch["fields"].get(f)
            if not block:
                continue
            stats = summary[f]
            stats["elapsedSeconds"] = max(stats["elapsedSeconds"], block["elapsed"])
            stats["errors"] += block["errors"]
            stats["attempted"] += block["errors"]
            key = f+"Zh"
            for identity in shard[f]:
                if identity not in block["changes"]:
                    continue
                p = rows[identity]
                fingerprint, zh = block["changes"][identity]
                stats["attempted"] += 1
                if (fingerprint != translate.fingerprint(p, f) or
                        (p.get(key) and not p.get(key+"Hash")) or
                        (f == "abstract" and not abstract_jobs.eligible(p))):
                    stats["errors"] += 1
                    continue
                p[f+"NeuralAt"] = now
                if not valid(f, p[f], zh):
                    stats["failed"] += 1
                    if not p.get(key):
                        p[key+"Issue"] = "译文未通过自动检查"
                    continue
                stats["upgraded" if p.get(key) else "added"] += 1
                p[key] = zh
                p[key+"Hash"] = fingerprint
                p[f+"Engine"] = engine_key(prompt, p, f)
                p.pop(key+"Issue", None)
    audit(feed)
    for f in FIELDS:
        queue = worklist(feed["papers"], f, prompt)
        summary[f]["queued"] = len(queue)
        summary[f]["missing"] = sum(not p.get(f+"Zh") for p in queue)
    if summary["completed"] < len(shards) or any(summary[f]["errors"] for f in FIELDS):
        summary["status"] = "partial" if summary["completed"] else "unavailable"
        print("::warning::Translation work incomplete. Unfinished items will be retried.")
    feed["neuralTranslation"] = summary
    feed["abstractTranslation"] = dict(checkedAt=now, added=summary["abstract"]["added"],
        translated=sum(bool(p.get("abstractZh")) for p in rows.values()),
        pending=sum(1 for p in rows.values() if abstract_jobs.eligible(p) and not p.get("abstractZh")))
    count = sum(summary[f][k] for f in FIELDS for k in ("added", "upgraded"))
    for source in feed.get("sources", []):
        if source["name"] == "英中翻译":
            source.update(count=count, status="ok" if summary["status"] == "ok" else "partial",
                          message=f"本轮新增或更新 {count} 项译文。未完成的任务下轮自动重试。")
            if count:
                source["lastSuccess"] = now
    print(json.dumps(summary, ensure_ascii=False))
    return summary


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task", choices=["prepare", "worker", "merge"])
    parser.add_argument("--slot", type=int)
    parser.add_argument("--profile", choices=["morning", "backlog", "quick"], default="morning")
    args = parser.parse_args()
    if args.task == "prepare":
        prepare()
        return
    spec = json.loads(Path("plan.json").read_text(encoding="utf-8"))
    if spec["digest"] != hashlib.sha256(DATA.read_bytes()).hexdigest() or spec["version"] != neural.Prompt().version:
        raise RuntimeError("Translation input does not match this snapshot")
    feed = read_feed(DATA)
    if args.task == "worker":
        budgets = {"quick": (85, 60), "morning": (540, 840), "backlog": (270, 1080)}
        worker(feed, spec, args.slot, budgets[args.profile])
        return
    patches = {}
    for slot in range(len(spec["shards"])):
        path = Path(f"parts/part-{slot}.json")
        if path.is_file():
            patches[slot] = json.loads(path.read_text(encoding="utf-8"))
    merge(feed, spec, patches, neural.Prompt())
    write_feed(feed, DATA)


if __name__ == "__main__":
    main()
