"""Package a whitelisted static directory and optional standalone HTML snapshot."""
import argparse, base64, hashlib, re, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ABOUT_IMAGE = "assets/about-timeline.webp"
ICONS = {"assets/umbrella-32.png": "image/png", "assets/umbrella.svg": "image/svg+xml",
         "assets/umbrella-touch.png": "image/png"}
FILES = ("index.html", *ICONS, "app.js", "journals.js", "discovery.js", "journals.css", "discovery.css", "refresh.js", "search-pubmed.js", "search-crossref.js", "abstract-check.js", "abstract-reader.js", "styles.css", "data/feed.js", ABOUT_IMAGE)
SNAPSHOT = ROOT / "安布雷拉-Coffee401版-真实抓取-离线预览.html"


def build(single=False):
    dest = ROOT / "site"
    if not (ROOT / ABOUT_IMAGE).is_file() or (ROOT / ABOUT_IMAGE).is_symlink():
        raise ValueError("Missing local About illustration")
    illustration = (ROOT / ABOUT_IMAGE).read_bytes()
    if not (len(illustration) < 900 * 1024 and illustration[:4] == b"RIFF" and illustration[8:12] == b"WEBP"):
        raise ValueError("Expected a local WebP under 900 KiB")
    if dest.is_symlink():
        raise ValueError("Refusing linked output path")
    for name in FILES:
        source = ROOT / name
        if not source.is_file() or source.is_symlink() or not source.resolve().is_relative_to(ROOT):
            raise ValueError("Unexpected path " + str(source))
        target = dest / name
        if target.is_symlink() or not target.resolve().is_relative_to(dest):
            raise ValueError("Refusing linked destination")
        target.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(source, target)
    found = {p.relative_to(dest).as_posix() for p in dest.rglob("*") if p.is_file()}
    from build_reader import ASSETS, TARGET
    reader={(TARGET.name+"/"+name) for name in ASSETS}
    reader.update(f"{TARGET.name}/{k}-{i}.bin" for k,n in (("model",22),("lex",4)) for i in range(n))
    if found-reader != set(FILES):
        raise ValueError("Unexpected file in site/; use an empty generated directory")
    # Pages caches individual files. A fresh HTML response must load the matching
    # daily index, stylesheet and script even if older versions are cached.
    page = dest / "index.html"
    markup = page.read_text(encoding="utf-8")
    for name in FILES:
        if name in ("index.html", ABOUT_IMAGE):
            continue
        ref = f'"./{name}"'
        if markup.count(ref) != 1:
            raise ValueError("Missing or duplicated asset reference: " + name)
        revision = hashlib.sha256((dest / name).read_bytes()).hexdigest()[:16]
        markup = markup.replace(ref, f'"./{name}?v={revision}"')
    page.write_text(markup, encoding="utf-8", newline="\n")
    print("Static output:", dest, flush=True)
    if not single:
        return
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    for name in (f for f in FILES if f.endswith(".css")):
        css = (ROOT / name).read_text(encoding="utf-8")
        html = html.replace(f'<link rel="stylesheet" href="./{name}">', "<style>"+css+"</style>")
    for name, mime in ICONS.items():
        data = base64.b64encode((ROOT / name).read_bytes()).decode("ascii")
        html = html.replace(f'href="./{name}"', f'href="data:{mime};base64,{data}"')
    media_ref = 'src="./' + ABOUT_IMAGE + '"'
    assert html.count(media_ref) == 1, "Embed exactly the local About illustration"
    image_data = base64.b64encode(illustration).decode("ascii")
    html = html.replace(media_ref, 'src="data:image/webp;base64,' + image_data + '"')
    injected = ""
    for name in ("data/feed.js", "refresh.js", "search-pubmed.js", "search-crossref.js", "abstract-check.js", "abstract-reader.js", "journals.js", "discovery.js", "app.js"):
        script = (ROOT / name).read_text(encoding="utf-8")
        script = re.sub(r"</script", r"<\\/script", script, flags=re.I)
        tag = f'<script src="./{name}" defer></script>'
        assert tag in html, "Update embed template to match source markup"
        html = html.replace(tag, "")
        injected += "\n<script>\n" + script + "\n</script>\n"
    html = html.replace("</body>", injected + "</body>")
    if re.search(r'(?:href|src)="\./', html):
        raise ValueError("Standalone snapshot must not refer to external local assets")
    SNAPSHOT.write_text(html, encoding="utf-8")
    print("Single file:", SNAPSHOT, SNAPSHOT.stat().st_size, "bytes")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--single", action="store_true")
    build(p.parse_args().single)

