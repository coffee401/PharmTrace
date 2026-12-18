"""Offline regressions for observed machine title failures and legacy feed records."""
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from title_quality import assess
from translate import LEGACY_KEY, fingerprint, protect, restore, translate


class TitleQuality(unittest.TestCase):
    def test_known_failures(self):
        for title, zh in [
            ("Covalent modifications into neoantigen prodrugs", "共价变异为新安非他明前药"),
            ("Tumor immunotherapy via MOTIVE", "通过MOTION的肿瘤免疫治疗"),
            ("Phase 3 COR trials", "三级COR试验"),
            ("Drug delivery without toxicity", "有毒药物递送"),
            ("Vancomycin in hydrogels", "万科霉素水凝胶"),
            ("Drug delivery", "药物递送X101"),
            ("H2O2 degradation", "H2O分解"),
            ("A 0.5 mg dose", "0.5 g 剂量"),
            ("A 10% solution", "10 溶液"),
            ("Test", "药物递送药物递送药物递送"),
            ("Test", "No translation"),
        ]:
            with self.subTest(zh=zh):
                self.assertTrue(assess(title, zh))

    def test_term_context_and_residue(self):
        for en, zh in [
            ("Microfluidic synthesis of silica", "微氟合成硅气"),
            ("An interfacial surfactant", "界面冲浪剂"),
            ("Measles neutralization tests", "麻疹中和测试"),
            ("Multiplex bead assay", "多子珠测定"),
            ("Gentamicin and amoxicillin", "根塔米琴及阿莫西西林"),
            ("Resveratrol and piceid", "resveratrol和Piceid"),
            ("Gout and hyperuricemia", "高血压和高血压"),
            ("Poorly water-soluble tablets", "水溶性片剂"),
            ("Novel patch", "小说补丁"),
            ("New formulations", "新型制剂-An 研究"),
            ("Drug delivery", "药物 delivery"),
            ("Translational medicine", "翻译医学"),
            ("In vitro studies", "体内研究")
        ]:
            with self.subTest(en=en):
                self.assertTrue(assess(en, zh))
        for en, zh in [
            ("Silica microfluidics", "二氧化硅微流控技术"),
            ("Measles and rubella neutralization tests", "麻疹与风疹中和试验"),
            ("Resveratrol and piceid with gentamicin", "白藜芦醇和虎杖苷与庆大霉素"),
            ("Protein translational regulation", "蛋白质翻译调控"),
            ("Oral administration", "口服给药"),
            ("Vitamin A in adults", "成人维生素 A")
        ]:
            with self.subTest(en=en):
                self.assertFalse(assess(en, zh))

    def test_signs_and_directions(self):
        for en, zh in [
            ("Rate ≥ 2%", "发生率低于2%"),
            ("Change −3%", "变化为3%"),
            ("Dose 3–5 mg", "剂量5到3 mg"),
            ("AUC increased by 5%", "AUC下降5%"),
            ("AUC increased by 5% and Cmax decreased by 3%", "AUC增加3%，Cmax下降5%"),
            ("Controls received 5 mg and 3 mL", "对照为5 mL与3 mg"),
        ]:
            with self.subTest(en=en):
                self.assertTrue(assess(en, zh))
        self.assertFalse(assess("Levels <= 5 mg", "水平≤5毫克"))
        self.assertFalse(assess("Rate 10-20%", "比率10%至20%"))
        self.assertFalse(assess("Fe3O4 nanoparticles", "Fe3O4 纳米颗粒"))
        self.assertFalse(assess("24-hour study", "24小时研究"))
        self.assertFalse(assess("Effects of IL-6", "IL-6 的作用"))

    def test_terms_and_identity(self):
        title = "mRNA delivery with PLGA, H2O2, 5 mg/kg and 10% hydrogel"
        encoded, words = protect(title)
        self.assertTrue({"mRNA", "PLGA", "H2O2", "5 mg/kg", "10%", "水凝胶"} <= set(words.values()))
        self.assertIn("H2O2", restore(encoded, words))
        self.assertFalse(assess(title, "借助 PLGA、H₂O₂、5 mg/kg 和 10％ 水凝胶递送 mRNA"))
        self.assertFalse(assess("CD4+ T cells and TGF-β", "CD4⁺ T 细胞与 TGF-β"))
        self.assertIn("金黄色葡萄球菌", restore(*protect("Staphylococcus aureus")))

    def test_rejected_output_and_retry(self):
        row = dict(doi="a", title="PLGA for drug delivery")
        engine = Mock(side_effect=["药物递送", "PLGA 用于药物递送"])
        self.assertEqual(translate([row], factory=lambda: engine)[1], 1)
        self.assertEqual(engine.call_count, 2)
        self.assertTrue(row["titleZhHash"])
        row["titleZh"] = "药物递送"
        self.assertEqual(translate([row], factory=lambda: lambda _: "药物递送")[0], "partial")
        self.assertFalse(row.get("titleZh"))
        self.assertFalse(row.get("titleZhHash"))
        self.assertTrue(row["titleZhIssue"])
        self.assertEqual(row["title"], "PLGA for drug delivery")

    def test_legacy_fingerprint_and_editorial_override(self):
        row = dict(doi="a", title="PLGA in hydrogels", titleZh="水凝胶中的 PLGA")
        row["titleZhHash"] = fingerprint(row, "title", LEGACY_KEY)
        original = row.copy()
        other = dict(doi="b", title="PLGA in hydrogels", titleZh="人工译名")
        self.assertEqual(translate([row, other], budget=0)[0], "ok")
        self.assertEqual(row, original)
        self.assertEqual(other["titleZh"], "人工译名")
        row["title"] += " updated"
        self.assertEqual(translate([row], budget=0)[0], "partial")
        self.assertFalse(row.get("titleZh"))
