"""Bump every cache-busting version in one place.

Usage:
    python tools/bump_version.py          # next version (current + 1)
    python tools/bump_version.py 104      # explicit version

Touched: kiosk.html, _test_harness.html, the workflow chart, and BELLE_AUDIO_V in belle.js.
Prints a before/after line for each file so the change is auditable.
"""
import io
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HTML = [
    ROOT / "kiosk.html",
    ROOT / "index.html",
    ROOT / "_test_harness.html",
]
BELLE = ROOT / "belle.js"


def versions(text):
    return [int(x) for x in re.findall(r"v=(\d+)", text)]


def current():
    seen = []
    for p in HTML:
        seen += versions(io.open(p, encoding="utf-8", newline="").read())
    m = re.search(r"BELLE_AUDIO_V\s*=\s*(\d+)", io.open(BELLE, encoding="utf-8", newline="").read())
    if m:
        seen.append(int(m.group(1)))
    return max(seen) if seen else 0


def replace(path, pattern, new):
    s = io.open(path, encoding="utf-8", newline="").read()
    after, n = re.subn(pattern, new, s)
    if n:
        io.open(path, "w", encoding="utf-8", newline="").write(after)
    print(f"{path.relative_to(ROOT)}: {n} replacement(s)")


def main():
    old = current()
    new = int(sys.argv[1]) if len(sys.argv) > 1 else old + 1
    if new <= old:
        raise SystemExit(f"new version {new} must be greater than current {old}")
    print(f"cache version: {old} -> {new}")
    for p in HTML:
        replace(p, r"v=\d+", f"v={new}")
    replace(BELLE, r"BELLE_AUDIO_V\s*=\s*\d+", f"BELLE_AUDIO_V = {new}")
    after = current()
    print(f"verified current version now: {after}")
    if after != new:
        raise SystemExit("version verification failed")


if __name__ == "__main__":
    main()
