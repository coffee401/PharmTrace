"""No model, network calls or cached data needed."""
import sys
from pathlib import Path
from unittest import TestCase

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from abstract_quality import assess, translate_sections


# Shared synthetic examples exercise the stored and browser translation paths.
BAD_LOCAL = [
    ("Methods: We enrolled 80 patients. Results: 65 completed the trial.", "方法：纳入65例患者。结果：80例完成试验。"),
    ("The voltage was −21 ± 6 mV.", "电压为−21 ± 6毫瓦。"),
    ("AUC increased by 30%. Cmax decreased by 10%.", "AUC下降30%。Cmax上升10%。"),
    ("AUC increased by 30%. Cmax decreased by 10%.", "AUC增加10%。Cmax下降30%。"),
    ("AUC did not increase. Cmax increased.", "AUC增加。Cmax未增加。"),
    ("AUC was stable. Changes were not observed in either group.", "AUC稳定。Changes were not observed in either group."),
    ("Dose: 5 mg/kg/day.", "剂量为5 mg/kg。"),
    ("The measurements were 1 mg and 2 mL.", "测得1 mL和2 mg。"),
    ("The voltage was 15 mV.", "电压为15 V。"),
]
GOOD_LOCAL = [
    ("Methods: We enrolled 80 patients. Results: 65 completed the trial.", "方法：纳入80例患者。结果：65例完成试验。"),
    ("The voltage was −21 ± 6 mV.", "电压为−21 ± 6毫伏。"),
    ("AUC increased by 30%. Cmax decreased by 10%.", "Cmax减少10%。AUC升高30%。"),
    ("AUC did not increase. Cmax increased.", "Cmax升高。AUC未增加。"),
    ("AUC increased by 30% and Cmax decreased by 10%.", "AUC增加30%，Cmax下降10%。"),
    ("Dose: 5 mg/kg/day.", "剂量为5毫克/千克/天。"),
    ("The measurements were 1 mg and 2 mL.", "测得2毫升和1毫克。"),
]


class AbstractQuality(TestCase):
    def test_claim_alignment(self):
        for source, candidate in BAD_LOCAL:
            with self.subTest(candidate=candidate):
                self.assertTrue(assess(source, candidate))
        for source, candidate in GOOD_LOCAL:
            with self.subTest(candidate=candidate):
                self.assertFalse(assess(source, candidate))

    def test_browser_alignment(self):
        import json
        import shutil
        import subprocess
        if not shutil.which("node"):
            self.skipTest("no Node runtime")
        script = """
            global.window = {};
            require('./abstract-check.js');
            const [bad, good] = JSON.parse(require('fs').readFileSync(0, 'utf8'));
            for(const pair of [...bad, ...good]){
                const verdict = window.validateAbstractTranslation(...pair);
                if(Boolean(verdict) !== bad.includes(pair))throw Error(JSON.stringify({pair,verdict}));
            }
        """
        subprocess.run(["node", "-e", script], cwd=Path(__file__).resolve().parents[1],
                       input=json.dumps([BAD_LOCAL, GOOD_LOCAL]), text=True, check=True)

    def test_missing_or_reversed_claims(self):
        for source, candidate in [
            ("Dose: 0.05 mg/kg", "剂量为0.5 mg/kg"),
            ("Dose: 5 μg/mL", "剂量为5 mg/mL"),
            ("Changed by 25%.", "变化为25。"),
            ("Drug metabolism decreased.", "药物代谢增加。"),
            ("Drug metabolism increased.", "药物代谢降低。"),
            ("Drug metabolism was evaluated.", "评价了药物。"),
            ("No significant difference was found.", "发现了显著差异。"),
            ("The dose did not change.", "剂量发生变化。"),
            ("P < 0.05", "比较结果 P > 0.05"),
            ("PLGA nanoparticles", "纳米颗粒"),
            ("Oral administration of the drug.", "药物的口服管理。"),
            ("A test article.", "本研究表明"),
            ("A test article.", "实验结果表明X101。"),
            ("A long test article. " * 20, "仅一个片段。"),
        ]:
            with self.subTest(candidate=candidate):
                self.assertTrue(assess(source, candidate))

    def test_equivalent_units_and_mixed_directions(self):
        for source, candidate in [
            ("Dose: 5 mg/kg.", "剂量：5毫克/千克。"),
            ("P ≤ 0.05", "比较结果 P <= 0.05"),
            ("A 25% increase", "增加25％。"),
            ("No significant difference", "差异无统计学意义。"),
            ("PLGA increased uptake and reduced toxicity.", "PLGA促进摄取并降低毒性。"),
        ]:
            self.assertFalse(assess(source, candidate))

    def test_draft_heading_and_terminology(self):
        from abstract_quality import clean_draft
        self.assertEqual(clean_draft("Abstract: The study.", "抽象本研究。"), "本研究。")
        self.assertEqual(clean_draft("Concept", "抽象概念"), "抽象概念")
        self.assertEqual(clean_draft("Mitochondrial fusion", "线粒体聚变"), "线粒体融合")
        self.assertTrue(assess("A reagent", "聚乙烯(PEI)"))

    def test_context_terms_in_abstracts(self):
        from translate import protect, restore
        src = "The oral microbiome and innate immune system"
        self.assertTrue(assess(src, "口服微生物和内生免疫系统"))
        self.assertFalse(assess(src, "口腔菌群和固有免疫系统"))
        self.assertTrue(assess("The oral microbiome", "口腔微生物组型机车"))
        self.assertTrue(assess("Delivery of medicines", "毒品交付"))
        tokens, words = protect(src, abstract=True)
        self.assertEqual(restore(tokens, words), "The 口腔微生物组 and 先天免疫系统")

    def test_sections_or_error(self):
        parts = {"The trial began.": "试验开始。", "Uptake increased.": "摄取增加。"}
        source = "Methods: The trial began.\n\nResults: Uptake increased."
        result = translate_sections(parts.get, source)
        self.assertEqual(result, "方法：试验开始。\n\n结果：摄取增加。")
        with self.assertRaises(ValueError):
            translate_sections(parts.get, source + " Missing.")

    def test_signed_quantities_and_intervals(self):
        for source, candidate in [
            ("Change: −2.4%", "变化为2.4％"),
            ("Dose ≥ 4 mg", "剂量 > 4 mg"),
            ("AUC < 9", "AUC 大于9"),
            ("P = .05", "检验 P < .05"),
            ("CI: -4 to -1", "置信区间为−4至1"),
            ("Levels: 2–5 and 10–15", "数值为2–15和10–5"),
            ("Values: 2–5", "数值为2和5"),
            ("1.2E-3 M", "浓度为1.2e3 M"),
            ("24 hours", "时间为24分钟"),
            ("Mean: 2 ± 1", "均值为2-1"),
        ]:
            with self.subTest(source=source):
                self.assertTrue(assess(source, candidate))

    def test_equivalent_signs_and_numeric_notation(self):
        for source, candidate in [
            ("p < .05", "结果 P < 0.05"),
            ("Values −.5 to −.2", "区间为 -0.5 至 -0.2"),
            ("CI: −3.2–−1.0", "置信区间为−3.2～−1.0"),
            ("Dose: 2–5 µg/mL", "剂量2至5微克/毫升"),
            ("At least 2 hours", "至少2小时"),
            ("Value >= 0.4", "数值不低于 .4"),
            ("Between 5–10%", "范围5%到10％"),
            ("Duration: 7 days.", "持续时间7天。"),
            ("Volume: .5 μL.", "体积为0.5微升。"),
            ("Level: 3.4e+2", "水平为3.4E2"),
        ]:
            with self.subTest(source=source):
                self.assertFalse(assess(source, candidate))
