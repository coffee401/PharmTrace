"""Fail closed on malformed snapshots. Print visible warnings for degraded services."""
from update import DATA, read_feed, sanitize
import sys


def check(path):
    feed = read_feed(path)
    if feed.get("mode") not in {"seed", "daily"} or not feed.get("papers"):
        raise ValueError("Missing index")
    rows = feed["papers"]
    for key in ("id", "doi", "pmid"):
        ids = [r[key] for r in rows if r[key]]
        if len(set(ids)) != len(ids):
            raise ValueError(f"Duplicate {key}")
    for r in rows:
        if sanitize(r) != r:
            raise ValueError(f"Invalid row: {r['id']}")
        if r["abstractZh"] and not r.get("abstract"):
            raise ValueError(f"Missing original: {r['id']}")
    for s in feed["sources"]:
        if s["status"] in ("partial", "error"):
            print("::warning::" + s["name"] + " 未完整更新，请查看网页的信源状态。")
    metrics = feed.get("metricRefresh") or {}
    if metrics.get("failed"):
        print(f"::warning::本期 JIF 核查有 {metrics['failed']} 个来源未通过，已保留原值或留空。")
    print(f"{len(rows)} articles; {sum(bool(x['titleZh']) for x in rows)} translated titles; "
          f"{sum(len(x['reports']) for x in rows)} verified media entries.")


if __name__ == "__main__":
    from pathlib import Path
    check(Path(sys.argv[1]) if len(sys.argv) > 1 else DATA)

