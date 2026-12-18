"""Loopback-only translation worker. No text, query or secret is sent to a remote service."""
import concurrent.futures
import contextlib
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import subprocess
import tarfile
import tempfile
import time
from urllib.request import Request, urlopen, ProxyHandler, build_opener
import zipfile

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(os.getenv("UMBRELLA_MODEL_CACHE", Path.home()/".cache"/"umbrella"))
MODEL_NAME = "HY-MT1.5-1.8B"
PROMPT_VERSION = MODEL_NAME+"-v2"
MODEL_REV = "265b2e615a7dc9b06c435dc878829ad99a512ba2"
MODEL_URL = f"https://huggingface.co/tencent/{MODEL_NAME}-GGUF/resolve/{MODEL_REV}/{MODEL_NAME}-Q4_K_M.gguf"
MODEL_SHA = "4383ac0c3c8e476de98ff979c2a3f069f8c4fb385e7860cf2d28da896cc477c7"
WIN = os.name == "nt"
RUNNER = "win-cpu-x64.zip" if WIN else "ubuntu-x64.tar.gz"
ARCHIVE_URL = "https://github.com/ggml-org/llama.cpp/releases/download/b9000/llama-b9000-bin-" + RUNNER
ARCHIVE_SHA = ("8294e287933d3212aa93a32e1ceb800722bede14d9692d405679d4ba77cf05db" if WIN else
               "4cd8ffbb0425c49c50b56ff6b3d0a9add9ad1ae469611b9edd038e20d6cdab36")
MODEL = CACHE/"hy.gguf"
ARCHIVE = CACHE/("llama.zip" if WIN else "b9000.tar.gz")


def verified(path, digest):
    if path.is_symlink() or not path.is_file():
        return False
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest() == digest


def download(path, url, digest):
    if verified(path, digest):
        return
    path.parent.mkdir(exist_ok=True, parents=True)
    tmp = path.with_suffix(".download")
    for attempt in range(3):
        try:
            with urlopen(url, timeout=70) as response, tmp.open("wb") as out:
                shutil.copyfileobj(response, out, length=1024*1024)
            if not verified(tmp, digest):
                raise ValueError("Unexpected archive fingerprint")
            tmp.replace(path)
            return
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(3 * (attempt+1))


def provision():
    with concurrent.futures.ThreadPoolExecutor(2) as workers:
        job = workers.submit(download, MODEL, MODEL_URL, MODEL_SHA)
        download(ARCHIVE, ARCHIVE_URL, ARCHIVE_SHA)
        job.result()


# Only an explicit, unopposed sense in an eligible author abstract may
# disambiguate an otherwise unclear title. Never pass free-form context.
SENSES = {
    "oral": (
        (r"oral (?:cavity|mucosa|health|cancer|microbiota|microbiome|bacteria)|periodontal", "口腔"),
        (r"oral (?:administration|dose|dosing|bioavailability|absorption|delivery)|orally administered", "口服")),
    "plasma": (
        (r"blood plasma|plasma (?:concentrations?|levels?|proteins?|samples?)", "血浆"),
        (r"(?:cold|atmospheric|nonthermal|non-thermal) plasma|plasma jet", "等离子体")),
    "translation": (
        (r"clinical translation|translation (?:to|into) (?:clinical|the clinic)", "临床转化"),
        (r"(?:mRNA|protein|ribosomal) translation|translation (?:initiation|elongation)", "翻译")),
}
ACRONYMS = {
    "LNP": (r"lipid[- ]nanoparticles?", "脂质纳米颗粒"),
    "SLN": (r"solid[- ]lipid[- ]nanoparticles?", "固体脂质纳米颗粒"),
    "EV": (r"extracellular vesicles?", "细胞外囊泡"),
    "API": (r"active pharmaceutical ingredients?", "活性药物成分"),
    "EE": (r"encapsulation efficiency", "包封率"),
    "PK": (r"pharmacokinetics?", "药代动力学"),
    "PD": (r"pharmacodynamics?", "药效学"),
}


def title_cues(title, abstract):
    cues = []
    for term, choices in SENSES.items():
        if not re.search(r"\b"+term+r"\b", title, re.I):
            continue
        def meanings(text):
            return [zh for pattern, zh in choices if re.search(r"\b(?:"+pattern+r")\b", text, re.I)]
        # An explicit meaning in the title always takes precedence.
        matches = meanings(abstract)
        if not meanings(title) and len(matches) == 1:
            cues.append(term + " 指" + matches[0])
    for key, (full, zh) in ACRONYMS.items():
        if (re.search(r"\b"+key+r"s?\b", title) and
                re.search(r"\b(?i:"+full+r")\s*\("+key+r"s?\)", abstract)):
            cues.append(key + " 指" + zh)
    return tuple(cues[:4])


class Prompt:
    def __init__(self):
        self.words = {}
        for name in ("glossary", "abstract-terms", "pharma-terms"):
            path = ROOT/"config"/(name+".json")
            self.words.update(json.loads(path.read_text(encoding="utf-8")))
        # A capturing group per entry was expensive for long abstracts. Keep
        # longest-first matching and map the actual surface forms afterwards.
        self.forms = {}
        for term in sorted(self.words, key=len, reverse=True):
            key = self.normalized(term)
            self.forms.setdefault(key, term)
            if not key.endswith("s"):
                self.forms.setdefault(key+("es" if key.endswith("ch") else "s"), term)
        self.matcher = re.compile(r"(?<![a-z0-9])(?:" + "|".join(
            re.escape(form).replace(r"\ ", r"[\s‐‑–-]+")
            for form in sorted(self.forms, key=len, reverse=True)) + r")(?![a-z0-9])", re.I)
        spec = json.dumps(self.words, ensure_ascii=False, sort_keys=True)
        self.version = PROMPT_VERSION
        self.old_version = self.version+"-"+hashlib.sha256(spec.encode()).hexdigest()[:10]

    @staticmethod
    def normalized(text):
        return re.sub(r"[\s‐‑–-]+", " ", text.lower())

    def hints(self, text):
        terms = {}
        for match in self.matcher.finditer(text):
            term = self.forms.get(self.normalized(match.group()))
            if term and term not in terms:
                terms[term] = match.group() + " 翻译成 " + self.words[term].split("|")[0]
        return tuple(terms.values())

    def signature(self, text, cues=()):
        # Source identity is checked independently. Only instructions relevant
        # to this paper should schedule an upgrade after glossary edits.
        spec = json.dumps([self.hints(text), cues], ensure_ascii=False)
        return self.version + "-terms-" + hashlib.sha256(spec.encode()).hexdigest()[:16]

    def compatible(self, old, text):
        """Migrate the initial v2 cache only if the same hints still apply."""
        if old == self.old_version:
            return True
        return (old == self.version+"-fe866289e6" and self.old_version == self.version+"-7221661069"
                and not re.search(r"\b(?:avermectins|milbemycins|micellars?)\b", text, re.I))

    def make(self, text, retry=False, cues=()):
        hints = self.hints(text)
        intro = "参考下面的翻译：\n" + "\n".join(hints[:22]) + "\n\n" if hints else ""
        if cues:
            intro += "仅供辨义，保留题名中的缩写，不要添加释义。\n" + "\n".join(cues) + "\n\n"
        instruction = ("将以下药学论文中的文本翻译为简体中文，保留原文的缩写、数值和单位，只输出译文，不要额外解释：" if retry else
                       "将以下文本翻译为简体中文，注意只需要输出翻译后的结果，不要额外解释：")
        return intro + instruction + "\n\n" + text


class Translator:
    def __init__(self, address, token):
        self.address, self.token = address, token
        self.prompt = Prompt()

    def api(self, path, obj=None, timeout=5):
        opener = build_opener(ProxyHandler({}))
        req = Request(self.address+path, data=None if obj is None else json.dumps(obj).encode(),
                      headers={"Authorization": "Bearer "+self.token, "Content-Type": "application/json"})
        with opener.open(req, timeout=timeout) as response:
            return json.loads(response.read(250000))

    def __call__(self, text, retry=False, *, cues=()):
        if not text.strip() or len(text) > 3800 or re.search(r"<\||\|>", text):
            raise ValueError("Unexpected input")
        prompt = self.prompt.make(text, retry, cues)
        body = self.api("/v1/chat/completions", dict(
            messages=[dict(role="user", content=prompt)], temperature=0, seed=11,
            max_tokens=min(1600, max(128, int(len(text)*.85)+64)), repeat_penalty=1.05), timeout=170)
        choice = body["choices"][0]
        result = choice["message"]["content"].strip()
        if (choice.get("finish_reason") != "stop" or not result or
                re.search(r"<\||<think>|https?://|翻译成|以下是|只需输出|^译文[:：]", result)):
            raise ValueError("Incomplete or extraneous translation")
        return result


@contextlib.contextmanager
def local_server():
    if not verified(ARCHIVE, ARCHIVE_SHA) or not verified(MODEL, MODEL_SHA):
        raise RuntimeError("Missing or unverified model. Run scripts/neural.py before translating.")
    with tempfile.TemporaryDirectory() as base:
        if WIN:
            with zipfile.ZipFile(ARCHIVE) as package:
                package.extractall(base)
        else:
            with tarfile.open(ARCHIVE) as package:
                package.extractall(base, filter="data")
        binary = next(Path(base).rglob("llama-server.exe" if WIN else "llama-server"))
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        token = secrets.token_hex(24)
        service = Translator(f"http://127.0.0.1:{port}", token)
        env = {k:v for k,v in os.environ.items() if k.upper() in
               ("PATH", "SYSTEMROOT", "HOME", "TEMP", "TMPDIR", "TMP", "LANG", "WINDIR")}
        if WIN:
            env.update({k:v for k,v in os.environ.items() if k.upper() in
                        ("USERPROFILE", "APPDATA", "LOCALAPPDATA", "HOMEPATH", "HOMEDRIVE", "PROGRAMDATA",
                         "PROGRAMFILES", "NUMBER_OF_PROCESSORS", "COMSPEC", "PATHEXT", "PROCESSOR_ARCHITECTURE")})
        env["LD_LIBRARY_PATH"] = str(binary.parent)
        proc = subprocess.Popen([str(binary), "-m", str(MODEL.resolve()), "--host", "127.0.0.1",
                                 "--port", str(port), "--api-key", token, "-t", str(min(os.cpu_count() or 2, 6)),
                                 "-c", "16384", "-np", "4", "--jinja", "--no-webui"],
                                cwd=binary.parent, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW if WIN else 0)
        try:
            for _ in range(120):
                if proc.poll() is not None:
                    raise RuntimeError("Translation worker stopped (exit %s)" % proc.returncode)
                try:
                    if service.api("/health", timeout=2).get("status") == "ok":
                        break
                except OSError:
                    pass
                time.sleep(.5)
            else:
                raise TimeoutError("Translation worker not ready")
            yield service
        finally:
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(10)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()


if __name__ == "__main__":
    provision()
    print("HY-MT and llama.cpp verified.")
