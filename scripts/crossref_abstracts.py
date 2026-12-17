"""Supplement absent author abstracts from explicitly licensed Crossref records."""
import json
import re
import time
import unicodedata
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import quote, urlencode
import harvest

ENDPOINT = "https://api.crossref.org/works"
LICENSES = {
    "https://creativecommons.org/licenses/by/4.0/": "CC BY 4.0",
    "https://creativecommons.org/publicdomain/zero/1.0/": "CC0 1.0",
}


class JATS(HTMLParser):
    """Keep text and scientific notation, separate blocks and refuse unsafe markup."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_starttag(self, tag, attrs):
        local = tag.split(":")[-1]
        if local in ("script", "style", "iframe", "object", "img", "graphic", "math", "tex-math"):
            raise ValueError("Non-text content")
        if local in ("p", "sec", "title", "br", "abstract", "list-item"):
            self.parts.append(" ")

    def handle_endtag(self, tag):
        self.handle_starttag(tag, [])

    def handle_data(self, data):
        self.parts.append(data)


def plain(value):
    if not isinstance(value, str) or len(value) > 50000:
        return ""
    parser = JATS()
    parser.feed(value)
    parser.close()
    return " ".join("".join(parser.parts).split())


def title_key(value):
    normalized = unicodedata.normalize("NFKC", plain(value)).casefold()
    return "".join(re.findall(r"\w+", normalized))


def proof(row, item):
    doi = harvest.doi_id(item.get("DOI"))
    if (not doi or doi != harvest.doi_id(row.get("doi")) or item.get("type") != "journal-article"
            or item.get("update-to") or not item.get("title") or not item.get("author")):
        return
    title = title_key(row.get("title"))
    if not title or title != title_key(item["title"][0]):
        return
    if not any(isinstance(a, dict) and (a.get("family") or a.get("name")) for a in item["author"]):
        return
    licensed = set()
    for entry in item.get("license", []):
        if entry.get("content-version") != "vor":
            continue
        url = re.sub(r"^http://", "https://", str(entry.get("URL", "")).strip()).rstrip("/") + "/"
        if url not in LICENSES:
            if "creativecommons.org/" in url.lower():
                return
            continue
        stamp = entry.get("start", {}).get("timestamp")
        if type(stamp) in (float, int) and 0 <= stamp <= time.time()*1000:
            licensed.add(url)
    if len(licensed) != 1:
        return
    url = licensed.pop()
    return dict(title=row["title"], abstractLicenseProof=ENDPOINT+"/"+quote(doi, safe="/"),
                licenseUrl=url, abstractRights=LICENSES[url])


def eligible(row):
    return (bool(row.get("authors")) and any(str(name).strip() for name in row["authors"])
            and not any(row.get(k) for k in ("abstract", "abstractOriginalOnly", "abstractOriginalLookup",
                                              "licenseUrl", "abstractRights", "abstractLicenseProof", "rights")))


def apply(row, item, proofs=None):
    if not eligible(row):
        return False
    evidence = proof(row, item)
    if not evidence:
        return False
    doi = harvest.doi_id(row["doi"])
    try:
        value = plain(item.get("abstract"))
    except (ValueError, AssertionError):
        return False
    if re.search(r"all rights reserved|without permission|non[- ]?commercial|no[- ]?derivatives|"
                 r"\bCC[- ]BY[- ](?:NC|ND|SA)\b|creativecommons\.org/licenses/by-|"
                 r"reproduction (?:is )?(?:prohibited|restricted)", value, re.I):
        return False
    if proofs is not None:
        proofs[doi] = evidence
    if not 80 <= len(value) <= 9000 or re.search(r"</?[A-Za-z][^>]*>", value):
        return False
    row.update(abstract=value, abstractUrl=harvest.doi_link(doi), rights=evidence["abstractRights"],
               abstractRights=evidence["abstractRights"], licenseUrl=evidence["licenseUrl"],
               abstractLicenseProof=evidence["abstractLicenseProof"])
    return True


def batches(rows):
    group, length = {}, 0
    for doi, row in rows.items():
        size = len(urlencode({"": "doi:"+doi+","}))
        if group and (len(group) >= 100 or length + size > 3700):
            yield group
            group, length = {}, 0
        group[doi] = row
        length += size
    if group:
        yield group


def enrich(papers, budget=120, proofs=None):
    """Count checked records, failed lookups and queries deferred for lack of time.

    proofs carries evidence for the version of record only. It cannot authorize
    importing a different manifestation or manuscript on the DOI alone.
    """
    deadline = time.monotonic() + budget
    rows = {}
    for row in papers:
        doi = harvest.doi_id(row.get("doi"))
        if not doi or not eligible(row):
            continue
        rows[doi] = row
    checked = added = failed = 0
    previous = harvest.END
    try:
        harvest.END = deadline
        for group in batches(rows):
            left = deadline - time.monotonic()
            if left < 2:
                break
            stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
            params = dict(filter=",".join("doi:"+d.replace(",", r"\,") for d in group), rows=len(group),
                          select="DOI,title,abstract,author,license,type,update-to")
            try:
                raw = harvest.fetch(ENDPOINT, params, timeout=min(15, left), attempts=1)
                items = json.loads(raw)["message"]["items"]
                matches = {harvest.doi_id(m.get("DOI")):m for m in items if isinstance(m, dict)}
            except (OSError, KeyError, ValueError, TypeError):
                failed += len(group)
                continue
            for doi, row in group.items():
                if doi not in matches:
                    failed += 1
                    continue
                try:
                    added += int(apply(row, matches[doi], proofs))
                    row["crossrefAbstractAttempt"] = stamp
                    checked += 1
                except (KeyError, IndexError, TypeError, ValueError, AttributeError, AssertionError):
                    failed += 1
    finally:
        harvest.END = previous
    return dict(checkedAt=datetime.now(timezone.utc).isoformat(timespec="seconds"), checked=checked,
                added=added, failed=failed, remaining=len(rows)-checked-failed)
