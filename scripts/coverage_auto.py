"""Associate public news RSS entries by exact identifiers, never by headline similarity."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from email.utils import parsedate_to_datetime
import html
from http.client import HTTPException
import re
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

from harvest import doi_id, plain, text


# Only read these public feeds. No downloads of linked stories or embedded media.
MIT = "MIT News"
MICHIGAN = "Michigan News"
HARVARD = "The Harvard Gazette"
EMBL = "EMBL News"
FEEDS = {
    MIT: tuple("https://news.mit.edu/topic/mit" + topic + "-rss.xml" for topic in (
        "drug-development", "drug-delivery", "nanotech", "health", "biological-engineering", "biology")),
    MICHIGAN: ("https://news.umich.edu/feed/",),
    HARVARD: ("https://news.harvard.edu/gazette/feed/",),
    EMBL: ("https://www.embl.org/news/feed/",),
}
# Permit article permalinks only, never a feed, archive, landing page, or external host.
SLUG = r"[a-z0-9]+(?:-[a-z0-9]+){2,}/?"
ARTICLES = {
    MIT: r"news\.mit\.edu/20\d\d/[a-zA-Z0-9_-]+/?",
    MICHIGAN: r"news\.umich\.edu/" + SLUG,
    HARVARD: r"news\.harvard\.edu/gazette/story/20\d\d/(?:0[1-9]|1[0-2])/" + SLUG,
    EMBL: r"www\.embl\.org/news/(?:science-technology|announcements|people-perspectives|lab-matters|events|training|outreach)/" + SLUG,
}
MAX_SIZE = 2_000_000
DOI = re.compile(r"(?<![\w.])10\.\d{4,9}/[^\s<>\"'?#&]{1,240}", re.I)
PMID = re.compile(r"(?:\bPMID\s*:?\s*|https?://(?:pubmed\.ncbi\.nlm\.nih\.gov/|www\.ncbi\.nlm\.nih\.gov/pubmed/))([1-9][0-9]{0,9})(?=$|[\s/<>\"'?#&.,;)])", re.I)


def _url(name, value):
    if not isinstance(value, str) or len(value) > 650 or name not in ARTICLES:
        return ""
    path = re.split(r"[?#]", value.strip(), 1)[0]
    if re.fullmatch("https://" + ARTICLES[name], path):
        return path
    return ""


def _day(value):
    if not isinstance(value, str):
        return ""
    try:
        return str(date.fromisoformat(value) if len(value) == 10 else parsedate_to_datetime(value).date())
    except (ValueError, TypeError, OverflowError):
        return ""


def _read(url):
    req = Request(url, headers={"User-Agent": "Umbrella-Public-News-Reader/1.0",
                                "Accept": "application/rss+xml, application/xml, text/xml"})
    with urlopen(req, timeout=12) as result:
        if urlsplit(result.geturl()).netloc != urlsplit(url).netloc or not result.geturl().startswith("https://"):
            raise ValueError("unexpected feed location")
        return result.read(MAX_SIZE + 1)


def _rss(name, raw):
    if len(raw) > MAX_SIZE or re.search(br"<!DOCTYPE|<!ENTITY|\x00", raw, re.I):
        raise ValueError("invalid feed")
    entries = []
    for node in ET.fromstring(raw).findall("./channel/item")[:150]:
        url = _url(name, node.findtext("link"))
        title = text(node.findtext("title"))
        if not url or not title or len(title) > 600:
            continue
        # Keep the content only long enough to identify a cited paper.
        markup = " ".join(node.findtext(k) or "" for k in
                          ("description", "{http://purl.org/rss/1.0/modules/content/}encoded"))
        markup = unquote(html.unescape(markup))
        ids = set()
        for value in DOI.findall(markup):
            value = value.rstrip(".,;:，。；")
            if value.endswith(")") and value.count(")") > value.count("("):
                value = value[:-1]
            if doi_id(value):
                ids.add(("doi", doi_id(value)))
        ids.update(("pmid", pmid) for pmid in PMID.findall(markup))
        entries.append((url, title, _day(node.findtext("pubDate")), ids))
    if not entries:
        raise ValueError("empty news feed")
    return entries


def _scan(pair):
    name, url = pair
    try:
        return name, _rss(name, _read(url))
    except (OSError, ValueError, ET.ParseError, LookupError, EOFError, HTTPException):
        return name, None


def aggregate(papers, previous, stamp):
    """Return news leads separately from curated reports. No paper is mutated."""
    index, manual = {}, set()
    for p in papers:
        key = (doi_id(p.get("doi")), str(p.get("pmid") or ""))
        if not re.fullmatch(r"[1-9]\d{0,9}", key[1]):
            key = (key[0], "")
        for field, value in zip(("doi", "pmid"), key):
            if value and index.setdefault((field, value), key) != key:
                index[field, value] = None
        for r in p.get("reports") or []:
            manual.add((key, str(r.get("url") or "").split("?")[0].split("#")[0].rstrip("/")))
            manual.add((key, plain(r.get("title"))))

    links, seen, sources = [], set(), []

    def add(name, url, title, day, ids):
        keys = {index[i] for i in ids if i in index}
        if len(keys) != 1 or None in keys:
            return False
        key = keys.pop()
        markers = {(key, url.rstrip("/")), (key, plain(title))}
        if not plain(title) or markers & manual or markers & seen:
            return False
        seen.update(markers)
        matched = "doi" if ("doi", key[0]) in ids else "pmid"
        links.append(dict(name=name, title=title, date=day, url=url, doi=key[0], pmid=key[1], matchedBy=matched))
        return True

    entries = {name: {} for name in FEEDS}
    failed = {name: 0 for name in FEEDS}
    tasks = [(name, url) for name, feeds in FEEDS.items() for url in feeds] if index else []
    with ThreadPoolExecutor(max_workers=3) as pool:
        for name, rows in pool.map(_scan, tasks):
            if rows is None:
                failed[name] += 1
                continue
            for url, title, day, ids in rows:
                entries[name].setdefault(url, (title, day, set()))[2].update(ids)
    for name, articles in entries.items():
        matched = sum(add(name, url, title, day, ids) for url, (title, day, ids) in articles.items())
        n, errors = len(FEEDS[name]), failed[name]
        status = "error" if errors == n else "partial" if errors else "ok"
        msg = f"成功读取 {n-errors}/{n} 个新闻订阅源，仅按 DOI 或 PMID 关联，未经人工核实。" if index else "暂无可匹配的论文。"
        if errors:
            msg += "部分订阅源未返回有效数据，已保留历史关联。"
        sources.append(dict(name=name, status=status, count=len(articles), matched=matched, message=msg))

    # Feeds rotate. Keep older leads while the referenced paper remains in the index.
    for old in (previous or {}).get("links", []):
        if not isinstance(old, dict) or not isinstance(old.get("name"), str):
            continue
        name, title = old["name"], text(old.get("title"))
        url = _url(name, old.get("url"))
        field = old.get("matchedBy") or ("doi" if old.get("doi") else "pmid")
        if not url or not title or len(title) > 600 or field not in ("doi", "pmid"):
            continue
        value = doi_id(old.get("doi")) if field == "doi" else str(old.get("pmid") or "")
        add(name, url, title, _day(old.get("date")), {(field, value)})
    links.sort(key=lambda r: r["date"], reverse=True)
    return dict(checkedAt=stamp, sources=sources, links=links)
