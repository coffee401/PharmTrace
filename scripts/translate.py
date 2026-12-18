"""English → Chinese on the runner. No API key, no text sent to a third party."""
import hashlib, json
from pathlib import Path
import os, re, time, zipfile
from urllib.request import Request, urlopen

if __package__:
    from .title_quality import IDENTIFIER, QUANTITY, STOP, assess
else:
    from title_quality import IDENTIFIER, QUANTITY, STOP, assess

MODEL = "translate-en_zh-1_9"
DIGEST = "433e7c4f034d87fbe2353161e05f18646d7999452f801a4e1f0378522b9850ab"
CACHE = Path(os.environ.get("UMBRELLA_MODEL_CACHE", Path.home() / ".cache" / "umbrella"))
FILES = ["sentencepiece.model", "model/config.json", "model/model.bin", "model/shared_vocabulary.json"]


def verified_model():
    CACHE.mkdir(parents=True, exist_ok=True)
    archive = CACHE / "en-zh.zip"
    if not archive.is_file() or hashlib.sha256(archive.read_bytes()).hexdigest() != DIGEST:
        req = Request("https://argos-net.com/v1/" + MODEL + ".argosmodel",
                      headers={"User-Agent": "UmbrellaResearch/1.0"})
        with urlopen(req, timeout=90) as response:
            data = response.read(80000000)
        if hashlib.sha256(data).hexdigest() != DIGEST:
            raise ValueError("Translation model has changed; update the audited hash first.")
        archive.write_bytes(data)
    # No extraction of executables, pickle, arbitrary paths or tokenization plugins.
    with zipfile.ZipFile(archive) as z:
        for f in FILES:
            dest = CACHE / MODEL / f
            dest.parent.mkdir(exist_ok=True, parents=True)
            dest.write_bytes(z.read(MODEL + "/" + f))
    return CACHE / MODEL


GLOSSARY = json.loads((Path(__file__).resolve().parents[1] / "config/glossary.json").read_text(encoding="utf-8"))
PHRASES = sorted(GLOSSARY, key=len, reverse=True)
TERM = re.compile(r"(?<![a-z0-9])(?:" + "|".join(
    f"(?P<P{i}>" + re.escape(key).replace(r"\ ", r"[\s‐‑–-]+")
    + ("s?" if not key.endswith("s") else "") + ")" for i,key in enumerate(PHRASES)
) + r")(?![a-z0-9])", re.I)
# Frozen salts for source hashes already written to durable snapshots. Editing
# an unrelated glossary entry must never invalidate an unchanged English text.
MODEL_KEY = MODEL + "/0fc32fa79a08"
LEGACY_KEY = MODEL + "/96ec11270262"
TOKENS = re.compile("(?i:" + TERM.pattern + ")|" +
                    "(?P<literal>" + IDENTIFIER + "|" + QUANTITY + ")")


if __package__:
    from .abstract_quality import ABSTRACT_PATTERN, term_options
else:
    from abstract_quality import ABSTRACT_PATTERN, term_options
ABSTRACT_TOKENS = re.compile("(?i:" + ABSTRACT_PATTERN + ")|" + TOKENS.pattern)


def protect(text, scientific=True, *, abstract=False):
    """Replace terms with unique tokens, not target-language fragments in the English sentence."""
    words = {}
    def replace(m):
        if m.lastgroup == "literal" and m.group() in STOP:
            return m.group()
        tag = "X" + str(len(words)+101)
        if m.lastgroup == "special":
            words[tag] = term_options(m)[0]
            return tag
        words[tag] = (m.group() if m.lastgroup == "literal" else GLOSSARY[PHRASES[int(m.lastgroup[1:])]])
        return tag
    if re.search(r"\bX\d{3,}\b", text, re.I):
        return text, words
    return (ABSTRACT_TOKENS if abstract else TOKENS if scientific else TERM).sub(replace, text), words


def restore(result, words):
    for token, word in words.items():
        pattern = r"(?<![A-Za-z0-9])X\s*" + token[1:] + r"(?!\d)"
        if re.search(pattern + r"\s*(?:型机车|型飞机|号列车)", result, re.I):
            raise ValueError("Unexpected term expansion")
        result, count = re.subn(pattern, lambda _: word, result, flags=re.I)
        if count != 1:
            raise ValueError("Key medical term lost or duplicated")
    if words and re.search(r"X\s*1\d\d", result):
        raise ValueError("Unresolved terminology marker")
    return re.sub(r"(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])", "", result)


class Provider:
    """Use the local model unless a repository owner explicitly opts into DeepL."""
    def __init__(self):
        self.local = None
        self.key = os.environ.get("DEEPL_AUTH_KEY", "") if os.environ.get("TRANSLATION_PROVIDER")=="deepl" else ""
        self.remaining = 15000

    def __call__(self, text, *, title=False, retry=False):
        if not retry and self.key and self.remaining >= len(text):
            try:
                server = "api-free" if self.key.endswith(":fx") else "api"
                payload = json.dumps({"text":[text], "source_lang":"EN", "target_lang":"ZH-HANS"}).encode()
                req = Request(f"https://{server}.deepl.com/v2/translate", data=payload,
                              headers={"Authorization":"DeepL-Auth-Key "+self.key,
                                       "Content-Type":"application/json"})
                self.remaining -= len(text)
                with urlopen(req, timeout=20) as f:
                    result = json.loads(f.read(100000))["translations"][0]["text"].strip()
                if not result or not re.search(r"[\u4e00-\u9fff]", result):
                    raise ValueError("No translation returned")
                return result
            except Exception:
                # Never print remote messages or request credentials.
                self.key = ""
                print("Optional translation provider unavailable; reverting to the local engine.")
        if self.local is False:
            raise ValueError("Offline engine unavailable")
        if self.local is None:
            self.local = False
            self.local = Engine()
            self.local.abstract = getattr(self, "abstract", False)
        return self.local(text, title=title, retry=retry)



class Engine:
    def __init__(self):
        import ctranslate2
        import sentencepiece
        path = verified_model()
        self.model = ctranslate2.Translator(str(path / "model"), device="cpu", compute_type="int8",
                                            inter_threads=1, intra_threads=2)
        self.codec = sentencepiece.SentencePieceProcessor(model_file=str(path / "sentencepiece.model"))

    def __call__(self, text, *, title=False, retry=False):
        text, words = protect(text, scientific=title, abstract=getattr(self, "abstract", False))
        if retry:
            # Natural title/subtitle boundaries can help a local model retain long qualifiers.
            text = re.sub(r":\s+(?=[A-Za-z])", ". ", text)
        pieces = []
        for sentence in re.split(r"(?<=[.?!])\s+(?=[A-Za-z0-9(])" if retry else r"(?<=[.?!])\s+(?=[A-Z0-9(])", text):
            ids = self.codec.encode(sentence.strip(), out_type=str)
            pieces.extend(ids[i:i+180] for i in range(0, len(ids), 180))
        out = self.model.translate_batch(pieces, beam_size=4 if retry else 2, max_batch_size=8,
                                         max_decoding_length=360, replace_unknowns=True)
        result = []
        for piece, r in zip(pieces, out):
            hyp = r.hypotheses[0]
            part = "".join(hyp).replace("▁", " ").strip()
            if not part or len(hyp) >= 360 or re.search(r"(.{4,32})\1{4,}", part):
                raise ValueError("Incomplete translation")
            result.append(part)
        translated = restore("".join(result), words)
        if not re.search(r"[\u4e00-\u9fff]", translated):
            raise ValueError("Untranslated")
        return translated


def fingerprint(row, field, model_key=MODEL_KEY):
    source = "|".join((row.get("doi") or row["id"], model_key, field, row[field]))
    return hashlib.sha256(source.encode()).hexdigest()


def translate(rows, budget=540, factory=Provider, *, titles_only=False):
    """Preserve editorial translations. Retry unfinished items, newest titles first."""
    started = time.monotonic()
    pending, done, failed, engine = [], 0, 0, None
    for field in (("title",) if titles_only else ("title", "abstract")):
        for row in rows:
            if field == "abstract" and (row.get("abstractOriginalOnly") or
                    row.get("licenseUrl") in (
                        "https://creativecommons.org/licenses/by-nd/4.0/",
                        "https://creativecommons.org/licenses/by-nc-nd/4.0/")):
                row["abstractZh"] = ""
                row.pop("abstractZhHash", None)
                continue
            if not row.get(field) or row.get("language", "eng") not in ("", "eng", "en"):
                continue
            if re.search(r"[\u4e00-\u9fff]{3}", row[field]):
                continue
            key = field + "Zh"
            marker = key + "Hash"
            if row.get(key):
                if not row.get(marker):  # Editorial override, never infer it from machine output.
                    continue
                valid = row[marker] in (fingerprint(row, field), fingerprint(row, field, LEGACY_KEY))
                issue = assess(row[field], row[key]) if field == "title" else ""
                if valid and not issue:
                    if field == "title":
                        row.pop("titleZhIssue", None)
                    continue
                if "firstSeen" in row:  # Complete feed rows require the empty translation fields.
                    row[key] = ""
                else:
                    row.pop(key, None)
                row.pop(marker, None)
                if issue:
                    row["titleZhIssue"] = issue
            pending.append((row, field, key, marker))
    if not pending:
        return "ok", 0, "译文已缓存，暂无待翻译词条"
    for row, field, key, marker in pending:
        if time.monotonic() - started >= budget:
            break
        if not engine:
            try:
                engine = factory()
            except Exception as e:
                return "error", done, f"离线模型未加载（{type(e).__name__}），{len(pending)} 项保留原文待重试"
        try:
            if field == "title":
                for retry in (False, True):
                    try:
                        result = (engine(row[field], title=True, retry=retry)
                                  if isinstance(engine, (Provider, Engine)) else engine(row[field]))
                        issue = assess(row[field], result)
                    except ValueError:
                        issue = "译文不完整或术语还原失败"
                    if not issue:
                        break
                    if time.monotonic() - started >= budget:
                        break
                if issue:
                    row["titleZhIssue"] = issue
                    if isinstance(engine, Provider) and engine.local is False:
                        break
                    continue
                row.pop("titleZhIssue", None)
            else:
                result = engine(row[field])
            row[key] = result
            row[marker] = fingerprint(row, field)
            done += 1
        except Exception:
            failed += 1
        if failed >= 12 and not done:
            break
    return ("partial" if done < len(pending) else "ok", done,
            f"新译 {done} 项，剩余 {len(pending)-done} 项下次重试。机译仅供查阅")


if __name__ == "__main__":
    test = Engine()
    print(test("An injectable hydrogel for sustained local drug delivery."))
    print(test("Drug delivery systems improve the solubility and release of medicines."))
