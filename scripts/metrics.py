"""Exact ISSN and title-to-ISSN resolution. Never estimate an impact factor."""
import re
from math import isfinite
from harvest import DAY, JOURNALS, plain, safe_url


def issn(value):
    digits = str(value or "").replace("-", "").strip().upper()
    if not re.fullmatch(r"\d{7}[\dX]", digits):
        return ""
    total = sum((8-i) * (10 if x=="X" else int(x)) for i,x in enumerate(digits))
    return digits[:4]+"-"+digits[4:] if total%11==0 else ""


def codes(info):
    return {n for n in [issn(info.get("issn")), *map(issn,info.get("aliases", []))] if n}


def apply_metrics(rows, entries):
    names, by_code = {}, {}
    for journal in JOURNALS + entries:
        identity = codes(journal)
        for name in (journal.get("journal"), journal.get("name"), journal.get("abbr")):
            if name:
                names.setdefault(plain(name), set()).update(identity)
    for entry in entries:
        pubcodes = codes(entry)
        if not issn(entry.get("issn")) or not safe_url(entry.get("url")):
            raise ValueError("Invalid JIF source or ISSN")
        if not entry.get("journal") or type(entry.get("year")) is not int or not 1990<=entry["year"]<DAY.year:
            raise ValueError("Missing journal or invalid JIF reference year")
        if type(entry.get("value")) not in (float, int) or not isfinite(entry["value"]) or not 0<=entry["value"]<1000:
            raise ValueError("Invalid JIF value")
        for code in pubcodes:
            by_code.setdefault(code, []).append(entry)
    conflicts = 0
    for p in rows:
        p.pop("jif", None)
        name_codes = names.get(plain(p["journal"]), set())
        listed = {issn(x) for x in p.get("issns", []) if issn(x)}
        if name_codes and listed and name_codes.isdisjoint(listed):
            conflicts += 1
            continue
        ids = listed or name_codes
        found = [metric for code in ids for metric in by_code.get(code, [])
                 if listed or metric.get("checkStatus")!="reference"]
        if not found:
            continue
        year = max(m["year"] for m in found)
        chosen = [m for m in found if m["year"]==year]
        if len({(m["value"],m["issn"]) for m in chosen}) != 1:
            conflicts += 1
            continue
        best = chosen[0]
        p["jif"] = dict(year=year, source=best.get("source","期刊官网"), value=best["value"],
                        issn=issn(best["issn"]), url=best["url"])
        for key in ("checkedAt","lastChangedAt"):
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+00:00",str(best.get(key,""))):
                p["jif"][key]=best[key]
        if best.get("checkStatus") in ("confirmed","retained","manual","reference"):
            p["jif"]["checkStatus"]=best["checkStatus"]
    if conflicts:
        print(f"{conflicts} conflicting journal identity/metric records; indicator omitted.")
    return conflicts

