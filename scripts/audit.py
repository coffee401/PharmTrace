"""At most 12 known DOI/PMID checks; no recall estimate or writes to live data."""
import argparse
import json
from xml.etree import ElementTree as ET
from harvest import label, doi_id, fetch, pubmed_row, crossref_row, text
from update import DATA, config, read_feed


def fixtures():
    return (config("curated") + config("extra") + config("recent") or read_feed(DATA).get("papers", []))[:12]


def replay():
    examples=fixtures()
    misses=[]
    for p in examples:
        row={"title":p["title"],"journal":p["journal"]}
        if not label(row,[],p.get("abstract","")):
            misses.append((p["doi"],p["title"]))
    return len(examples)-len(misses),len(examples),misses


def live():
    rows=fixtures()
    by_id={str(p["pmid"]):p for p in rows if str(p.get("pmid","")).isdigit()}
    received={}
    if by_id:
        raw=fetch("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi",
                  dict(db="pubmed", id=",".join(by_id), retmode="xml",tool="umbrella"),timeout=35)
        for e in ET.fromstring(raw).findall("PubmedArticle"):
            pmid=text(e.find("./MedlineCitation/PMID"))
            doi=doi_id(text(e.find('./PubmedData/ArticleIdList/ArticleId[@IdType="doi"]')))
            expected=doi_id(by_id[pmid]["doi"])
            if doi!=expected:
                print("identifier mismatch",pmid,doi,expected)
                continue
            received[expected]=pubmed_row(e)
    for p in rows:
        if p.get("pmid"):
            continue
        doi=doi_id(p["doi"])
        if not doi:
            continue
        data=json.loads(fetch("https://api.crossref.org/works/"+doi,{}))["message"]
        if doi_id(data.get("DOI"))==doi:
            received[doi]=crossref_row(data)
    print(f"{len(received)}/{len(rows)} public identifiers resolved")
    n=0
    for p in rows:
        row=received.get(doi_id(p["doi"]))
        if not row:
            print("not returned or not selected:", p["doi"])
        else:
            n+=1
            if row["date"]!=p["date"]:
                print("date differs",p["doi"],row["date"],p["date"])
    print(f"{n}/{len(rows)} passed classification on retrieved records; direct lookup, not search recall.")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--live",action="store_true",help="Send known DOI/PMID identifiers to the two sources")
    if parser.parse_args().live:
        live()
    else:
        hits,total,misses=replay()
        print(f"{hits}/{total} positive controls retained. This is NOT a database recall estimate.")
        for doi,title in misses:
            print(doi,title)

