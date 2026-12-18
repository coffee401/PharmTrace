"""Rebuild the curated sample (--seed) or update the durable daily feed (default)."""
import argparse
import json
from pathlib import Path
import time
import harvest
from datetime import datetime, timedelta, timezone
import hashlib
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from harvest import ROOT, DAY, TODAY, TOPICS, doi_id, doi_link, pm_link, safe_url, ymd, plain, pubmed, crossref
from translate import translate
from metrics import apply_metrics
from guides import apply as auto_guides, clean_guide

PREFIX = "window.UMBRELLA_FEED = "
DATA = ROOT / "data" / "feed.js"
DERIVATIVE_LICENSES = {
    "https://creativecommons.org/licenses/by/4.0/",
    "https://creativecommons.org/publicdomain/zero/1.0/",
}
# The default pack may be deployed to a GitHub site serving other audiences.
# An NC licence is never permission to put a literal abstract in that shared
# pack. Its vetted pointer (not copyrighted text) enables explicit personal reading.
ORIGINAL_ONLY_LICENSES = {"https://creativecommons.org/licenses/by-nd/4.0/"}
PERSONAL_ORIGINAL_LICENSE = "https://creativecommons.org/licenses/by-nc-nd/4.0/"
DISCOVERY_ORDER = ("PubMed", "Crossref", "人工补录")


def clean_original_lookup(row):
    data = row.get("abstractOriginalLookup")
    if not isinstance(data, dict) or data.get("licenseUrl") != PERSONAL_ORIGINAL_LICENSE:
        return None
    pmid = str(data.get("pmid",""))
    if not re.fullmatch(r"[1-9][0-9]{0,9}", pmid) or row.get("pmid") != pmid:
        return None
    proof = safe_url(data.get("licenseProof"))
    opened = safe_url(data.get("sourceUrl"))
    attribution = str(data.get("attribution") or "").strip()
    if not (proof and opened and urlsplit(opened).hostname=="pubmed.ncbi.nlm.nih.gov"
            and urlsplit(opened).path=="/"+pmid+"/" and not urlsplit(opened).query
            and urlsplit(opened).fragment in ("","abstract") and 8 <= len(attribution) <= 400):
        return None
    return dict(pmid=pmid,licenseUrl=PERSONAL_ORIGINAL_LICENSE,licenseProof=proof,
                sourceUrl=opened,attribution=attribution)



def read_feed(path):
    if not path.exists():
        return {}
    body = path.read_text(encoding="utf-8").strip()
    if not (body.startswith(PREFIX) and body.endswith(";")):
        raise ValueError("Unrecognized feed. Restore the previous data/feed.js from Git before refreshing.")
    return json.loads(body[len(PREFIX):-1])


def write_feed(feed, path):
    # JSON only. Escape markup even when the same payload is embedded in offline HTML.
    data = json.dumps(feed, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    for sym in ("<", ">", "&", "\u2028", "\u2029"):
        data = data.replace(sym, "\\u%04x" % ord(sym))
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(PREFIX + data + ";\n", encoding="utf-8")
    if read_feed(tmp) != feed:
        raise ValueError("Feed round-trip failed.")
    if tmp.stat().st_size > 85000000:
        raise ValueError("Feed exceeds 85 MB. Archive a dated snapshot before splitting it up.")
    tmp.replace(path)


TRACKING = {"fbclid", "gclid", "dclid", "msclkid", "mc_cid", "mc_eid", "_hsenc", "_hsmi"}
REPORT_KIND = {"原发", "转载", "机构通报", "出版方推介", "转述", "仅核关联", "未判定"}


def report_url_key(link):
    # Keep identity parameters (in particular WeChat __biz, mid, idx and sn).
    # Remove clear marketing parameters and section anchors only for de-duplication;
    # the verified click-through URL is never silently rewritten.
    p = urlsplit(link)
    try:
        query = sorted((k,v) for k,v in parse_qsl(p.query, keep_blank_values=True, max_num_fields=80)
                       if k.casefold() not in TRACKING and not k.casefold().startswith("utm_"))
        return urlunsplit((p.scheme, p.netloc.lower(), p.path or "/", urlencode(query), ""))
    except ValueError:
        return link


def unique_links(items, coverage=False):
    result = {}
    for source in items:
        url = safe_url(source.get("url"))
        if not url or not source.get("name"):
            continue
        name = str(source["name"]).strip()
        item = dict(name=name, url=url)
        if coverage:
            item.update(title=str(source.get("title", "")), date=ymd(source.get("date")))
            kind = source.get("kind")
            if kind in REPORT_KIND:
                item["kind"] = kind
            group = str(source.get("originKey") or "")
            if re.fullmatch(r"[a-z0-9][a-z0-9._:-]{0,99}",group):
                item["originKey"] = group
            proof = safe_url(source.get("proof"))
            if proof:
                item["proof"] = proof
            key = report_url_key(url)
            prior = result.get(key)
            if prior:
                # Complement older evidence, but keep the displayed verified URL
                # and never promote a conflict to independent original reporting.
                item = dict(prior, **{k: v for k,v in item.items() if v and k != "url"})
                if prior.get("originKey") and source.get("originKey") and item["originKey"] != prior["originKey"]:
                    item.pop("originKey", None)
                    item["kind"] = "未判定"
            result[key] = item
        else:
            result[url] = item
    return list(result.values())


def fallback_key(r):
    # A title match alone is not an identity. No lossy fuzzy merge.
    title, journal, authors = plain(r["title"]), plain(r["journal"]), r["authors"]
    if len(title) < 35 or not journal or not authors:
        return ""
    return "|".join([title, journal, plain(authors[0]), r["date"]])


def aware_instant(value):
    # Explicit minute and timezone only; never accept date-only midnight placeholders.
    stamp = str(value or "")
    zone = re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-](\d{2}):(\d{2}))", stamp)
    if not zone:
        return None
    if zone[1] and (int(zone[1])>14 or int(zone[2])>59 or (int(zone[1])==14 and int(zone[2])!=0)):
        return None
    try:
        instant = datetime.fromisoformat(stamp)
        if instant.year < 1800 or instant.astimezone(harvest.HERE).date()>DAY:
            return None
        return instant
    except (ValueError, OverflowError):
        return None


def sanitize(row):
    r = dict(row)
    for key in ("journal", "title", "titleZh", "abstract", "abstractZh", "abstractRights",
                "note", "type", "dateType", "pmid", "language"):
        r[key] = str(r.get(key) or "").strip()
    r["authors"] = [str(name) for name in r.get("authors", []) if str(name).strip()]
    r["doi"] = doi_id(r.get("doi"))
    if not r["pmid"].isdigit():
        r["pmid"] = ""
    r["url"] = (safe_url(r.get("url")) or (doi_link(r["doi"]) if r["doi"] else "") or
                (pm_link(r["pmid"]) if r["pmid"] else ""))
    r["oaUrl"] = safe_url(r.get("oaUrl"))
    r["abstractUrl"] = safe_url(r.get("abstractUrl"))
    r["noteSourceUrl"] = safe_url(r.get("noteSourceUrl")) if r["note"] else ""
    r["date"] = ymd(r.get("date"))
    r["firstSeen"] = ymd(r.get("firstSeen")) or TODAY
    r["dateType"] = r["dateType"] or "出版日期"
    indexed = aware_instant(r.get("firstSeenAt"))
    r["firstSeenAt"] = (indexed.isoformat(timespec="seconds") if indexed and
                        str(indexed.astimezone(harvest.HERE).date())==r["firstSeen"] else "")
    online = aware_instant(r.get("publishedAt"))
    source = safe_url(r.get("publishedAtSource"))
    primary_host = urlsplit(source).hostname if source else ""
    primary = bool(primary_host) and not any(primary_host==host or primary_host.endswith("."+host) for host in (
        "crossref.org", "doi.org", "ncbi.nlm.nih.gov", "europepmc.org",
    ))
    real_time = (online and primary and r["dateType"]=="在线发表" and
                 r.get("publishedAtType")=="publisher-online" and
                 r.get("publishedAtPrecision")=="minute" and
                 (online.hour or online.minute or online.second) and
                 r["date"] in (str(online.date()),str(online.astimezone(harvest.HERE).date())))
    r["publishedAt"] = online.isoformat(timespec="seconds") if real_time else ""
    r["publishedAtSource"] = source if real_time else ""
    r["publishedAtType"] = "publisher-online" if real_time else ""
    r["publishedAtPrecision"] = "minute" if real_time else ""
    r["sources"] = unique_links(r.get("sources", []))
    remembered = r.get("discovery", [])
    flags = ({f for f in remembered if isinstance(f,str)} if isinstance(remembered,list) else set())
    flags.update(o["name"] for o in r["sources"] if o["name"] in ("PubMed","Crossref"))
    r["discovery"] = [name for name in DISCOVERY_ORDER if name in flags]
    info = harvest.journal_info(r["journal"],[x for x in r.get("issns",[]) if isinstance(x,str)])
    r["journalAbbrev"] = info.get("abbr","") if info else ""
    r["journalIssns"] = (list(dict.fromkeys([info["issn"]]+info.get("aliases",[]))) if info else
                         list(dict.fromkeys(x for x in r.get("issns",[]) if isinstance(x,str) and re.fullmatch(r"\d{4}-[0-9Xx]{4}",x))))
    lookup = clean_original_lookup(r)
    r.pop("abstractOriginalLookup",None)
    if lookup:
        r["abstractOriginalLookup"] = lookup
    r["reports"] = unique_links(r.get("reports", []), True)
    r["topics"] = [t for t in dict.fromkeys(r.get("topics", [])) if t in TOPICS]
    r["abstractRights"] = r["abstractRights"] or r.get("rights", "")
    r["rights"] = r["abstractRights"]
    r["licenseUrl"] = safe_url(r.get("licenseUrl"))
    r["abstractLicenseProof"] = safe_url(r.get("abstractLicenseProof"))
    r["abstractOriginalOnly"] = r.get("abstractOriginalOnly") is True
    base = (bool(r["authors"]) and bool(r["abstract"]) and
            1 <= len(r["abstract"]) <= 9000 and bool(r["abstractRights"]))
    rights = r["licenseUrl"]
    original_only = (base and r["abstractOriginalOnly"] and rights in ORIGINAL_ONLY_LICENSES
                     and r["abstractLicenseProof"] and r["abstractUrl"])
    derivative = base and not r["abstractOriginalOnly"] and rights in DERIVATIVE_LICENSES
    if not (original_only or derivative):
        for k in ("abstract", "abstractZh", "abstractRights", "licenseUrl", "rights", "abstractLicenseProof"):
            r[k] = ""
        r["abstractOriginalOnly"] = False
    if original_only or not derivative:
        # Discard stale/corrupt translated fields as soon as we see them, also
        # when loading the previous index; only the authored original can remain.
        r["abstractZh"] = ""
        r.pop("abstractZhHash", None)
        r.pop("abstractMachine", None)

    if not all(r[x] for x in ("title", "journal", "url", "date", "topics")):
        return None
    if not (r["doi"] or r["pmid"] or fallback_key(r)):
        return None
    guide = clean_guide(r, r.pop("autoGuide", None))
    if guide:
        r["autoGuide"] = guide
    return r


class Catalog:
    def __init__(self):
        self.records, self.dois, self.pmids, self.titles = {}, {}, {}, {}
        self.clashes = 0

    def add(self, row, curated=False):
        r = sanitize(row)
        if not r:
            return False
        doi, pmid = r["doi"], r["pmid"]
        if curated and "人工补录" not in r["discovery"]:
            r["discovery"].append("人工补录")
        exact = {i for i in (self.dois.get(doi), self.pmids.get(pmid)) if i}
        if len(exact) > 1:
            # Conflicting strong IDs need review rather than a destructive merge.
            self.clashes += 1
            return False
        key = fallback_key(r)
        target = next(iter(exact), None)
        if not target and key:
            choices = self.titles.get(key, set())
            if len(choices) == 1:
                candidate = self.records[next(iter(choices))]
                if not any(candidate[k] and r[k] and candidate[k] != r[k] for k in ("doi", "pmid")):
                    target = candidate["id"]
        if target:
            old = self.records[target]
            if any(old[k] and r[k] and old[k] != r[k] for k in ("doi", "pmid")):
                self.clashes += 1
                return False
            # Preserve the browser's saved identity and first appearance.
            combined = dict(old)
            if curated:
                combined.update({k: v for k, v in r.items() if v and k not in ("id", "firstSeen", "firstSeenAt")})
            for k in ("doi", "pmid", "oaUrl", "type", "authors", "language"):
                combined[k] = combined.get(k) or r[k]
            if r["abstract"] and (curated or not old.get("abstract")):
                for k in ("abstract", "abstractRights", "rights", "licenseUrl",
                          "abstractOriginalOnly", "abstractLicenseProof"):
                    combined[k] = r[k]
                combined["abstractUrl"] = r["abstractUrl"] or r["url"]
                # Use a cached translation only with the exact permitted original.
                if (r["abstractOriginalOnly"] or r["abstractZh"] or old.get("abstract") != r["abstract"]
                        or old.get("licenseUrl") != r["licenseUrl"]):
                    combined["abstractZh"] = r["abstractZh"]
                    combined.pop("abstractZhHash", None)
                    if r["abstractZh"] and r.get("abstractZhHash"):
                        combined["abstractZhHash"] = r["abstractZhHash"]
                if r["abstractOriginalOnly"]:
                    combined.pop("abstractMachine", None)
                    combined.pop("autoGuide", None)
            elif not combined.get("abstractUrl") and r["abstractUrl"]:
                combined["abstractUrl"] = r["abstractUrl"]

            rank = {"在线发表": 0, "出版日期": 1, "刊期": 2}
            def order(a):
                return rank.get(a["dateType"], 3), a["date"]
            if not curated and order(r) < order(old):
                combined.update(date=r["date"], dateType=r["dateType"])
            if old.get("issns") or r.get("issns"):
                combined["issns"] = list(dict.fromkeys(old.get("issns", []) + r.get("issns", [])))
            combined["topics"] = list(dict.fromkeys(old["topics"] + r["topics"]))
            if not curated and r.get("scope")=="专题" and old.get("scope")=="观察" and not old.get("note"):
                combined.update(scope="专题",scopeReason="")
                combined.pop("topicOrigin",None)
            combined["sources"] = unique_links(old["sources"] + r["sources"])
            combined["discovery"] = [k for k in DISCOVERY_ORDER if k in (old["discovery"]+r["discovery"])]
            combined["reports"] = unique_links(old["reports"] + r["reports"], True)
            combined = sanitize(combined)
            if not combined:
                self.clashes += 1
                return False
            r = combined
        else:
            new = ("doi:" + doi if doi else ("pmid:" + pmid if pmid else
                   "title:" + hashlib.sha256(key.encode()).hexdigest()[:20]))
            r["id"] = r.get("id") or new
            target = r["id"]
            if target in self.records:
                self.clashes += 1
                return False
        self.records[target] = r
        if r["doi"]:
            self.dois[r["doi"]] = target
        if r["pmid"]:
            self.pmids[r["pmid"]] = target
        if key:
            self.titles.setdefault(key, set()).add(target)
        return True

    def report(self, story):
        key = self.dois.get(doi_id(story["doi"]))
        if not key:
            return False
        record = self.records[key]
        record["reports"] = unique_links([*record["reports"], story], True)
        return True

    def rows(self):
        return sorted(self.records.values(), key=lambda r: (r["date"], len(r["reports"]), r["title"]), reverse=True)


def config(name):
    return json.loads((ROOT / "config" / (name+".json")).read_text(encoding="utf-8"))


def utc_stamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def supplement_abstracts(papers):
    """Run before translation. A failing service cannot discard earlier results."""
    import abstracts
    import crossref_abstracts

    stats = {}
    original_count = sum(bool(p.get('abstract')) for p in papers)
    # Retry unvisited records first. Rotate the Crossref queue separately from PMC.
    due = [p for p in papers if not p.get('abstract') and p.get('doi') and
           not p.get('abstractOriginalLookup') and not p.get('abstractOriginalOnly')]
    due.sort(key=lambda p: p.get('crossrefAbstractAttempt', ''))
    for name, run, records, seconds in (
            ('crossref', crossref_abstracts.enrich, due, 105),
            ('databases', abstracts.enrich, papers, 150)):
        try:
            result = run(records, budget=seconds)
            stats[name] = result
        except Exception as exc:
            stats[name] = dict(error=type(exc).__name__, failed=1, remaining=0)
    stats['added'] = sum(bool(p.get('abstract')) for p in papers) - original_count
    stats['checkedAt'] = utc_stamp()
    return stats


def run(path, seed=False, days=4, skip_translation=False, limit=9600, translators_budget=540, with_news=False, with_abstracts=False):
    before = {} if seed else read_feed(path)
    previous = {s["name"]: s for s in before.get("sources", [])}
    cat = Catalog()
    # Human-selected examples are factual and may be updated in a PR.
    # Optional English-only abstracts are accompanied by publisher evidence.
    allowed_original_keys = {"abstract", "abstractOriginalOnly", "abstractRights",
                             "licenseUrl", "abstractLicenseProof", "abstractUrl", "oaUrl"}
    audited_originals = config("original-abstracts")
    for d, original in audited_originals.items():
        if (doi_id(d) != d or set(original) - allowed_original_keys or
                original.get("abstractOriginalOnly") is not True or
                original.get("licenseUrl") not in ORIGINAL_ONLY_LICENSES):
            raise ValueError("Non-audited original-only abstract refused: " + d)
    original_lookups = config("original-abstract-lookups")
    for row in before.get("papers", []):
        row = dict(row)
        doi=doi_id(row.get("doi"))
        prior_original=row.get("abstractOriginalOnly") or row.get("licenseUrl")==PERSONAL_ORIGINAL_LICENSE
        if prior_original and (doi not in audited_originals or
                               any(row.get(k)!=v for k,v in audited_originals[doi].items())):
            for key in allowed_original_keys - {"abstractUrl","oaUrl"}:
                row.pop(key,None)
            for key in ("rights","abstractZh","abstractZhHash","autoGuide","abstractMachine"):
                row.pop(key,None)
        if row.get("abstractOriginalLookup") != original_lookups.get(doi):
            row.pop("abstractOriginalLookup",None)
        if not cat.add(row):
            raise ValueError(f"Previous record failed validation: {row.get('id')}")
    for row in config("curated") + config("extra") + config("recent"):
        k=doi_id(row.get("doi"))
        exact = audited_originals.get(k)
        if exact:
            row.update(exact)
        if k in original_lookups:
            row["abstractOriginalLookup"]=original_lookups[k]
            if not clean_original_lookup(row):
                raise ValueError("Personal lookup missing verified source for "+k)
        harvest.assess_scope(row, row.get('abstract',''), curated=True)
        if not cat.add(row, curated=True):
            raise ValueError("Invalid curated identity, date, URL or topic: " + row.get("title", ""))
    sources = []
    def state(name, status, count, message):
        sources.append(dict(name=name, status=status, count=count, message=message,
                            lastSuccess=utc_stamp() if status == "ok" else previous.get(name, {}).get("lastSuccess","")))
        print(name, status, count, message, flush=True)
    # Primary publication date drives the timeline; first import never impersonates publication.
    start = str(DAY-timedelta(days=days-1))
    cutoff = str(DAY-timedelta(days=max(90, days)))
    for name, adapter, ceiling in [("PubMed", pubmed, limit), ("Crossref", crossref, min(2400, limit))]:
        if seed:
            hits = sum(any(s["name"] == name for s in r["sources"]) for r in cat.records.values())
            state(name, "idle", hits, "精选记录中的来源；样本不发起实时抓取")
            continue
        seen, issues, skipped = set(), set(), 0
        try:
            harvest.END = time.monotonic() + 390
            for row in adapter(start, ceiling, issues):
                if row["date"] < cutoff:
                    continue
                # True ingest timestamp, never a publisher or press timestamp.
                ingest_now = datetime.now(timezone.utc)
                row = dict(row, firstSeenAt=ingest_now.isoformat(timespec="seconds"),
                           firstSeen=str(ingest_now.astimezone(harvest.HERE).date()))
                if cat.add(row):
                    seen.add(row.get("doi") or row.get("pmid"))
                else:
                    skipped += 1
            if skipped:
                issues.add(f"略过 {skipped} 条不完整或冲突的记录")
            status = ("partial" if seen else "error") if issues else "ok"
            msg = f"{start} 至 {TODAY}，匹配 {len(seen)} 篇（含已收录）"
            state(name, status, len(seen), "；".join([msg] + sorted(issues)))
        except Exception as exc:
            state(name, "partial" if seen else "error", len(seen),
                  f"{type(exc).__name__}，保留上次记录；下次刷新重试")
    unmatched = sum(not cat.report(story) for story in config("reports"))
    papers = cat.rows()
    apply_metrics(papers,config("metrics"))
    coverage = sum(len(r["reports"]) for r in papers)
    state("中文报道", "partial" if unmatched else "ok", coverage,
          "已核实的报道链接，仅代表本站收录范围；同稿转载不等于独立报道，不登录或抓取个人微信" + (f"；另有 {unmatched} 条 DOI 待关联" if unmatched else ""))
    abstract_refresh = before.get('abstractRefresh')
    if with_abstracts and not seed:
        abstract_refresh = supplement_abstracts(papers)
        pending = any(abstract_refresh[k].get("failed") or abstract_refresh[k].get("remaining")
                      for k in ("crossref","databases"))
        added = abstract_refresh["added"]
        state("作者摘要", "partial" if pending else "ok", added,
              f"补充 {added} 篇，当前索引可直接阅读 {sum(bool(p.get('abstract')) for p in papers)} 篇。" +
              ("未完成的批次将在后续更新中重试。" if pending else ""))
    translation_stats = before.get("abstractTranslation")
    if seed or skip_translation:
        state("英中翻译", "idle", sum(bool(r["titleZh"]) for r in papers),
              "内置中文题名与获许可摘要译文" if seed else "本次刷新未运行机译，保留已有译文")
    else:
        state("英中翻译", *translate(papers, budget=translators_budget, titles_only=with_abstracts))
        if with_abstracts:
            import abstract_jobs
            translation_stats = abstract_jobs.fill(papers, min(110, translators_budget))
    try:
        fresh_guides, total_guides = auto_guides(papers, utc_stamp())
        state("自动阅读线索", "idle" if seed else "ok", total_guides,
              "当前样本优先显示带出处的人工导读" if seed else
              f"新增或更新 {fresh_guides} 条；只使用已确认许可的摘要，本地规则生成、未经人工核验。")
    except Exception:
        # No unverified or outdated guide is better than blocking the index.
        for row in papers:
            row.pop("autoGuide", None)
        state("自动阅读线索", "error", 0, "本轮未生成；仍显示有许可的原摘要、译文与来源，不猜写内容。")
    if not papers:
        raise ValueError("Empty data refused; prior snapshot preserved.")
    manifest = config("report-sources")
    channels = [dict(name=str(r["name"]), mode=str(r["mode"]), stage=str(r["stage"]),
                     home=safe_url(r.get("home"))) for r in manifest["sources"]]
    # An audited monitored vocabulary and selected journal catalog, separate
    # from records actually indexed/faceted. Out-of-catalog articles may be found.
    catalog=dict(
        topics=[dict(name=t["name"],terms=t["terms"]) for t in harvest.SETTINGS["topics"]],
        journals=[{k:j[k] for k in ("name","issn","abbr","aliases","core","topic") if k in j}
                  for j in harvest.JOURNALS],
    )
    feed = dict(mode="seed" if seed else "daily", generatedAt=utc_stamp(), topics=TOPICS,
                sources=sources, papers=papers,catalog=catalog,
                reportCoverage=dict(checkedOn=manifest["checkedOn"],channels=channels))
    if not seed and isinstance(before.get("metricRefresh"),dict):
        # A literature refresh must not reset the most recent tracker's JIF check.
        feed["metricRefresh"]=before["metricRefresh"]
    if not seed and before.get("metricIndex"):
        feed["metricIndex"]=before["metricIndex"]
        feed["annualCheck"]=before.get("annualCheck",{})
        apply_metrics(papers,feed["metricIndex"])
    if translation_stats:
        feed["abstractTranslation"] = translation_stats
    if abstract_refresh:
        feed["abstractRefresh"] = abstract_refresh
    import enrich
    enrich.title_status(feed)
    if with_news and not seed:
        enrich.collect_news(feed, before)
    elif before.get('autoCoverage'):
        feed['autoCoverage'] = before['autoCoverage']
    write_feed(feed, path)
    print("Snapshot:", len(papers), "papers,", coverage, "reports.", flush=True)
    return feed


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", action="store_true", help="Sample build; resets the output to curated entries only")
    parser.add_argument("--days", type=int, default=4, choices=range(1, 32), metavar="1..31")
    parser.add_argument("--limit", type=int, default=9600, help="Source cap, not the count shown in the UI")
    parser.add_argument("--output", type=Path, default=DATA)
    parser.add_argument("--skip-translation", action="store_true")
    parser.add_argument("--translation-seconds", type=int, default=540)
    a = parser.parse_args()
    if a.limit < 1:
        parser.error("limit must be positive")
    run(a.output, a.seed, a.days, a.skip_translation, a.limit, a.translation_seconds, with_news=not a.seed, with_abstracts=not a.seed)

