"""Public metadata adapters. Never save restricted abstracts, request credentials, or query logs."""
from datetime import date, datetime, timezone, timedelta
import calendar
import html
from functools import lru_cache
import json
import os
from pathlib import Path
import re
import time
import unicodedata
from urllib.parse import quote, unquote, urlsplit, urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
HERE = timezone(timedelta(hours=8))
DAY = datetime.now(HERE).date()
TODAY = str(DAY)
THROTTLE = {}
END = float("inf")
SETTINGS = json.loads((ROOT / "config/topics.json").read_text(encoding="utf-8"))
TOPICS = [t["name"] for t in SETTINGS["topics"]]
JOURNALS = SETTINGS["journals"]


# Strip HTML/JATS tags, not the text between two mathematical comparisons.
# A quoted attribute can contain a literal ">".
MARKUP = re.compile(
    r"""<!--.*?-->|</?[A-Za-z][\w.:-]*"""
    r"""(?:\s+[\w.:-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s<>"']+))*\s*/?>""",
    re.DOTALL,
)


def text(value):
    if value is None:
        return ""
    if isinstance(value, ET.Element):
        value = "".join(value.itertext())
    plain = MARKUP.sub(" ", str(value))
    return " ".join(html.unescape(plain).split())


def plain(value):
    value = unicodedata.normalize("NFKC", text(value)).casefold()
    return " ".join(re.findall(r"[^\W_]+", value))


def matches(term):
    # Hyphen/space equivalence, conservative plural handling (no substring match).
    expr = re.escape(plain(term))
    if not expr.endswith("s"):
        expr += "s?"
    return expr


PATTERNS = [(t["name"], re.compile(r"(?<!\w)(?:" + "|".join(map(matches, t["terms"])) +
                                    r")(?!\w)")) for t in SETTINGS["topics"]]


def doi_id(x):
    x = re.sub(r"^(?:(?:https?://)?(?:dx\.)?doi\.org/|doi\s*:\s*)", "",
               unquote(str(x or "").strip()), flags=re.I).lower().strip()
    return x if re.fullmatch(r"10\.\d{4,9}/[^\s\"<>\\?#]{1,240}", x) else ""


def doi_link(doi):
    return "https://doi.org/" + quote(doi, safe="/().;:-_+")


def pm_link(pmid):
    return f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"


def safe_url(value):
    try:
        u = urlsplit(str(value or ""))
        return (str(value) if u.scheme == "https" and u.hostname and not u.username
                and not u.password and not re.search(r"[\s<>\\\"']", str(value)) else "")
    except ValueError:
        return ""


def ymd(parts):
    try:
        if isinstance(parts, str):
            parts = parts.split("-")
        y, m, d = parts
        if not str(m).isdigit():
            m = list(calendar.month_abbr).index(str(m)[:3].title())
        parsed = date(int(y), int(m), int(d))
        return str(parsed) if 1500 <= parsed.year and parsed <= DAY else ""
    except (TypeError, ValueError, OverflowError):
        return ""


def xml_date(e):
    return ymd([e.findtext(k) for k in ("Year", "Month", "Day")]) if e is not None else ""


def journal_info(name, issns):
    return _journal_info(name, tuple(issns))


@lru_cache(maxsize=1024)
def _journal_info(name, issns):
    key = plain(name)
    codes = {str(i).upper() for i in issns if i}
    return next((x for x in JOURNALS if codes.intersection([x["issn"], *x.get("aliases", [])])
                 or key in {plain(x["name"]), plain(x.get("abbr", ""))} - {""}), None)


# Scope is a reading aid, not an exclusion criterion. Nearby research may be useful.
OPTICAL = {"室温磷光", "闪烁体"}
THERAPEUTIC = re.compile(
    r"\b(?:drug delivery|therapeutic|tumou?rs?|clinical|medicin[a-z]*|molecular imaging|"
    r"biomedical|radiotherap[a-z]*|radiodynamic|photodynamic|diagnos[a-z]*|medical imag[a-z]*)\b")
PK_FORM = re.compile(r"\b(?:formulations?|dosage forms?|drug delivery|controlled release|"
                     r"extended release|bioequivalence|bioavailability|excipient|in vitro dissolution|"
                     r"liposomes?|nanoparticles?|nanomedicine|depot injection|transdermal)\b")


def assess_scope(record, abstract="", curated=False):
    title = plain(record["title"])
    content = title + " " + plain(abstract)
    tags = set(record.get("topics", ()))
    reason = ""
    if tags and tags <= OPTICAL:
        reason = ("材料与成像方向的相邻研究；不能据此推断具有治疗效果。"
                  if THERAPEUTIC.search(content) else
                  "仅命中发光材料或探测方向，未必涉及药物制剂或治疗。")
    elif tags == {"药代动力学"} and not PK_FORM.search(content):
        reason = "命中药代动力学，但没有明确的制剂、吸收或递送线索。"
    elif not curated and record.get("topicOrigin") == "核心期刊":
        reason = "来源为核心期刊，题名和摘要未直接命中专题词，需核对方向。"
    elif (not curated and len(tags) == 1 and not any(rx.search(title) for _, rx in PATTERNS)
          and sum(len(rx.findall(content)) for _,rx in PATTERNS) <= 1):
        reason = "仅在摘要中发现一处专题词，研究主旨可能不在药剂学。"
    record["scope"] = "观察" if reason else "专题"
    record["scopeReason"] = reason
    return record



def label(record, issns, abstract):
    record["issns"] = list(dict.fromkeys(x for x in issns if x))
    info = journal_info(record["journal"], issns)
    if info:
        record["journal"] = info["name"]
    haystack = plain(record["title"] + " " + abstract)
    hits = [topic for topic, pattern in PATTERNS if pattern.search(haystack)]
    if not hits and info and info["core"]:
        hits = [info["topic"]]
        record["topicOrigin"] = "核心期刊"
    record["topics"] = hits
    assess_scope(record, abstract)
    return bool(hits)


def add_abstract(record, abstract, license_text):
    # Restrict to explicit, unambiguous rights for reproduction AND translation.
    if not abstract or len(abstract) > 9000 or not record.get("authors"):
        return
    match = re.search(r"https?://creativecommons\.org/(licenses/by/4\.0|publicdomain/zero/1\.0)(?:/|\s|$)",
                      license_text, re.I)
    if not match:
        return
    record["abstract"] = abstract
    record["abstractRights"] = "CC BY 4.0" if "licenses" in match[1].lower() else "CC0 1.0"
    record["licenseUrl"] = "https://creativecommons.org/" + match[1].lower() + "/"


# Keep the same publication-type policy as search-pubmed.js. The generic
# "Journal Article" and research funding tags say nothing about study design.
PUBMED_REVIEWS = {
    "review", "systematic review", "scoping review", "meta analysis", "network meta analysis",
}
PUBMED_RESEARCH = {
    "adaptive clinical trial", "clinical trial", "clinical study", "controlled clinical trial",
    "pragmatic clinical trial", "randomized controlled trial", "equivalence trial",
    "clinical trial phase i", "clinical trial phase ii", "clinical trial phase iii",
    "clinical trial phase iv", "clinical trial veterinary", "randomized controlled trial veterinary",
    "comparative study", "evaluation study", "multicenter study", "observational study",
    "observational study veterinary", "twin study", "validation study",
}


def pubmed_type(kinds):
    tags = {plain(k) for k in kinds}
    if tags & {"clinical trial protocol", "systematic review protocol", "study protocol"}:
        return ""
    if tags & PUBMED_REVIEWS:
        return "综述"
    return "研究论文" if tags & PUBMED_RESEARCH else ""


def pubmed_row(entry):
    a = entry.find("./MedlineCitation/Article")
    if a is None:
        return
    ids = {x.get("IdType"): text(x) for x in entry.findall("./PubmedData/ArticleIdList/ArticleId")}
    pmid = text(entry.find("./MedlineCitation/PMID"))
    doi = doi_id(ids.get("doi") or text(a.find('ELocationID[@EIdType="doi"]')))
    dt = xml_date(a.find('ArticleDate[@DateType="Electronic"]'))
    for key in ("epublish", "aheadofprint"):
        dt = dt or xml_date(entry.find(f'./PubmedData/History/PubMedPubDate[@PubStatus="{key}"]'))
    label_dt = "在线发表" if dt else "刊期"
    dt = dt or xml_date(a.find("Journal/JournalIssue/PubDate"))
    title = text(a.find("ArticleTitle"))
    kinds = [text(x) for x in a.findall("PublicationTypeList/PublicationType")]
    if (not dt or not pmid.isdigit() or not title or set(kinds).intersection(
            {"Published Erratum", "Retraction of Publication", "Retracted Publication",
             "Comment", "Editorial", "Expression of Concern", "News", "Advertisement"})):
        return
    authors = [text(x.find("CollectiveName")) or " ".join(filter(None, (
        text(x.find("ForeName")) or text(x.find("Initials")), text(x.find("LastName")),
        text(x.find("Suffix"))))) for x in a.findall("AuthorList/Author")]
    record = dict(title=title, journal=text(a.find("Journal/Title")), date=dt, dateType=label_dt,
                  authors=[n for n in authors if n], doi=doi, pmid=pmid, language=text(a.find("Language")),
                  url=doi_link(doi) if doi else pm_link(pmid),
                  sources=[{"name": "PubMed", "url": pm_link(pmid)}],
                  type=pubmed_type(kinds))
    if re.fullmatch(r"PMC\d+", ids.get("pmc", "")):
        record["oaUrl"] = f'https://pmc.ncbi.nlm.nih.gov/articles/{ids["pmc"]}/'
    abstract = " ".join(text(x) for x in a.findall("Abstract/AbstractText"))
    codes = [text(a.find("Journal/ISSN")), text(entry.find("./MedlineCitation/MedlineJournalInfo/ISSNLinking"))]
    if not label(record, codes, abstract):
        return
    if abstract:
        record["abstractUrl"] = pm_link(pmid)
    add_abstract(record, abstract, text(a.find("Abstract/CopyrightInformation")))
    return record


def crossref_row(m):
    def field(x):
        return text((m.get(x) or [""])[0])

    def when(x):
        return ymd((m.get(x, {}).get("date-parts") or [None])[0])

    dt = when("published-online")
    kind = "在线发表" if dt else ("刊期" if when("published-print") else "出版日期")
    dt = dt or when("published-print") or when("published")
    doi = doi_id(m.get("DOI"))
    title = field("title")
    if not doi or not dt or not title or re.match(
            r"^(?:correction|erratum|corrigendum|retraction|editorial|publisher correction)\b", title, re.I):
        return
    if m.get("update-to") or m.get("type", "journal-article") != "journal-article":
        return
    authors = [text(a.get("name")) or text((a.get("given") or "") + " " + (a.get("family") or ""))
               for a in m.get("author", [])]
    record = dict(title=title, journal=field("container-title"), authors=[a for a in authors if a],
                  date=dt, dateType=kind, doi=doi, url=doi_link(doi), language=m.get("language", ""),
                  sources=[{"name": "Crossref", "url": "https://api.crossref.org/works/" + quote(doi)}])
    abstract = text(m.get("abstract", ""))
    if not label(record, m.get("ISSN", []), abstract):
        return
    if abstract:
        record["abstractUrl"] = record["url"]
    for rights in m.get("license", []):
        if rights.get("content-version") == "vor" and rights.get("start", {}).get("timestamp", 0) <= time.time()*1000:
            add_abstract(record, abstract, str(rights.get("URL", "")))
            if record.get("abstract"):
                record["oaUrl"] = record["url"]
                break
    return record


def fetch(base, params, timeout=20, attempts=2):
    host = urlsplit(base).hostname
    mail = os.environ.get("CONTACT_EMAIL", "")
    if mail and "@" in mail:
        params["mailto" if host == "api.crossref.org" else "email"] = mail
    req = Request(base + "?" + urlencode(params), headers={"User-Agent": "UmbrellaResearch/1.0"})
    for attempt in range(attempts):
        if time.monotonic() > END:
            raise TimeoutError('Source time budget reached')
        try:
            time.sleep(max(0, THROTTLE.get(host, 0) - time.monotonic()))
            THROTTLE[host] = time.monotonic() + (0.43 if host == "eutils.ncbi.nlm.nih.gov" else 1.1)
            with urlopen(req, timeout=timeout) as f:
                data = f.read(32000001)
            if len(data) > 32000000:
                raise ValueError("response too large")
            return data
        except OSError as exc:
            if attempt + 1 >= attempts or (isinstance(exc, HTTPError)
                                      and 400 <= exc.code < 500 and exc.code not in (408, 429)):
                raise
            time.sleep(2**(attempt+1))


def chunks(items, length):
    for i in range(0, len(items), length):
        yield items[i:i + length]


def pubmed(start, limit, report):
    base = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
    def search(clauses, offset, size):
        dates = f'{start.replace("-", "/")}:{TODAY.replace("-", "/")}'
        term = "(" + " OR ".join(clauses) + f") AND ({dates}[epdat] OR {dates}[crdt])"
        data = json.loads(fetch(base + "esearch.fcgi", dict(db="pubmed", term=term, retmode="json",
                                                              retstart=offset, retmax=size, tool="umbrella")))
        result = data["esearchresult"]
        if "ERROR" in result or result.get("errorlist", {}).get("fieldsnotfound"):
            raise ValueError("invalid PubMed query")
        if result.get("warninglist", {}).get("phrasesignored"):
            report.add("部分检索词未命中索引")
        # Empty exact phrases are common for rare concepts; record diagnostics without
        # confusing zero hits with network failure.
        if result.get("errorlist", {}).get("phrasesnotfound") or result.get("warninglist", {}).get("quotedphrasesnotfound"):
            print("PubMed: some exact phrases are not indexed; retaining valid matches.")
        return int(result["count"]), result["idlist"]
    # Separate queries to avoid oversized URLs. Interleave rare topics with large core lists.
    groups = list(chunks([f'"{issn}"[Journal]' for j in JOURNALS if j["core"]
                          for issn in [j["issn"], *j.get("aliases", [])]], 24))
    for t in reversed(SETTINGS["topics"]):
        terms = []
        for term in t["terms"]:
            terms.append(f'"{term}"[Title/Abstract]')
            if not term.endswith(("s", "ion", "ance", "ence", "ing", "ity", "ic", "al", "y", "ous", "ed")) and len(term) > 5:
                terms.append(f'"{term}s"[Title/Abstract]')
        groups.extend(chunks(terms, 22))
    from itertools import zip_longest
    # One changing query or a failed later page must not erase earlier results.
    # Take one page per group per round before spending the remaining ID budget.
    results = [[] for _ in groups]
    active = list(range(len(groups)))
    max_offset = min(limit, 9999)
    unique = set()
    while active:
        pending = []
        for i in active:
            if time.monotonic() > END - 100:
                report.add("检索时间预算已用完")
                pending.clear()
                break
            offset = len(results[i])
            try:
                count, page = search(groups[i], offset, min(1000, max_offset-offset))
                if not isinstance(page, list) or not all(isinstance(n, str) and n.isdigit() for n in page):
                    raise ValueError("invalid PMID list")
                if not page and count > offset:
                    report.add("检索触及上限" if count > max_offset else "部分检索页未返回编号")
                    continue
                if set(page).intersection(results[i]) or len(set(page)) != len(page):
                    report.add("检索分页有重叠，结果可能不完整")
                results[i].extend(page)
                unique.update(page)
                if len(results[i]) < count:
                    if len(results[i]) >= max_offset:
                        report.add("检索触及上限")
                    else:
                        pending.append(i)
            except Exception as e:
                report.add(f"检索失败 {type(e).__name__}")
        if pending and len(unique) >= limit:
            report.add("达到单次文献上限")
            break
        active = pending
    ids = list(dict.fromkeys(n for pack in zip_longest(*results) for n in pack if n))
    if len(ids) > limit:
        report.add("达到单次文献上限")
    for group in chunks(ids[:limit], 120):
        if time.monotonic() > END:
            report.add("下载时间预算已用完")
            break
        try:
            raw = fetch(base + "efetch.fcgi", dict(db="pubmed", id=",".join(group),
                                                   retmode="xml", tool="umbrella"))
            entries = ET.fromstring(raw).findall("PubmedArticle")
            if len(entries) != len(group):
                report.add("部分编号暂缺元数据")
            for e in entries:
                try:
                    result = pubmed_row(e)
                except (TypeError, ValueError, IndexError, KeyError):
                    report.add("部分详情格式异常")
                    continue
                if result:
                    yield result
        except Exception as e:
            report.add(f"详情不完整 {type(e).__name__}")


def crossref(start, limit, report):
    from collections import deque
    base = "https://api.crossref.org/works"
    # A journal may have separate electronic and print ISSNs. The two date
    # windows overlap too. Only count a DOI once, after it passed our filters.
    journals = [j["issn"] for j in JOURNALS] + [alias for j in JOURNALS for alias in j.get("aliases", [])]
    queue = deque()
    for group in chunks(list(dict.fromkeys(journals)), 20):
        journal_filters = ",".join(f"issn:{code}" for code in group)
        for dt in ("online-pub-date", "index-date"):
            query = journal_filters + f",type:journal-article,from-{dt}:{start},until-{dt}:{TODAY}"
            if dt == "index-date":
                query += f",from-pub-date:{DAY-timedelta(days=90)}"
            queue.append((query, 0))
    seen = set()
    ceiling = min(limit, 10000)
    # Keep the first three pages per window together. Queue any overflow for
    # another round, so large journals can't monopolize the source time budget.
    while queue:
        query, offset = queue.popleft()
        for _ in range(3):
            if time.monotonic() >= END:
                report.add("下载时间预算已用完")
                if not seen:
                    raise TimeoutError("Crossref source time budget reached")
                return
            size = min(200, ceiling-offset)
            try:
                page = json.loads(fetch(base, dict(filter=query, offset=offset, rows=size,
                                                   sort="published", order="desc")))["message"]
                items, count = page["items"], int(page["total-results"])
                if not items:
                    if offset < count:
                        report.add("部分期刊批次未返回后续记录")
                    break
                for m in items:
                    try:
                        if doi_id(m.get("DOI")) in seen:
                            continue
                        result = crossref_row(m)
                    except (TypeError, ValueError, IndexError, KeyError, AttributeError):
                        report.add("部分元数据格式异常")
                        continue
                    if result:
                        seen.add(result["doi"])
                        yield result
                # Some providers return a short nonempty page. Advance by the
                # number received, not the requested size or the accepted count.
                offset += len(items)
                if offset >= count:
                    break
                if offset >= ceiling:
                    report.add("部分期刊批次触及上限")
                    break
            except Exception as e:
                report.add(f"期刊批次缺失 {type(e).__name__}")
                break
        else:
            queue.append((query, offset))
