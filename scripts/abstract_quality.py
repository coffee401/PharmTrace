"""Fast local screening of machine-translated abstracts. Passing is not verification."""
from collections import Counter
import inspect
import json
from pathlib import Path
import re
import unicodedata

HAN = re.compile(r"[\u3400-\u9fff]")
NUMBER = r"(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?"
VALUE = r"(?:[<>≤≥≠]\s*)?(?:(?<![A-Za-z])[-+±]\s*)?" + NUMBER + r"(?:\s*%)?"
QUANTITY = re.compile(r"(" + VALUE + r")(?:\s*(?:[-–—~至到]|\bto\b)\s*(" + VALUE + r"))?", re.I)
COMPARISONS = {
    "不超过": "≤", "不高于": "≤", "小于等于": "≤", "小于或等于": "≤", "至多": "≤",
    "不少于": "≥", "不低于": "≥", "大于等于": "≥", "大于或等于": "≥", "至少": "≥",
    "小于": "<", "低于": "<", "大于": ">", "高于": ">", "不等于": "≠",
    "less than": "<", "greater than": ">", "at least": "≥", "at most": "≤",
    "no more than": "≤", "more than": ">", "no less than": "≥",
}
SIGN = re.compile("(" + "|".join(sorted(COMPARISONS, key=len, reverse=True)) + r")(?=\s*[-+.]?\d)", re.I)
DOSE = re.compile(r"(" + NUMBER + r")\s*([μmnpk]?g|[μmnp]?mol|[μmnp]?M|[μmnd]?L|IU|Gy|kDa|nm|mm|cm|μm|°C|min|h|s|d|mV|V|mW|W|mPa|Pa|mmHg|kPa|Da|ms|m2|cm2)((?:\s*/\s*(?:kg|mL|μL|dL|L|h|min|s|g|m2|cm2|d))*)(?![a-zA-Z])")
CODES = re.compile(r"(?<![A-Za-z0-9])(?:mRNA|siRNA|miRNA|DNA|RNA|PLGA|PEG|Cmax|AUC|IC50|EC50|Tmax|LD50|HPLC|H2O2|ATP|CYP\d[A-Z]\d+|CD\d{1,3}\+?|TNF-α|IL-\d+)(?![A-Za-z0-9])")
BAD = re.compile(r"^抽象|型机车|机车|航空母舰|型飞机|药物车辆|毒品|交付|ABSTRAT|外线线粒体膜|线粒体聚变|聚乙烯[（(]PEI[）)]|自由的gingival|药物快递|药物交货|药物分娩|药物送货|药物传送带|系统管理|经皮管理|口服管理|静脉管理|阴道治疗夫妇|药物交付|药物运送系统|万科霉素|新安非他明|纳诺齐梅|抗药阻力|微滑动|等离子体浓度|等离子体半衰期|药物车辆|同样的车辆|药物动力学的车辆")
HEADINGS = {
    "abstract": "", "background": "背景", "objective": "目的", "objectives": "目的",
    "background/objectives": "背景与目的", "methods": "方法", "materials and methods": "材料与方法",
    "results": "结果", "conclusion": "结论", "conclusions": "结论", "discussion": "讨论",
}
HEADER = re.compile(r"^(" + "|".join(HEADINGS) + r")\s*(?::\s*|$)", re.I)


def _norm(value):
    value = unicodedata.normalize("NFKC", value).translate(str.maketrans("‐‑–−", "----"))
    value = re.sub(r"(?<=\d),(?=\d{3}(?!\d))", "", value)
    value = value.replace("<=", "≤").replace(">=", "≥").replace("!=", "≠")
    return SIGN.sub(lambda m: COMPARISONS[m[1].lower()], value)


def _canonical(value):
    raw = re.sub(r"\s+", "", value).lower()
    return re.sub(r"(?<!\d)0\.", ".", raw).replace("e+", "e")


def _quantities(value):
    # Compare ordered endpoint pairs, so "-3 to -1" differs from "-3 to 1".
    # A single trailing % in a range conventionally applies to both endpoints.
    result = Counter()
    for first, last in QUANTITY.findall(value):
        a, b = _canonical(first), _canonical(last)
        if b.endswith("%") and not a.endswith("%"):
            a += "%"
        result[(a, b)] += 1
    return result


def _doses(value):
    for unit, symbol in (("毫克", "mg"), ("微克", "μg"), ("毫升", "mL"), ("千克", "kg"),
                         ("公斤", "kg"), ("纳米", "nm"), ("摄氏度", "°C"), ("ml", "mL"), ("ug", "μg"),
                         ("纳克", "ng"), ("微升", "μL"), ("微米", "μm"), ("毫米", "mm"), ("厘米", "cm"),
                         ("μl", "μL"), ("ul", "μL"), ("uL", "μL"), ("毫伏", "mV"), ("毫瓦", "mW"), ("伏特", "V"), ("瓦特", "W"),
                         ("克", "g"), ("分升", "dL")):
        value = value.replace(unit, symbol)
    value = re.sub(r"(?<=[\d/])\s*[升l](?![A-Za-z])", "L", value)
    value = re.sub(r"(?<=/)\s*(?:days?|天|日)(?![A-Za-z])", "d", value, flags=re.I)
    value = re.sub(r"(?<=/)\s*(?:hours?|hrs?|小时)(?![A-Za-z])", "h", value, flags=re.I)
    # Restrict time units to numeric contexts: 细胞上升 and 天然 are not quantities.
    for words, symbol in ((r"hours?|hrs?|小时", "h"), (r"minutes?|mins?|分钟", "min"),
                          (r"days?|天(?!然)", "d"), (r"seconds?|secs?|秒", "s")):
        value = re.sub(r"(?<=\d)\s*(?:" + words + r")(?![A-Za-z])", symbol, value, flags=re.I)
    return Counter((_canonical(v), u, re.sub(r"\s", "", per)) for v, u, per in DOSE.findall(value))


# Compare claims only if the same unique endpoint or percentage identifies
# the clause on each side. Sentence order need not survive translation.
CLAUSE = re.compile(r"[。;!?\n]+|,(?!\d)|\.(?=\s|$|[\u3400-\u9fff])|\s+(?:and|but|whereas|while)\s+|而|但|并且", re.I)
PERCENT = re.compile(NUMBER + r"\s*%")
DIRECTION_EN = (re.compile(r"\b(?:increas(?:e[ds]?|ing)|rose|higher|enhanced|upregulated)\b", re.I),
                re.compile(r"\b(?:decreas(?:e[ds]?|ing)|fell|lower|declined|reduced|downregulated)\b", re.I))
DIRECTION_ZH = (re.compile(r"提高|增[大强多高加]|上调|升高|上升|提升|改善|促进|高于"),
                re.compile(r"降低|降至|下降|下调|减[弱少小轻]|抑制|低于|缩小"))
NEG_EN = re.compile(r"\b(?:not(?! only)|never|no (?:change|significant|difference)|failed to)\b", re.I)
NEG_ZH = re.compile(r"未|无|没有|不|并非|缺乏|没能")
RESIDUE = re.compile(r"\b(?:is|are|was|were|has|have|had|showed|found|demonstrated|observed|indicate[sd]?|suggest[sd]?)\b", re.I)


def _claims(text, zh):
    found = {}
    plus, minus = DIRECTION_ZH if zh else DIRECTION_EN
    for part in CLAUSE.split(text):
        codes = set(CODES.findall(part))
        values = {_canonical(v) for v in PERCENT.findall(part)}
        direction = int(bool(plus.search(part))) - int(bool(minus.search(part)))
        denied = bool((NEG_ZH if zh else NEG_EN).search(part))
        # Multi-endpoint comparisons and repeated anchors cannot be aligned reliably.
        if len(codes) > 1 or len(values) > 1:
            for key in codes | values:
                found[key] = None
            continue
        for key in codes | values:
            found[key] = None if key in found else (direction, denied, values)
    return found


# Only align explicitly structured abstracts with the same set of labels.
# This catches a value assigned to the wrong section even when totals agree.
SECTION = re.compile(r"(?:^|[\s.。;])(?:materials and )?(methods|results|conclusions?|(?:材料与|研究)?方法|结果|结论)\s*:", re.I)


def _sections(text):
    labels = list(SECTION.finditer(text))
    parts = {}
    for index, label in enumerate(labels):
        key = label[1].lower()
        key = HEADINGS.get(key, key[-2:])
        if key in parts:
            return {}
        end = labels[index + 1].start() if index + 1 < len(labels) else len(text)
        parts[key] = _quantities(text[label.end():end])
    return parts


def _claim_problem(src, dst):
    en, cn = _sections(src), _sections(dst)
    if len(en) > 1 and en.keys() == cn.keys() and en != cn:
        return "结构化摘要的分段数据不对应"
    for span in re.findall(r"[A-Za-z]+(?:[ \t]+[A-Za-z]+){4,}", dst):
        if RESIDUE.search(span):
            return "摘要残留未译英文语句"
    source, target = _claims(src, False), _claims(dst, True)
    for key in source:
        if key not in target:
            continue
        a, b = source[key], target[key]
        if not a or not b:
            continue
        if a[2] and b[2] and a[2] != b[2]:
            return "指标与百分比对应异常"
        if a[0] * b[0] < 0:
            return "同一指标的变化方向可能相反"
        if a[1] and not b[1] and (a[0] or b[0]):
            return "同一指标的否定限定可能遗漏"
    return ""


# Abstract-specific vocabulary is independent of the title cache.
ABSTRACT_TERMS = json.loads((Path(__file__).resolve().parents[1] / "config/abstract-terms.json").read_text(encoding="utf-8"))
ABSTRACT_PATTERN = r"(?<![A-Za-z])(?P<special>" + "|".join(
    re.escape(key) + ("" if key.endswith("s") else "s?") for key in sorted(ABSTRACT_TERMS, key=len, reverse=True)
) + r")(?![A-Za-z])"
ABSTRACT_WORDS = re.compile(ABSTRACT_PATTERN, re.I)


def term_options(match):
    key = match.group().lower()
    return ABSTRACT_TERMS[key if key in ABSTRACT_TERMS else key[:-1]].split("|")


def clean_draft(english, draft):
    """Normalize an abstract label only when it was a heading in the source."""
    if re.match(r"^\s*abstract(?:\s+|:\s*)", english, re.I):
        draft = re.sub(r"^\s*(?:抽象|摘要|abstract)(?:[:：\s]*)", "", draft, flags=re.I)
    # Apply narrow bilingual fixes only with evidence in the source.
    for original, error, correct in (
        ("mitochondrial fusion", "线粒体聚变", "线粒体融合"),
        ("outer mitochondrial membrane", "外线线粒体膜", "线粒体外膜"),
        ("graphene oxide", "氧化石墨(", "氧化石墨烯("),
        ("polyethylenimine", "聚乙烯(PEI)", "聚乙烯亚胺(PEI)"),
        ("polyethyleneimine", "聚乙烯(PEI)", "聚乙烯亚胺(PEI)"),
        ("free gingival graft", "自由的gingival graft", "游离龈移植物"),
    ):
        if original in english.lower():
            draft = draft.replace(error, correct)
    return draft.strip()


def assess(english, zh):
    """Return an empty string only when the automated checks found no issue."""
    if not isinstance(english, str) or not english.strip():
        return "缺少英文原摘要"
    if not isinstance(zh, str) or not HAN.search(zh):
        return "缺少中文摘要"
    src, dst = _norm(english), _norm(zh)
    if re.search(r"�|<unk>|(.{5,32})\1{2,}", dst) or set(re.findall(r"X\s*1\d\d\b", dst)) - set(re.findall(r"X\s*1\d\d\b", src)):
        return "摘要乱码、占位符或异常重复"
    if len(src) >= 180 and (len(dst) < len(src)*.19 or len(HAN.findall(dst)) < len(src)*.075):
        return "摘要疑似缺段或未完整翻译"
    if re.search(r"(?:但是|然而|表明|通过|从而|因此|以及|显著|，|、|:|,|\.{3}|…)\s*$", dst):
        return "摘要结尾疑似截断"
    if _quantities(src) != _quantities(dst):
        return "数值、符号、区间或百分比不一致"
    if _doses(src) != _doses(dst):
        return "剂量或单位不一致"
    issue = _claim_problem(src, dst)
    if issue:
        return issue
    if set(CODES.findall(src)) - set(CODES.findall(dst)):
        return "关键缩写或化学式缺失"
    for word in ABSTRACT_WORDS.finditer(src):
        if not any(option in dst.lower() for option in term_options(word)):
            return "专业术语缺失或误译：" + word.group()
    if BAD.search(dst):
        return "疑似药剂学术语误译"
    if re.search(r"\b(?:no(?: statistically)? significant|not (?:statistically )?significant|non[- ]significant)\b", src, re.I):
        if not re.search(r"(?:无|未|不|没有|未见|并非|缺乏).{0,12}(?:显著|统计学|明显)|(?:显著性|统计学意义).{0,5}(?:未达|不足)", dst):
            return "缺失无显著性限定"
    elif re.search(r"\bsignificant(?:ly)?\b", src, re.I) and not re.search(r"显著|明显|统计学|大幅|重要", dst):
        return "显著性限定可能遗漏"
    if re.search(r"\b(?:did not|does not|was not|were not|could not|no evidence|no effect|without)\b", src, re.I):
        if not re.search("不|未|无|非|没有|缺乏|避免|消除", dst):
            return "疑似遗漏否定词"
    if re.search(r"\bmetabol(?:ism|ites?|ic|i[sz]ed)\b", src, re.I) and "代谢" not in dst:
        return "代谢术语缺失"
    up = re.search(r"\b(?:increase[sd]?|increasing|up[- ]?regulat(?:e[sd]?|ion)|enhance[sd]?)\b", src, re.I)
    down = re.search(r"\b(?:decrease[sd]?|reduc(?:e[sd]?|tion)|down[- ]?regulat(?:e[sd]?|ion)|inhibit(?:s|ed|ion)?)\b", src, re.I)
    positive = re.search(r"提高|增加|上调|升高|增强|增多|增大|促进|改善|上升|提升|加强", dst)
    negative = re.search(r"降低|下降|下调|减少|抑制|减轻|削弱|减弱|减小|减缓|缩小|缓解|阻断", dst)
    if (up and not down and negative and not positive) or (down and not up and positive and not negative):
        return "作用方向可能相反"
    return ""


def translate_sections(engine, english):
    """Use short paragraphs with a second decoding strategy. Never return partial text."""
    if not english.strip():
        raise ValueError("Missing source abstract")
    kwargs = {"title": True, "retry": True} if "retry" in inspect.signature(engine).parameters else {}
    result = []
    source = re.sub(r"^\s*ABSTRACT\s+", "", english)
    for group in re.split(r"\n+|(?<=[.?!])\s+(?=(?:Background|Methods|Results|Conclusions?):)", source):
        group = group.strip()
        if not group:
            continue
        heading = HEADER.match(group)
        prefix = ""
        if heading:
            prefix = HEADINGS[heading[1].lower()]
            group = group[heading.end():]
        block = []
        for sentence in re.split(r"(?<=[.?!])\s+(?=[A-Z])", group):
            if not sentence:
                continue
            part = engine(sentence, **kwargs)
            if not isinstance(part, str) or not HAN.search(part):
                raise ValueError("Untranslated abstract section")
            block.append(part.strip())
        if block or prefix:
            result.append((prefix + "：" if prefix else "") + "".join(block))
    if not result:
        raise ValueError("Empty abstract translation")
    return "\n\n".join(result)
