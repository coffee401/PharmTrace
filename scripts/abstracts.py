"""Fill missing, explicitly reusable abstracts. Never save API payloads or full articles."""
from datetime import datetime, timedelta, timezone
from http.client import HTTPException
import gzip
import zlib
import json
import re
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

if __package__:
    from .harvest import doi_id, plain, text, pm_link
else:
    from harvest import doi_id, plain, text, pm_link

EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest/search?"
EFETCH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?"
CC = {"licenses/by/4.0": "CC BY 4.0", "publicdomain/zero/1.0": "CC0 1.0"}
ID = re.compile(r"[1-9]\d{0,9}")
PMC = re.compile(r"PMC[1-9]\d{0,9}")
LIMIT = 18_000_000


def _request(url, deadline):
    remaining = deadline - time.monotonic()
    if remaining < .5:
        raise TimeoutError
    req = Request(url, headers={"User-Agent": "UmbrellaResearch/1.0", "Accept-Encoding": "gzip"})
    with urlopen(req, timeout=min(14, remaining)) as response:
        stream = gzip.GzipFile(fileobj=response) if response.headers.get("Content-Encoding") == "gzip" else response
        data = stream.read(LIMIT + 1)
    if len(data) > LIMIT or b"<!ENTITY" in data:
        raise ValueError("Invalid response")
    return data


def _pmc(row):
    match = re.fullmatch(r"https://pmc\.ncbi\.nlm\.nih\.gov/articles/(PMC[1-9]\d{0,9})/?",
                         row.get("oaUrl") or "")
    return match[1] if match else ""


def _same(row, pmid, doi, title):
    # A conflicting second identifier or different title vetoes even an exact primary ID.
    ref = doi_id(row.get("doi"))
    if row.get("pmid") and row["pmid"] != pmid:
        return False
    if ref and doi_id(doi) != ref:
        return False
    return bool((pmid or ref) and title and plain(title) == plain(row["title"]))


def _rights(license_node):
    if license_node is None:
        return ""
    today = datetime.now(timezone.utc).date().isoformat()
    pieces = []
    for elem in license_node.iter():
        if elem.get("start_date", "") > today:
            return ""
        # An ALI text-mining grant alone is not a redistribution grant.
        if elem.get("specific-use", "").lower() in ("textmining", "tdm"):
            continue
        pieces.extend([elem.text or "", elem.tail or "", elem.get("{http://www.w3.org/1999/xlink}href", "")])
    statement = " ".join(pieces)
    if re.search(r"non[- ]?commercial|no[- ]?derivative|share[- ]?alike|all rights reserved|CC[- ]BY[- ](?:NC|ND|SA)", statement, re.I):
        return ""
    paths = set(re.findall(r"(?<![\w/])https?://creativecommons\.org/((?:licenses|publicdomain)/[\w-]+/\d+\.\d+)(?=/?(?:\s|$|[),;]|\.(?=\s|$)))",
                           statement, re.I))
    if len(paths) == 1 and paths.issubset(CC):
        return paths.pop()
    return ""


def _grant(meta):
    nodes = meta.findall("permissions/license")
    if len(nodes) != 1 or meta.find("article-id[@pub-id-type='manuscript']") is not None:
        return ""
    node = nodes[0]
    if node.get("specific-use") in ("textmining", "tdm", "am"):
        return ""
    return _rights(node)


def _abstract(node):
    if node is None:
        return ""
    if node.tag == "Abstract" and node.find("AbstractText") is None:
        return ""
    # Keep inline formula fragments together, paragraphs and headings separate.
    parts = [text(x) for x in node.iter() if x.tag in ("p", "title", "AbstractText")]
    return "\n\n".join(filter(None, parts)) if parts else text(node)


def _add(row, body, link, proof="", grant=""):
    if not body:
        return
    if not row.get("abstractUrl"):
        row["abstractUrl"] = link
    if grant not in CC or len(body) > 9000 or not any(row.get("authors") or []):
        return
    row.update(abstract=body, abstractRights=CC[grant], rights=CC[grant],
               licenseUrl="https://creativecommons.org/" + grant + "/",
               abstractLicenseProof=proof, abstractOriginalOnly=False)


def _jats(rows, data):
    root = ET.fromstring(data)
    matched = set()
    for article in root.findall("article"):
        meta = article.find("front/article-meta")
        if meta is None or article.get("article-type") in ("retraction", "correction"):
            continue
        ids = {i.get("pub-id-type"): text(i) for i in meta.findall("article-id")}
        pmc = ids.get("pmcid") or ids.get("pmc", "")
        if ID.fullmatch(pmc):
            pmc = "PMC" + pmc
        row = rows.get(pmc)
        if row is None or not _same(row, ids.get("pmid"), ids.get("doi"), text(meta.find("title-group/article-title"))):
            continue
        matched.add(pmc)
        node = next((a for a in meta.findall("abstract") if a.get("abstract-type", "") in ("", "summary", "abstract")
                     and a.get("{http://www.w3.org/XML/1998/namespace}lang", "en") in ("en", "eng")), None)
        link = "https://pmc.ncbi.nlm.nih.gov/articles/" + pmc + "/"
        _add(row, _abstract(node), link, link + "#copyright", _grant(meta))
    return matched


def _lookup(rows, fetch):
    clauses = []
    for r in rows:
        if r.get("pmid"):
            clauses.append("EXT_ID:" + r["pmid"])
        else:
            clauses.append('DOI:"' + doi_id(r["doi"]) + '"')
    url = EPMC + urlencode(dict(query="SRC:MED AND (" + " OR ".join(clauses) + ")",
                                resultType="core", format="json", pageSize=100))
    hits = json.loads(fetch(url))["resultList"]["result"]
    if not isinstance(hits, list):
        raise ValueError("Missing search results")
    found = {}
    for item in hits:
        pmid = item.get("pmid") or item.get("id") or ""
        if item.get("source") != "MED" or not ID.fullmatch(pmid):
            continue
        for row in rows:
            if _same(row, pmid, item.get("doi"), item.get("title")):
                if text(item.get("abstractText")):
                    _add(row, text(item["abstractText"]), pm_link(pmid) + "#abstract")
                pmc = item.get("pmcid") or ""
                if PMC.fullmatch(pmc):
                    found[pmc] = row
    return found


def _pubmed(rows, fetch):
    wanted = {row["pmid"]: row for row in rows if row.get("pmid")}
    if not wanted:
        return {}
    data = fetch(EFETCH + urlencode(dict(db="pubmed", retmode="xml", id=",".join(wanted))))
    found = {}
    for record in ET.fromstring(data).findall("PubmedArticle"):
        pmid = record.findtext("MedlineCitation/PMID")
        art = record.find("MedlineCitation/Article")
        row = wanted.get(pmid)
        ids = {i.get("IdType"): text(i) for i in record.findall("PubmedData/ArticleIdList/ArticleId")}
        if row is None or art is None or not _same(row, pmid, ids.get("doi"), text(art.find("ArticleTitle"))):
            continue
        link = pm_link(pmid) + "#abstract"
        grant = _rights(art.find("Abstract/CopyrightInformation"))
        _add(row, _abstract(art.find("Abstract")), link, link, grant)
        if not row.get("abstract") and PMC.fullmatch(ids.get("pmc", "")):
            found[ids["pmc"]] = row
    return found


def enrich(papers, budget=150):
    """In-place updates only. Revisit successful lookups weekly, failed batches next day."""
    now = datetime.now(timezone.utc).replace(microsecond=0)
    stamp = now.isoformat()
    deadline = time.monotonic() + budget
    eligible = [r for r in papers if r.get("title") and not any(r.get(k) for k in (
        "abstract", "abstractZh", "abstractOriginalOnly", "abstractOriginalLookup", "licenseUrl",
        "abstractLicenseProof", "abstractRights", "rights"))
        and (ID.fullmatch(r.get("pmid") or "") or (not r.get("pmid") and doi_id(r.get("doi"))))]
    queue = [r for r in eligible if (r.get("abstractCheckedAt") or "") <
             (now - timedelta(hours=20 if r.get("abstractCheckFailed") else 168)).isoformat()]
    queue.sort(key=lambda r: (r.get("abstractCheckedAt", ""), not _pmc(r), bool(r.get("abstractUrl"))))
    stats = dict(checkedAt=stamp, checked=0, added=0, failed=0, remaining=len(queue), linked=0,
                 eligible=len(eligible), fallback=False)
    ready = 0

    def fetch(url):
        nonlocal ready
        if time.monotonic() < ready:
            time.sleep(max(0, ready-time.monotonic()))
        ready = time.monotonic() + .4
        return _request(url, deadline)

    while queue and deadline - time.monotonic() > 1:
        known = bool(_pmc(queue[0]))
        group = []
        while queue and len(group) < (16 if known else 30) and bool(_pmc(queue[0])) == known:
            group.append(queue.pop(0))
        linked = sum(bool(r.get("abstractUrl")) for r in group)
        failed = set()
        try:
            if known:
                found = {_pmc(r): r for r in group}
            else:
                if not stats["fallback"]:
                    try:
                        found = _lookup(group, fetch)
                    except (OSError, ValueError, KeyError, TypeError, HTTPException, EOFError, zlib.error):
                        stats["fallback"] = True
                if stats["fallback"]:
                    failed.update(id(r) for r in group if not r.get("pmid"))
                    found = _pubmed(group, fetch)
            if found:
                url = EFETCH + urlencode(dict(db="pmc", retmode="xml", id=",".join(k[3:] for k in found)))
                matched = _jats(found, fetch(url))
                failed.update(id(r) for pmc, r in found.items() if pmc not in matched)
        except (OSError, ValueError, TypeError, KeyError, ET.ParseError, HTTPException, EOFError, zlib.error):
            failed.update(id(r) for r in group if not r.get("abstract"))
        stats["linked"] += sum(bool(r.get("abstractUrl")) for r in group) - linked
        for r in group:
            r["abstractCheckedAt"] = stamp
            if id(r) in failed:
                r["abstractCheckFailed"] = True
                stats["failed"] += 1
            else:
                r.pop("abstractCheckFailed", None)
                stats["checked"] += 1
            stats["added"] += int(bool(r.get("abstract")))
    stats["remaining"] -= stats["checked"]
    return stats
