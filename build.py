import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
VERSION = "1.0.0"


def build_one(browser: str, manifest: str, zip_suffix: str) -> Path:
    out = DIST / browser
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(SRC, out)
    (out / manifest).replace(out / "manifest.json")
    (out / "manifest.chrome.json").unlink(missing_ok=True)
    (out / "manifest.firefox.json").unlink(missing_ok=True)
    zpath = DIST / f"tablecopy-{browser}-{VERSION}.{zip_suffix}"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(out.rglob("*")):
            if f.is_file():
                zf.write(f, f.relative_to(out).as_posix())
    return zpath


if __name__ == "__main__":
    DIST.mkdir(exist_ok=True)
    c = build_one("chrome", "manifest.chrome.json", "zip")
    f = build_one("firefox", "manifest.firefox.json", "xpi")
    print("built:", c, f)
