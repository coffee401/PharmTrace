"""Install the pinned, same-origin English to Simplified Chinese reading engine."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen
import hashlib, io, tarfile, base64, time

ROOT=Path(__file__).resolve().parents[1]
CACHE=ROOT/".qa"/"berg"
TARGET=ROOT/"site"/"mt-2.2"
BASE="https://firefox-settings-attachments.cdn.mozilla.net/main-workspace/translations-models/"
NPM="https://registry.npmjs.org/@browsermt/bergamot-translator/-/bergamot-translator-0.4.9.tgz"
INTEGRITY="bNuuCwM/JnsIYQCKXcYKFT4Qc5vLMoB8Nbvz8ReIgs7xzebK8Sa+R8iEK8mLvNBe/WaZ6zrPaUQilLsRT/ea8Q=="
# Firefox Remote Settings translations-models, en -> zh-Hans 2.2
ASSETS={
    "model": ("a7ff7d5e-e67e-406c-a34b-a7edea35b10e.bin","4e5accc141373565ddc8fa1565bceaa8d0c3482a82cab8131c719ebcc6c2157c"),
    "lex": ("da8fccc0-31df-4665-9703-96d36606e019.bin","4a5e5827788060f1d718a8132b69440929387514a045796e9b77f935db68c055"),
    "srcvocab": ("ea98c52c-58dc-45d5-af23-38f2b029d020.spm","bd9b65504acc6d9726dd281f7defc2adb7c2c22d0688fe2f84697de25197c8c5"),
    "trgvocab": ("bddbda68-d4d2-4317-a0a1-119caa47525e.spm","aded6993c36e440284d11cec3f6b8aef9c0e43188a772d80be342a713adf223d"),
    "translator-worker.js": ("","90257af9ee0758983501bdce77ca7ec168cd7360d4689298c20a81b0251d6b62"),
    "bergamot-translator-worker.js": ("","748b2418418a2ffc6e70721aeb10098d8e6fb589ea156b91f4ae8bc3490d8f7a"),
    "bergamot-translator-worker.wasm": ("","95a2b58dd6773bf1b3f345d71f9149928b9f75f4ec9c9064c0b3e42c298671b2"),
}

def download(url):
    for n in range(3):
        try:
            with urlopen(url,timeout=60) as r:
                return r.read(46_000_000)
        except OSError:
            if n==2: raise
            time.sleep(2**n)

def verified(name, data):
    return hashlib.sha256(data).hexdigest()==ASSETS[name][1]

def store(name, data):
    if not verified(name,data): raise ValueError("Hash mismatch "+name)
    (CACHE/name).write_bytes(data)

def install():
    CACHE.mkdir(parents=True,exist_ok=True)
    missing=[k for k in ASSETS if not (CACHE/k).is_file() or not verified(k,(CACHE/k).read_bytes())]
    def fetch(name):
        store(name,download(BASE+ASSETS[name][0]))
    with ThreadPoolExecutor(4) as jobs:
        tasks=[jobs.submit(fetch,k) for k in missing if ASSETS[k][0]]
        if any(not ASSETS[k][0] for k in missing):
            body=download(NPM)
            if hashlib.sha512(body).digest()!=base64.b64decode(INTEGRITY):
                raise ValueError("Unexpected Bergamot package")
            with tarfile.open(fileobj=io.BytesIO(body)) as package:
                for k in missing:
                    if not ASSETS[k][0]:
                        store(k,package.extractfile("package/worker/"+k).read())
        for task in tasks:task.result()
    TARGET.mkdir(parents=True,exist_ok=True)
    for k in ASSETS:
        data=(CACHE/k).read_bytes()
        if not verified(k,data): raise ValueError(k)
        if k in ("model","lex"):
            for i in range(0,len(data),2_000_000):
                (TARGET/f"{k}-{i//2_000_000}.bin").write_bytes(data[i:i+2_000_000])
        else:
            (TARGET/k).write_bytes(data)
    print("Local reader verified",len(ASSETS),"files.")

if __name__=="__main__":install()
