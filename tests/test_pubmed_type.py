"""Publication types should survive XML import without guessing missing metadata."""
from pathlib import Path
import sys
import unittest
import xml.etree.ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import harvest


def row(*kinds):
    doc = ET.fromstring("""
      <PubmedArticle><MedlineCitation><PMID>12345</PMID><Article>
      <Journal><Title>Fixture journal</Title></Journal>
      <ArticleTitle>Controlled release</ArticleTitle>
      <ArticleDate DateType="Electronic"><Year>2021</Year><Month>08</Month><Day>05</Day></ArticleDate>
      <PublicationTypeList/>
      </Article></MedlineCitation></PubmedArticle>
    """)
    for kind in kinds:
        ET.SubElement(doc.find(".//PublicationTypeList"), "PublicationType").text = kind
    return harvest.pubmed_row(doc)


class PubmedArticleType(unittest.TestCase):
    def test_generic_and_protocol_tags(self):
        for kinds in ([], ["Journal Article"], ["Research Support, Non-U.S. Gov't"],
                      ["Clinical Trial Protocol", "Clinical Trial"], ["Randomized Controlled Trial as Topic"]):
            with self.subTest(kinds=kinds):
                self.assertEqual(row(*kinds)["type"], "")

    def test_study_design(self):
        for kind in ("Clinical Trial, Phase II", "Observational Study", "Randomized Controlled Trial",
                     "Clinical Study", "Comparative Study", "Validation Study"):
            with self.subTest(kind=kind):
                self.assertEqual(row("Journal Article", kind)["type"], "研究论文")

    def test_review_precedence(self):
        for kind in ("Review", "Systematic Review", "Meta-Analysis", "Network Meta-Analysis", "Scoping Review"):
            with self.subTest(kind=kind):
                self.assertEqual(row("Comparative Study", kind)["type"], "综述")

    def test_invalidations_and_promotions_excluded(self):
        for kind in ("Retracted Publication", "Published Erratum", "News", "Advertisement", "Editorial"):
            with self.subTest(kind=kind):
                self.assertIsNone(row("Review", kind))
