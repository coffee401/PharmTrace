"""Supplement publisher metrics with an explicitly labelled annual reference.
Only keep journal facts used by the site. Never replace a publisher value for
the same year, derive numbers, or match ambiguous/missing identifiers.
"""
import argparse
import csv
from datetime import datetime, timezone
import hashlib
import io
import re
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen
from urllib.error import HTTPError

from metrics import apply_metrics, codes, issn
from update import DATA, config, read_feed, write_feed

REPO = "hitfyd/ShowJCR"
LABEL = "ShowJCR 年度参考表"
PATH = quote("中科院分区表及JCR原始数据文件/")
MAX_BYTES = 9_000_000


def address(year, web=False):
    base = f"github.com/{REPO}/blob" if web else f"raw.githubusercontent.com/{REPO}"
    return f"https://{base}/master/{PATH}JCR{year}-UTF8.csv"


def parse(raw, year):
    source = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    field = f"IF({year})"
    if not {"Journal", "ISSN", "EISSN", field}.issubset(source.fieldnames or ()):
        raise ValueError("Wrong reference year or columns")
    rows = []
    for r in source:
        ids = list(dict.fromkeys(x for x in (issn(r["ISSN"]), issn(r["EISSN"])) if x))
        value = (r[field] or "").strip()
        name = (r["Journal"] or "").strip()
        if not ids or not name or len(name)>500 or not re.fullmatch(r"\d{1,3}(?:\.\d)?",value):
            continue
        rows.append(dict(journal=name,issn=ids[0],aliases=ids[1:],value=float(value),year=year,
                         source=LABEL,url=address(year,True),checkStatus="reference"))
    return rows


def select(rows, wanted, official, prior):
    reserved = {i:r for r in official for i in codes(r)}
    indexed = {}
    conflicts = set()
    for r in rows:
        if not codes(r)&wanted:
            continue
        for code in codes(r):
            other = indexed.get(code)
            if other and other != r:
                conflicts.update(codes(other)|codes(r))
            indexed[code] = r
    kept, overrides = [],set()
    seen = set()
    for r in [*indexed.values(), *prior]:
        keys = codes(r)
        if not keys&wanted or keys&(conflicts|seen):
            continue
        authorities = [reserved[i] for i in keys if i in reserved]
        if authorities and max(a["year"] for a in authorities)>=r["year"]:
            if any(a["year"]==r["year"] and a["value"]!=r["value"] for a in authorities):
                overrides.add(r["issn"])
            continue
        kept.append(r)
        seen.update(keys)
    return kept, len(overrides),len(conflicts)


def download(year):
    with urlopen(address(year), timeout=30) as response:
        data = response.read(MAX_BYTES+1)
    if len(data)>MAX_BYTES:
        raise ValueError("Oversize reference")
    return data


def supplement(feed, official, fetch=download):
    now = datetime.now(timezone.utc)
    wanted = {issn(i) for p in feed["papers"] for i in p.get("issns", []) if issn(i)}
    wanted.update(i for r in feed["catalog"]["journals"] for i in codes(r))
    previous = feed.get("annualCheck",{})
    prior = [r for r in feed.get("metricIndex",[]) if r.get("checkStatus")=="reference"]
    minimum = max(2025, previous.get("year",2025))
    newest = max(minimum,now.year-(1 if now.month>=6 else 2))
    check = dict(previous,attemptedAt=now.isoformat(timespec="seconds"),status="retained")
    entries = []
    for year in range(newest, minimum-1, -1):
        try:
            raw = fetch(year)
            rows = parse(raw,year)
            if not 18000 <= len(rows) <= 50000:
                raise ValueError("Incomplete table")
            bycode = {i:r for r in rows for i in codes(r)}
            overlap = [r for r in official if r["year"]==year and r["issn"] in bycode]
            if len(overlap)>=10 and sum(r["value"]==bycode[r["issn"]]["value"] for r in overlap)<.80*len(overlap):
                raise ValueError("Reference and same-year publisher data diverge")
            if sum(i in bycode for i in wanted)<.60*len(wanted):
                raise ValueError("Unexpected ISSN coverage loss")
            entries = rows
            check.update(year=year,status="ok",checkedAt=check["attemptedAt"],digest=hashlib.sha256(raw).hexdigest())
            break
        except (OSError,ValueError,TypeError,csv.Error,HTTPError) as exc:
            print("Annual reference unavailable", year, type(exc).__name__,flush=True)
    ref,overrides,ambiguous = select(entries,wanted,official,prior)
    if not entries:
        print("::warning::年度期刊参考表未刷新，使用上一次匹配结果。")
    check.update(references=len(ref),publisherPriority=overrides,ambiguousCodes=ambiguous)
    feed["annualCheck"] = check
    replaced = {i for r in ref for i in codes(r)}
    feed["metricIndex"] = [r for r in official if not codes(r)&replaced] + ref
    apply_metrics(feed["papers"], feed["metricIndex"])
    print("JIF",check,"papers",sum(bool(p.get("jif")) for p in feed["papers"]),flush=True)


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--csv",type=Path)
    args=cli.parse_args()
    feed=read_feed(DATA)
    supplement(feed,config("metrics"),(lambda year:args.csv.read_bytes()) if args.csv else download)
    write_feed(feed,DATA)
