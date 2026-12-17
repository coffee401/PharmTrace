"""Conservative, offline reading leads from the exact licensed author's abstract.

No calls to a model or external service. We map explicit evidence words to Chinese
questions/checkpoints; we do not reproduce source sentences, infer significance,
supply numbers, or say a paper demonstrated efficacy. An author abstract is not a
methods section or human review. No guide is safer than a keyword-only claim.
"""
import hashlib
import re
from urllib.parse import urlsplit

METHOD = "离线规则识别摘要中的研究方法、读数和待核对的模型词"
VERSION = "evidence-guide/v5"
RIGHTS = {"https://creativecommons.org/licenses/by/4.0/",
          "https://creativecommons.org/publicdomain/zero/1.0/"}
MAX_INSIGHTS = 4

# Every text says what the authors mention measuring. Direction, statistical claims
# and quantitative effects are deliberately not guessed from context.
MODELS = (
    (r"(?:patients|participants|volunteers) (?:were (?:enrolled|included|assigned|randomized|recruited)|received|completed)|enrolled [0-9]+ (?:patients|participants|volunteers)|(?:randomized patients|patient cohort) (?:received|included|showed|comprised)",
     "人体研究线索", "这句含人体研究相关措辞。先核对是本研究还是所引资料，以及是否真纳入受试者或评估临床结局。"),
    (r"\bin vivo\b|(?:murine|mouse|mice|rat|rabbit|zebrafish|animal|xenograft)(?:[- ]\w+){0,3} model|(?:mice|rats|animals|rabbits) (?:received|were (?:treated|assigned|randomized)|showed|exhibited)|(?:measured|tested|observed|evaluated) in (?:treated )?(?:mice|rats|animals|rabbits|zebrafish)",
     "动物或体内模型线索", "这句出现动物或体内相关措辞。核对是已做的实验、背景资料，还是待验证设想；不把动物模型外推到人体。"),
    (r"\bex vivo\b|excised (?:skin|tissue)|reconstructed (?:human )?(?:skin|epidermis)",
     "组织模型线索", "这句出现离体或重建组织相关措辞。确认实际模型及其屏障条件，不能当作人体吸收结果。"),
    (r"\bin vitro\b|cell viability|cultured cells?|cells? (?:were|showed|exhibited)|cell lines?|macrophages?",
     "体外或细胞线索", "这句出现体外或细胞相关措辞。核对是本研究还是引用资料，及有哪些对照；不能据此判断体内效果。"),
)
ENDPOINTS = (
    (r"\bdissolution\b|drug release|release profiles?|(?:sustain|control|extend)ed release|burst release",
     "药物释放", "摘要提到释放评价。对照游离药物或原制剂的释放曲线与测试条件，不把体外缓释当作体内药代。"),
    (r"bioavailability|plasma concentrations?|pharmacokinetics|systemic exposure|\bAUC\b",
     "药代与暴露", "摘要提到药物暴露或药代评价。重点核对给药可比性、对照和采样窗口。"),
    (r"cellular uptake|gene silencing|reporter expression|transfection efficien|\bmRNA expression\b",
     "递送与功能读出", "摘要提到细胞摄取、基因表达或沉默。留意所用读数：颗粒到达、货物进入细胞以及功能起效不是一回事。"),
    (r"skin permeat|transdermal flux|skin penetration|dermal absorption|skin retention",
     "皮肤递送", "摘要提到皮肤渗透或滞留评价。先区分在皮肤内留存和穿透皮肤，并看测定采用哪种皮肤模型。"),
    (r"(?:imaging|spatial) resolution|\blp\s*/\s*mm\b|line pairs per",
     "成像表现", "摘要提到空间分辨率。将成像分辨率与闪烁光产额分开；比较前核对探测装置和成像条件。"),
    (r"\bradioluminescen|x-ray-excited (?:emission|luminescen)|x[- ]ray scintillation|\bphotons?\s*/\s*mev\b",
     "照射期间发光", "摘要提到 X 射线激发发光。不要把照射期间的发光直接当作停束余辉或治疗证据。"),
    (r"phosphorescence lifetime|delayed emission|afterglow (?:duration|lifetime)|decay(?:ing)? (?:time|lifetime|profiles?)",
     "延迟发光读数", "摘要提到寿命或延迟发光。阅读时区分寿命、肉眼可见持续时间以及是否在停束后测量。"),
    (r"reactive oxygen species|singlet oxygen|\bros generation\b|oxidative stress markers",
     "活性氧读数", "摘要提到活性氧或氧化应激读数。需要对照探针选择性、照射条件和其他可能的氧化来源。"),
    (r"lesion[- ]area|lesion sizes?",
     "病灶面积读数", "摘要提到病灶面积这一读数。看原文按哪个时点比较、是否有对照，以及相对基线和组间差异是否分开。"),
    (r"zone[s]? of inhibition|inhibition zone|antibacterial activity|antimicrobial activity",
     "抑菌读数", "摘要提到抑菌评价。抑菌实验与人体感染疗效是两层证据，留意比较对象和模型。"),
)
APPROACHES = (
    (r"dissolving microneedles?|dissolvable microneedles?",
     "研究方法", "作者描述的是可溶解微针。读全文可分开核对贴片自身与所递送成分的贡献。"),
    (r"microneedles?",
     "研究方法", "作者描述了一种微针递送设计。可把微针结构、载药部分和给药评价分开读。"),
    (r"injectable hydrogel",
     "研究方法", "作者描述了注射型水凝胶。读图时区分材料留存、药物释放和实际药物暴露。"),
    (r"(?:lipid nanoparticle|\bLNP)\w*",
     "研究方法", "作者考察了脂质纳米颗粒递送。需要把颗粒分布与货物产生功能分开核对。"),
)
REVIEW = re.compile(r"(?:this|present) (?:systematic |scoping |narrative )?review\b", re.I)
# Require text indicating author evaluation/evidence, not a general background term.
OBSERVED = re.compile(r"\b(?:assess\w*|evaluat\w*|measure\w*|compar\w*|quantif\w*|"
                      r"show(?:s|ed|ing)?|demonstrat\w*|observ\w*|achiev\w*|exhibit\w*|"
                      r"result\w*|reduc\w*|increas\w*|improv\w*|detect\w*|report\w*|"
                      r"test(?:s|ed|ing)?|confirmed?|maintain\w*|record(?:s|ed|ing)?)\b", re.I)
NOT_ASSERTED = re.compile(r"\b(?:could be evaluated|would need|requires? further|pending (?:validat\w*|confirm\w*)|future (?:research|work)|should prioritize|remains? to be|are needed|will be (?:tested|measured|evaluated)|remains unclear|has yet to|"
                          r"not (?:test\w*|investigat\w*|assess\w*|evaluat\w*|measur\w*|perform\w*|conduct\w*|includ\w*|enroll\w*)|no [^.]{0,48}(?:trial|experiment|assay|measurement|test)\w*|no (?:patients|participants|volunteers|animals|rats|mice)|nothing was|cannot (?:confirm|infer|assess)|prior (?:studies|work)|previous (?:studies|work)|"
                          r"without (?:an |any )?(?:assessment|measurement|evaluation|conducting|testing|including|recruiting)|"
                          r"warrant\w* further|future stud\w*|further (?:research|validation|investigation) is needed|"
                          r"promising approach(?:es)?|clinical potential|potentially useful)\b", re.I)
START = re.compile(r"\b(?:this (?:study|work)|here,? we|we (?:investigat|report|propos|present|evaluat|develop)|"
                   r"(?:our|the) (?:results?|study)|method[s]?\s*:|result[s]?\s*:)\b", re.I)


def acceptable(r):
    abstract = r.get("abstract") or ""
    return (not r.get("abstractOriginalOnly") and r.get("licenseUrl") in RIGHTS and bool(r.get("abstractRights")) and
            bool(r.get("authors")) and 140 <= len(abstract) <= 9000 and
            r.get("language", "eng") in ("", "eng", "en") and not r.get("note"))


def fingerprint(r):
    source = "\n".join((VERSION, r.get("doi") or r.get("pmid") or r["url"],
                        r["licenseUrl"], r.get("abstractUrl") or r["url"], r["abstract"]))
    return hashlib.sha256(source.encode("utf-8")).hexdigest()


def sentences(value):
    # Split after punctuation only at clear sentence boundaries. Decimal and
    # abbreviations (e.g., Fig.) remain within their clauses.
    value = re.sub(r"\s+", " ", value.strip())
    return re.split(r"(?<=[.!?])\s+(?=(?:[A-Z]|\d+\)))", value)


def reviewed_fields(guide):
    keys = ("label", "text", "evidence")
    rows = guide.get("insights")
    if not isinstance(rows, list):
        return []
    return [d for d in rows if isinstance(d, dict)
            and set(d) == set(keys) and all(isinstance(d[k], str) and d[k] and len(d[k]) < 170 for k in keys)]


def clean_guide(r, guide):
    if not isinstance(guide, dict) or not acceptable(r):
        return None
    src = r.get("abstractUrl") or r.get("url")
    if not src or urlsplit(src).scheme != "https" or guide.get("sourceUrl") != src:
        return None
    if guide.get("inputHash") != fingerprint(r) or guide.get("method") != METHOD or guide.get("review") != "automatic-unreviewed":
        return None
    stamp = str(guide.get("generatedAt", ""))
    items = reviewed_fields(guide)
    if not (re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\+00:00|Z)", stamp)
            and 2 <= len(items) <= MAX_INSIGHTS and items == guide["insights"]):
        return None
    return dict(insights=items, sourceUrl=src, generatedAt=stamp, method=METHOD,
                review="automatic-unreviewed", inputHash=fingerprint(r))


def make(r, when):
    if not acceptable(r):
        return None
    abstract = r["abstract"]
    sentences_ = sentences(abstract)
    if len(sentences_) < 3:
        return None
    # Look beyond background. Be especially conservative for abstracts that do
    # not announce a study or review, or mention future models as a limitation.
    anchor = next((i for i,s in enumerate(sentences_) if START.search(s)), len(sentences_)//3)
    evaluated = [(i+1, clause) for i,s in enumerate(sentences_) if i>=anchor
                 for clause in re.split(r";\s*|\s+(?:whereas|while)\s+",s,flags=re.I)
                 if OBSERVED.search(clause) and not NOT_ASSERTED.search(clause)]
    if not evaluated:
        return None
    items = []
    def line(label, text, location):
        items.append(dict(label=label, text=text, evidence=f"摘要第 {location} 句"))
    review = next((i+1 for i,s in enumerate(sentences_) if REVIEW.search(s)), 0)
    if review or r.get("type") == "综述":
        line("证据类型", "这篇是综述。作者梳理已有工作，不能把引用的证据当作这篇文章新做的实验。", review or evaluated[0][0])
    else:
        for pattern, label, text in APPROACHES:
            hit = next((i+1 for i,s in enumerate(sentences_) if i>=anchor and START.search(s)
                        and not NOT_ASSERTED.search(s) and re.search(pattern, s, re.I)), None)
            if hit:
                line(label, text, hit)
                break
        for pattern, label, text in MODELS:
            hit = next((i for i,s in evaluated if re.search(pattern, s, re.I)
                        and not (label=="动物或体内模型线索" and re.search(
                            r"\bin vitro\b|\bcell models?\b|\bcell cultures?\b|"
                            r"\b(?:not|no|without)\s+in vivo\b", s, re.I))), None)
            if hit:
                line(label, text, hit)
                break

    for pattern, label, text in ENDPOINTS:
        if len(items) >= MAX_INSIGHTS:
            break
        hit = next((i for i,s in evaluated if re.search(pattern, s, re.I)), None)
        if hit:
            line(label, text, hit)
            if len(items)>=MAX_INSIGHTS-1:
                break
    if not items:
        return None
    if len(items)==1:
        # The check remains explicitly a question, not a generated study result.
        line("优先核对", "这里只标出摘要的阅读线索。进入原文后，先核对是否有匹配对照、如何测量，以及比较能否支持结论。",
             int(re.search(r"\d+",items[0]["evidence"])[0]))
    result = dict(insights=items, sourceUrl=r.get("abstractUrl") or r["url"],
                  generatedAt=when, method=METHOD, review="automatic-unreviewed",
                  inputHash=fingerprint(r))
    return clean_guide(r,result)


def apply(rows, when):
    new = 0
    for r in rows:
        cached = clean_guide(r, r.pop("autoGuide", None))
        g = cached or make(r, when)
        if g:
            r["autoGuide"] = g
            if not cached:
                new += 1
    return new, sum(bool(r.get("autoGuide")) for r in rows)
