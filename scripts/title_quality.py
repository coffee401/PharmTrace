"""Conservative rejection rules for machine-generated titles, not a human review."""
from collections import Counter
import re
import unicodedata
from pathlib import Path
import json

if __package__:
    from .abstract_quality import _norm, _quantities, _doses, _claims
else:
    from abstract_quality import _norm, _quantities, _doses, _claims

# Keep the spelling and case of identifiers, including charges and Greek letters.
# Do not mistake title case, common connecting words or Roman phase numbers for genes.
IDENTIFIER = (
    r"(?<![A-Za-z0-9])(?:"
    r"[A-Za-zα-ωΑ-Ω]+[0-9][A-Za-z0-9]*|"
    r"[A-Z]{2,}[A-Za-z0-9]*|"
    r"[a-z]+[A-Z][A-Za-z0-9]*|[A-Z][a-z]+[A-Z][A-Za-z0-9]*|"
    r"pH|[α-ωΑ-Ω])"
    r"(?:[-‐‑–](?:[A-Z0-9]+|[α-ωΑ-Ω]))*(?:\+|⁺)?(?![A-Za-z0-9])"
)
CODE = re.compile(IDENTIFIER)
NUMBER = r"\d+(?:[.,]\d+)*(?:\s*[%％])?"
QUANTITY = r"(?<![A-Za-z0-9])" + NUMBER + r"(?:\s*(?:[μµmunpk]?g|[μµmunp]?M|[μµmunp]?mol|[μµmunp]?L|mL|ml|nm|mm|cm|kDa|Da|°C|Gy|IU)(?:/(?:kg|mL|ml|L|h|day))?(?![A-Za-z]))?"
UNITS = re.compile(QUANTITY)
STOP = set("A AN THE OF AND IN ON WITH OR FOR TO FROM AS BY AT VIA IS ARE NOT I II III IV VI VII VIII IX XI XII".split())
HAN = re.compile(r"[\u3400-\u9fff]")
BAD = re.compile(r"^(?:An|The|A)\s+|经皮管理|药物交付|新安非他明|万科霉素|斯大菲洛球菌|纳诺齐梅|微滑动|微滑极化|真[- ]世界|转录效率(?=转染)|药物[- ]凝血气球|等离子体峰|反射性(?:队列|Cohort)|血型恶性反应|药物[- ]阻塞剂")
ANCHORS = (
    (r"neoantigens?", "新抗原"), (r"vancomycin", "万古霉素"),
    (r"microneedles?", "微针"), (r"hydrogels?", "水凝胶|凝胶"),
    (r"liposom(?:e|es|al)", "脂质体|脂质囊泡"),
    (r"nanoparticles?", "纳米颗粒|纳米粒|纳米微粒"),
    (r"nanozymes?", "纳米酶"), (r"transfection", "转染"),
    (r"microglia[l]?", "小胶质"), (r"exosomes?", "外泌体|细胞外囊泡"),
    (r"bioavailability", "生物利用度|生物可利用性"),
    (r"pharmacokinetics?", "药代|药动|药物动力|药物代谢动力"),
    (r"preclinical", "临床前|非临床|临床前期"),
    (r"randomi[sz]ed", "随机"), (r"retrospective", "回顾"),
    (r"prospective", "前瞻"), (r"placebo", "安慰剂"),
    (r"meta[- ]analysis", "荟萃|[Mm]eta|元分析"),
)
ANCHORS = [(re.compile(r"(?<![a-z])" + en + r"(?![a-z])", re.I), re.compile(zh)) for en, zh in ANCHORS]


def normalize(value):
    return unicodedata.normalize("NFKC", value).translate(str.maketrans("‐‑–−", "----"))


# Prefer long phrases (e.g. oral microbiome) over word-for-word replacements.
PHARMA_TERMS = json.loads((Path(__file__).resolve().parents[1] /
                           "config/pharma-terms.json").read_text(encoding="utf-8"))
TERM_KEYS = sorted(PHARMA_TERMS, key=len, reverse=True)
TERM_PATTERN = re.compile(
    r"(?<![a-z0-9])(?:" + "|".join(
        f"(?P<T{i}>" + re.escape(key).replace(r"\ ", r"[-\s]+")
        + ("" if key.endswith("s") else "s?") + ")" for i, key in enumerate(TERM_KEYS)
    ) + r")(?![a-z0-9])", re.I)
TERM_VALUES = [tuple(normalize(s).lower() for s in PHARMA_TERMS[k].split("|")) for k in TERM_KEYS]
# False friends must be conditioned on context. Protein translation and
# transport vehicles, for instance, can legitimately appear in the index.
MIXUPS = [
    (re.compile(r"\b(?:" + en + r")\b", re.I), re.compile(zh)) for en, zh in (
        ("deliver(?:y|ies|ing|ed)", "交付|交货|快递|送货|外卖"),
        ("novel", "小说"), ("patch(?:es)?", "补丁"), ("scaffolds?", "脚手架"),
        ("microfluidics?", "微氟|微软流体"), ("surfactants?", "冲浪剂"),
        ("metal[- ]organic", "金属-?组织"), ("lipids?", "利皮德"),
        ("low[- ]dose", "低糖"),
        ("hydrophilic", "亲脂性|疏水性"), ("hydrophobic", "亲水性"),
        ("oral (?:microbiome|microbiota|cavity|health|mucosa)", "口服微生|口头微生"),
        ("cellular uptake", "电池摄取"), ("engineered", "工程师"),
        ("vehicles?", "车辆|交通工具"), ("translational", "翻译"),
    )
]
DIRECTION = (
    (r"\b(?:increas(?:e[ds]?|ing)|rose|enhanc(?:e[ds]?|ing)|upregulat(?:ion|ed|es))\b", r"上调|升高|上升|增强|提高|增加|提升|增多|改善|促进"),
    (r"\b(?:decreas(?:e[ds]?|ing)|fell|reduc(?:e[ds]?|ing)|downregulat(?:ion|ed|es))\b", r"下调|降低|下降|减少|减弱|抑制|减轻|削弱|减小|缓解"),
)


def term_issue(src, dst):
    compact = re.sub(r"\s+", "", dst).lower()
    for hit in TERM_PATTERN.finditer(src):
        if not any(term in compact for term in TERM_VALUES[int(hit.lastgroup[1:])]):
            return "关键术语缺失或误译：" + hit.group()
    if re.search(r"根塔米琴|阿莫西西林|硅气|多子珠|金枪鱼蛋白质蛋白质", dst):
        return "疑似专业术语误译"
    for en, zh in MIXUPS:
        if not zh.search(dst) or not en.search(src):
            continue
        if "翻译" in zh.pattern and re.search(r"\b(?:post|co)[- ]?translational|protein |ribosom\w* |translation ", src, re.I):
            continue
        if "车辆" in zh.pattern and re.search(r"electric|traffic|road|motor|aircraft|aerial|autonomous", src, re.I):
            continue
        if "亲" in zh.pattern and re.search(r"hydrophilic", src, re.I) and re.search(r"hydrophobic", src, re.I):
            continue
        return "疑似跨领域误译"
    return ""


def direction_issue(src, dst):
    a, b = _claims(src, False), _claims(dst, True)
    for k in a.keys() & b.keys():
        if a[k] and b[k] and (a[k][0] * b[k][0] < 0 or
                               (a[k][2] and b[k][2] and a[k][2] != b[k][2])):
            return True
    source_sign = [bool(re.search(en, src, re.I)) for en, _ in DIRECTION]
    target_sign = [bool(re.search(zh, dst)) for _, zh in DIRECTION]
    return sum(source_sign) == sum(target_sign) == 1 and source_sign != target_sign


def _measurements(text):
    # Formula subscripts beside "纳米颗粒" are not measurements in nanometres.
    text = re.sub(r"纳米(?=颗粒|粒|微粒|晶|材料|载体|片|花|盘|胶|系统|纤维|棒|管|药|制剂|组装|复合)", "微型", text)
    text = re.sub(r"克(?=拉夫|隆|罗恩|林霉素)", "K", text)
    text = re.sub(r"(?<=\d)-(?=hours?\b|days?\b|minutes?\b|seconds?\b|mg\b|nm\b)", " ", text, flags=re.I)
    text = re.sub(r"(?<=\d)年(?=[-至到]\d{4})", "", text)
    text = re.sub(r"(?<=[肽酶素酸体苷酯基子胞白])-([0-9])", r" \1", text)
    return _norm(text)


def identifiers(text):
    return Counter(word for word in CODE.findall(text) if word not in STOP)


def assess(title, zh):
    """Empty means no detected issue. Never treat this as semantic verification."""
    if not isinstance(title, str) or not title.strip():
        return "缺少原题"
    if not isinstance(zh, str) or not HAN.search(zh):
        return "未生成中文题名"
    source, target = normalize(title), normalize(zh)
    if re.search(r"(?<![A-Za-z0-9])X\s*\d{3,}|<unk>|�|https?://", target, re.I) and not re.search(r"\bX\d{3,}", source):
        return "残留占位符或乱码"
    if BAD.search(target):
        return "疑似专业术语误译"
    if re.search(r"(.{3,28})\1{2,}|([\u4e00-\u9fff])\2{3,}", target):
        return "出现异常重复"
    src, dst = _measurements(source), _measurements(target)
    if _quantities(src) != _quantities(dst):
        return "数值、范围、百分比或比较符不一致"
    if _doses(src) != _doses(dst):
        return "剂量或单位不一致"
    reason = term_issue(source, target)
    if reason:
        return reason
    if direction_issue(source, target):
        return "作用方向或指标数值可能相反"
    if re.search(r"(?<![A-Za-z])(?:An|The|an|the|using|based|with|from|into|and|versus|among|through|between|towards?)(?![A-Za-z])", target):
        return "英文片段未翻译"
    if identifiers(source) - identifiers(target):
        return "化学式或缩写缺失"
    if re.search(r"\b(without|not|fails? to)\b", source, re.I) and not re.search("不|无|未|非|缺乏|避免|无需|失败|而非", target):
        return "原题否定词可能遗漏"
    if any(en.search(source) and not cn.search(target) for en, cn in ANCHORS):
        return "关键术语缺失或误译"
    if len(source) >= 90 and len(re.sub(r"\s", "", target)) < len(source) * .17:
        return "译文疑似截断"
    if len(target) > max(60, len(source) * 1.4):
        return "译文异常冗长"
    words = re.findall(r"(?<![A-Za-z])[A-Za-z]{4,}(?![A-Za-z])", target)
    fragments = [w for w in words if (w.islower() or w.istitle()) and w.lower() not in ("meta", "covid")]
    if len(fragments) >= 3 or any(w.lower() in {
        "formulation", "formulations", "generation", "spectrometry", "studies", "drug", "novel", "release", "mechanisms", "therapy", "applications",
        "versus", "drive", "risk", "linked", "targeting", "cohort", "delivery",
        "potentiate", "vitro", "vivo", "induced", "treatment", "based", "using",
        "effect", "responsive", "dopped", "conceptioned", "therapeutic", "study"
    } for w in fragments):
        return "英文片段未翻译"
    return ""
