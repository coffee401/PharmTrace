"""Rotate through English author abstracts without changing the discovery timestamp."""
import argparse
import re
import time

import translate
from abstract_quality import assess, clean_draft, translate_sections
from update import DATA, DERIVATIVE_LICENSES, read_feed, utc_stamp, write_feed


def eligible(row):
    return (row.get("abstract") and row.get("licenseUrl") in DERIVATIVE_LICENSES
            and not row.get("abstractOriginalOnly") and not row.get("abstractOriginalLookup")
            and row.get("language", "eng") in ("", "eng", "en")
            and not re.search(r"[\u4e00-\u9fff]{3}", row["abstract"]))


def fill(rows, seconds, factory=translate.Provider):
    stop = time.monotonic() + seconds
    stamp = utc_stamp()
    queue = []
    for row in rows:
        if not eligible(row):
            continue
        if row.get("abstractZh") and row.get("abstractZhHash"):
            row["abstractZh"] = clean_draft(row["abstract"], row["abstractZh"])
            problem = assess(row["abstract"], row["abstractZh"])
            if row["abstractZhHash"] not in (translate.fingerprint(row, "abstract"),
                                              translate.fingerprint(row, "abstract", translate.LEGACY_KEY)):
                problem = "原摘要或术语表已更新"
            if problem:
                row["abstractZh"] = ""
                row.pop("abstractZhHash", None)
                row["abstractZhIssue"] = problem
        if not row.get("abstractZh"):
            queue.append(row)
        else:
            row.pop("abstractZhIssue", None)
    queue.sort(key=lambda row: row.get("abstractTranslationAt", ""))
    done = attempts = 0
    engine = None
    for row in queue:
        if time.monotonic() >= stop:
            break
        try:
            if engine is None:
                engine = factory()
                if isinstance(engine, (translate.Provider, translate.Engine)):
                    engine.abstract = True
            src = row["abstract"]
            result = (translate_sections(engine, src) if row.get("abstractZhIssue")
                      else engine(src, title=True))
            result = clean_draft(src, result)
            issue = assess(src, result)
        except Exception:
            if engine is None or getattr(engine, "local", None) is False:
                break
            issue = "分段或术语还原未完成"
        attempts += 1
        row["abstractTranslationAt"] = stamp
        if issue:
            row["abstractZhIssue"] = issue
            continue
        row.pop("abstractZhIssue", None)
        row["abstractZh"] = result
        row["abstractZhHash"] = translate.fingerprint(row, "abstract")
        done += 1
    return dict(checkedAt=utc_stamp(), attempted=attempts, added=done, pending=len(queue)-done,
                translated=sum(bool(p.get("abstractZh")) for p in rows if eligible(p)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seconds", type=int, default=900)
    args = parser.parse_args()
    data = read_feed(DATA)
    data["abstractTranslation"] = fill(data["papers"], args.seconds)
    write_feed(data, DATA)
    print(data["abstractTranslation"])
