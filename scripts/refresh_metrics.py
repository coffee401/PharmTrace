"""Refresh explicitly authorized, public journal metric facts without touching literature capture."""
import argparse
from copy import deepcopy
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, HTTPRedirectHandler, build_opener

from metrics import apply_metrics, codes, issn
from update import read_feed, write_feed
from harvest import ROOT

AGENT = "UmbrellaJIF"
USER_AGENT = AGENT + "/1.0 (monthly public journal metrics)"
MAX_BYTES = 3_000_000
HOST = "www.mdpi.com"
SOURCE_LABEL = "MDPI 期刊官网"
TERMS = "https://www.mdpi.com/about/termsofuse/"
VALUE = re.compile(r"(?P<value>[0-9]{1,3}(?:\.[0-9])?)\s*\((?P<year>(?:19|20)[0-9]{2})\)")
ISSN_SHAPE = re.compile(r"(?<![0-9A-Z])[0-9]{4}-[0-9]{3}[0-9X](?![0-9A-Z])", re.I)
BLOCKED = re.compile(r"(?:checking your browser|verify you are human|captcha|access denied)", re.I)


class Refuse(ValueError):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kw):
        raise Refuse("redirect refused")


def endpoint(url):
    parsed = urlsplit(url)
    if (parsed.scheme, parsed.netloc) != ("https", HOST) or parsed.query or parsed.fragment or parsed.username:
        raise Refuse("non-approved endpoint")
    return parsed


def read_page(url, accept):
    endpoint(url)
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": accept})
    with build_opener(NoRedirect).open(request, timeout=12) as response:
        if response.status != 200:
            raise Refuse("unexpected HTTP status")
        expected = {"text/plain"} if accept == "text/plain" else {"text/html", "application/xhtml+xml"}
        if response.headers.get_content_type() not in expected:
            raise Refuse("unexpected response type")
        data = response.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise Refuse("response exceeded size limit")
        enc = response.headers.get_content_charset() or "utf-8"
        return data.decode(enc,"strict")


def robot_rules(body):
    # Parse common publisher robots patterns (including * and $) conservatively;
    # respect both generic rules and rules naming this bot, without any bypass.
    groups, agents, rules = [], [], []
    for line in body.splitlines():
        key, sep, value = line.split("#",1)[0].partition(":")
        if not sep:
            continue
        key, value = key.strip().lower(), value.strip()
        if key == "user-agent":
            if rules:
                groups.append((agents,rules)); agents,rules=[],[]
            agents.append(value.lower())
        elif key in ("allow","disallow") and agents:
            if value:
                rules.append((key,value))
    if agents:
        groups.append((agents,rules))
    if not groups:
        raise Refuse("robots rules unavailable")
    def allows(path):
        # A generic Allow can never cancel a bot-specific Disallow, even if
        # its path is longer. Require each relevant group category to permit.
        for bucket in ("*",AGENT.lower()):
            candidates=[]
            for names,rules in groups:
                if bucket not in names:
                    continue
                for verb,pattern in rules:
                    anchored=pattern.endswith("$")
                    pattern=pattern[:-1] if anchored else pattern
                    expr=re.escape(pattern).replace(r"\*", ".*")+("$" if anchored else "")
                    if re.match(expr,path):
                        candidates.append((len(pattern.replace("*","")),verb))
            if candidates:
                deepest=max(length for length,_ in candidates)
                if any(length==deepest and verb=="disallow" for length,verb in candidates):
                    return False
        return True
    return allows


def plan(source):
    if not isinstance(source,dict) or source.get("provider") != "mdpi-imprint" or source.get("accessBasis") != TERMS:
        raise Refuse("source not approved for automatic reading")
    url = source.get("address","")
    if not re.fullmatch(r"/journal/[a-z0-9-]{1,50}/imprint", endpoint(url).path):
        raise Refuse("non-approved route")
    if not source.get("journal") or not issn(source.get("issn")) or not codes(source):
        raise Refuse("unverified source identity")
    return url


class Imprint(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.cell=None
        self.row=None
        self.rows=[]
        self.title=[]
        self.named=None
        self.skip=None

    def handle_starttag(self, tag, attrs):
        if self.skip:
            return
        if tag in ("script","style","template","noscript"):
            self.skip=tag
            return
        if tag in ("title","h1"):
            self.named=tag
        elif tag=="tr":
            self.row=[]
        elif tag in ("th","td") and self.row is not None:
            self.cell=[]

    def handle_endtag(self, tag):
        if self.skip:
            if tag==self.skip:
                self.skip=None
            return
        if self.named==tag:
            self.named=None
        if tag in ("th","td") and self.cell is not None and self.row is not None:
            self.row.append(" ".join("".join(self.cell).split()))
            self.cell=None
        elif tag=="tr" and self.row is not None:
            if len(self.row)==2:
                self.rows.append(self.row)
            self.row=None

    def handle_data(self, data):
        if self.skip:
            return
        if self.cell is not None:
            self.cell.append(data)
        if self.named:
            self.title.append(data.strip())


def official_metric(content, source, year_now):
    parsed = Imprint()
    parsed.feed(content)
    title=" ".join(parsed.title)
    if BLOCKED.search(title):
        raise Refuse("publisher access challenge")
    named = re.escape(source["journal"])
    exact = {val.casefold() for key,val in parsed.rows if key.casefold()=="full journal title"}
    if exact!={source["journal"].casefold()} or not re.search(r"(?<!\w)"+named+r"(?!\w)",title,re.I):
        raise Refuse("journal name mismatch")
    seen = {issn(token) for key,val in parsed.rows
            if re.fullmatch(r"(?:online\s+|electronic\s+|print\s+)?(?:e-?)?issn(?:\s+\((?:online|electronic|print)\))?",key,re.I)
            for token in ISSN_SHAPE.findall(val)}
    if not seen.intersection(codes(source)):
        raise Refuse("ISSN missing or mismatched")
    possible = []
    for label,data in parsed.rows:
        if label.casefold() not in ("impact factor","journal impact factor"):
            continue
        found = VALUE.fullmatch(data)
        if not found:
            raise Refuse("value lacks exact metric year")
        year, value = int(found["year"]),float(found["value"])
        if not 1990 <= year < year_now or not 0 <= value < 1000:
            raise Refuse("year or value out of bounds")
        possible.append((year,value))
    if not possible:
        raise Refuse("explicit one-year impact factor missing")
    year = max(y for y,_ in possible)
    values = {v for y,v in possible if y==year}
    if len(values)!=1:
        raise Refuse("conflicting same-year values")
    return year,values.pop()


def diagnostic(exc):
    if isinstance(exc,HTTPError):
        return "HTTP "+str(exc.code)
    if isinstance(exc,Refuse):
        return str(exc)
    if isinstance(exc,TimeoutError):
        return "timeout"
    return "source offline or invalid response"


def refresh(entries, sources, now, fetch=read_page):
    current = {}
    for row in entries:
        key = issn(row.get("issn"))
        if not key or key in current:
            raise Refuse("duplicate or invalid stored journal identity")
        current[key] = deepcopy(row)
    base = set(current)
    date = now.isoformat(timespec="seconds")
    status = dict(checkedAt=date, confirmed=0, updated=0, retained=0, failed=0, enabled=len(sources), total=0, rows=[])
    wanted = set()
    robots = None
    robot_error = None
    for source in sources:
        key = issn(source.get("issn"))
        if not key or key in wanted:
            raise Refuse("duplicate or invalid approved journal identity")
        wanted.add(key)
        previous=current.get(key)
        try:
            url=plan(source)
            if previous and not codes(previous).intersection(codes(source)):
                raise Refuse("cached ISSN conflict")
            if robots is None and robot_error is None:
                try:
                    robots=robot_rules(fetch(f"https://{HOST}/robots.txt","text/plain"))
                except (Refuse, HTTPError, URLError, OSError, UnicodeError, LookupError) as exc:
                    robot_error="robots not verified: "+diagnostic(exc)
            if robot_error:
                raise Refuse(robot_error)
            if not robots(endpoint(url).path):
                raise Refuse("robots excludes this route")
            with_year = official_metric(fetch(url,"text/html"),source,now.year)
            year,value=with_year
            if previous and year<previous["year"]:
                raise Refuse("publisher still shows older metric year")
            if previous and year==previous["year"] and value!=previous["value"]:
                raise Refuse("same-year metric conflicts with prior checked value; verify manually")
            changed = previous is None or year != previous["year"] or value != previous["value"]
            item=dict(previous or {},journal=source["journal"],issn=key,aliases=source.get("aliases",[]),
                      source=SOURCE_LABEL,url=url,year=year,value=value,
                      checkedAt=date,checkStatus="confirmed")
            if changed:
                item["lastChangedAt"]=date
                status["updated"]+=1
            current[key]=item
            status["confirmed"]+=1
            state="confirmed"
            reason="newer annual metric" if changed else "same annual metric independently confirmed"
        except (Refuse, HTTPError, URLError, OSError, UnicodeError, LookupError) as exc:
            status["failed"]+=1
            reason=diagnostic(exc)
            state="retained" if previous else "missing"
            if previous:
                current[key]["checkStatus"]="retained"
                status["retained"]+=1
        last=current.get(key,{})
        status["rows"].append(dict(journal=source["journal"],issn=key,status=state,reason=reason,
                                   year=last.get("year"),sourceUrl=last.get("url",source["address"])))
    for key in sorted(base-wanted):
        row=current[key]
        # Official values kept, but no unauthorized website probe for these publishers.
        status["rows"].append(dict(journal=row["journal"],issn=key,status="manual",
                                   reason="automatic source not authorized or not configured",
                                   year=row["year"],sourceUrl=row["url"]))
    status["total"]=len(current)
    status["directory"]=len(base | wanted)
    status["manual"]=len(base-wanted)
    return list(current.values()),status


def run(repo=ROOT):
    conf=repo/"config/metrics.json"
    sources=json.loads((repo/"config/metrics-sources.json").read_text(encoding="utf-8"))["allowed"]
    feed=repo/"data/feed.js"
    old=read_feed(feed)
    if not old.get("papers"):
        raise Refuse("invalid existing publication index")
    rows, status=refresh(json.loads(conf.read_text(encoding="utf-8")),sources,datetime.now(timezone.utc))
    result=deepcopy(old)
    apply_metrics(result["papers"],rows)
    result["metricRefresh"]=status
    for previous,next_paper in zip(old["papers"],result["papers"],strict=True):
        if {k:v for k,v in previous.items() if k!="jif"} != {k:v for k,v in next_paper.items() if k!="jif"}:
            raise Refuse("JIF task attempted to change publication evidence")
    data = json.dumps(rows,ensure_ascii=False,indent=2,allow_nan=False)+"\n"
    with TemporaryDirectory(dir=repo) as t:
        temp=Path(t)
        write_feed(result,temp/"feed.js")
        (temp/"metrics.json").write_text(data,encoding="utf-8")
        (temp/"feed.js").replace(feed)
        (temp/"metrics.json").replace(conf)
    print("JIF source check",status["checkedAt"],flush=True)
    for key in ("enabled","confirmed","updated","retained","failed","manual","total"):
        print(key,status[key],flush=True)
    for r in status["rows"]:
        if r["status"]!="manual":
            print(r["journal"],r["issn"],r["status"],r["year"],r["reason"],flush=True)
    return status


if __name__ == "__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--repo",type=Path,default=ROOT,help="Target checkout (default: bundled repo)")
    run(cli.parse_args().repo.resolve())
