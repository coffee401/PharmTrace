"""Conservative rejection rules for machine-generated titles, not a human review."""
from collections import Counter
import re
import unicodedata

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
    numbers = lambda s: Counter(re.findall(r"\d+(?:\.\d+)?|%", s))
    if numbers(source) != numbers(target):
        return "数值或百分号不一致"
    # Check the unit paired with a dose, not just the set of numbers.
    for dose in UNITS.findall(source):
        if re.search(r"[a-zA-Zμ]", dose) and re.sub(r"\s", "", dose) not in re.sub(r"\s", "", target):
            return "剂量或单位不一致"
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
        "versus", "drive", "risk", "linked", "targeting", "cohort", "delivery",
        "potentiate", "vitro", "vivo", "induced", "treatment", "based", "using",
        "effect", "responsive", "dopped", "conceptioned", "therapeutic", "study"
    } for w in fragments):
        return "英文片段未翻译"
    return ""
