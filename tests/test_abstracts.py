"""Offline checks. Permission must be explicit and belong to the same JATS article."""
import json
import sys
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import abstracts

BY = "https://creativecommons.org/licenses/by/4.0/"
CC0 = "https://creativecommons.org/publicdomain/zero/1.0/"


def record(**changes):
    return dict(dict(title="Drug delivery in vitro", authors=["A Author"], pmid="123",
                     doi="10.1234/aa", oaUrl="https://pmc.ncbi.nlm.nih.gov/articles/PMC456/"), **changes)


def jats(url=BY):
    return f"""<pmc-articleset><article><front><article-meta>
    <article-id pub-id-type="pmcid">PMC456</article-id>
    <article-id pub-id-type="doi">10.1234/AA</article-id>
    <article-id pub-id-type="pmid">123</article-id>
    <title-group><article-title>Drug delivery <italic>in vitro</italic>.</article-title></title-group>
    <permissions><license><license-p><ext-link xmlns:xlink="http://www.w3.org/1999/xlink"
      xlink:href="{url}">Terms</ext-link></license-p></license></permissions>
    <abstract><p>First paragraph.</p><p>Second <italic>paragraph</italic>.</p></abstract>
    </article-meta></front><body>Omit text {BY}</body></article></pmc-articleset>""".encode()


class Enrichment(TestCase):
    def test_full_grant(self):
        for license_url in [BY, CC0]:
            row = record()
            with patch.object(abstracts, "_request", return_value=jats(license_url)) as get:
                s = abstracts.enrich([row])
                self.assertEqual(s["added"], 1)
                self.assertEqual(row["licenseUrl"], license_url)
                self.assertEqual(row["abstract"], "First paragraph.\n\nSecond paragraph.")
                self.assertTrue(row["abstractLicenseProof"].startswith(row["oaUrl"]))
                self.assertEqual(row["authors"], ["A Author"])
                self.assertEqual(row["rights"], row["abstractRights"])
                abstracts.enrich([row])
                get.assert_called_once()

    def test_links_only(self):
        for url in ["cc by", BY.replace("4.0", "3.0"), BY.replace("by/", "by-nd/"),
                    BY.replace("by/", "by-nc/"), BY.replace("org/", "org.evil/")]:
            r = record()
            with patch.object(abstracts, "_request", return_value=jats(url)):
                self.assertEqual(abstracts.enrich([r])["linked"], 1)
                self.assertFalse(r.get("abstract"))
                self.assertEqual(abstracts.enrich([r])["checked"], 0)

    def test_no_changes_to_protected_rows(self):
        for r in [record(abstract="existing"), record(abstractOriginalOnly=True),
                  record(abstractOriginalLookup={"pmid": "123"}), record(licenseUrl=BY.replace("by/", "by-nd/"))]:
            old = r.copy()
            with patch.object(abstracts, "_request") as fetch:
                abstracts.enrich([r])
                fetch.assert_not_called()
            self.assertEqual(old, r)

    def test_identity_and_permissions(self):
        for r in [record(doi="10.1234/different"), record(pmid="888"), record(title="Different title"),
                  record(authors=[])]:
            with patch.object(abstracts, "_request", return_value=jats()):
                self.assertEqual(abstracts.enrich([r])["added"], 0)
                self.assertFalse(r.get("abstract"))

    def test_europe_pmc_unversioned_listing_is_not_a_grant(self):
        entry = dict(id="123", source="MED", doi="10.1234/aa", title="Drug delivery in vitro",
                     abstractText="Original abstract", license="cc by")
        row = record(oaUrl="", pmid="")
        with patch.object(abstracts, "_request", return_value=json.dumps({"resultList": {"result": [entry]}})):
            status = abstracts.enrich([row])
        self.assertEqual(status["linked"], 1)
        self.assertFalse(row.get("abstract"))
        self.assertEqual(row["abstractUrl"], "https://pubmed.ncbi.nlm.nih.gov/123/#abstract")

    def test_budget_and_failure(self):
        row = record()
        with patch.object(abstracts, "_request", side_effect=TimeoutError):
            self.assertEqual(abstracts.enrich([row], budget=0)["remaining"], 1)
            self.assertEqual(abstracts.enrich([row])["failed"], 1)
            self.assertFalse(row.get("abstract"))
