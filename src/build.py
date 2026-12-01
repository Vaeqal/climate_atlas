"""Build index.html (Orbit) and dossier.html (Dossier) from src/.

Python 3 standard library only — no external packages required.

Usage (from the repository root):
    python src/build.py          # rebuild index.html and dossier.html
    python src/build.py --check  # verify built pages match src/
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
OUT_NAME = {"orbit": "index.html", "dossier": "dossier.html"}
PAGES = ("dossier", "orbit")
CORE_JS = ("00_data.js", "05_views.js", "10_globe.js", "12_shared_globe.js", "20_state.js")
SHARED_GLOBE = SRC / "core" / "globe.json"

SHARED_PAYLOADS = (
    ("data-atlas", SRC / "data" / "atlas.json"),
    ("data-commitments", SRC / "data" / "commitments.json"),
    ("data-layers", SRC / "data" / "layers.json"),
    ("data-markers", SRC / "data" / "markers.json"),
    ("data-imagery", SRC / "data" / "imagery.json"),
    ("atlas-globe", SHARED_GLOBE),
)

PAGE_EXTRA = {
    "dossier": {
        "payloads": (
            ("data-projects", SRC / "data" / "projects.json"),
            ("data-subtypes", SRC / "dossier" / "subtypes.json"),
        ),
        "core": ("30_points.js", "registry.js"),
        "modules": ("actors.js", "settings.js", "layers.js", "cct.js"),
    },
}


# ------------------------------------------------------------------ colour
def _srgb_to_lin(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def _lin_to_srgb(c: float) -> float:
    c = max(0.0, min(1.0, c))
    return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055


def hex_to_rgb(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))  # type: ignore[return-value]


def rgb_to_hex(rgb) -> str:
    return "#" + "".join(f"{max(0, min(255, round(c * 255))):02x}" for c in rgb)


def to_oklab(h: str):
    r, g, b = (_srgb_to_lin(c) for c in hex_to_rgb(h))
    l_ = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m_ = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s_ = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l_, m_, s_ = (math.copysign(abs(x) ** (1 / 3), x) for x in (l_, m_, s_))
    return (
        0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
        1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
        0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
    )


def from_oklab(lab) -> str:
    L, a, b = lab
    l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s_ = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    r = 4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_
    g = -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_
    bb = -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_
    return rgb_to_hex(tuple(_lin_to_srgb(c) for c in (r, g, bb)))


def sample(anchors: list[str], t: float) -> str:
    if len(anchors) == 1:
        return anchors[0]
    x = t * (len(anchors) - 1)
    i = min(int(x), len(anchors) - 2)
    f = x - i
    a, b = to_oklab(anchors[i]), to_oklab(anchors[i + 1])
    return from_oklab(tuple(a[k] + (b[k] - a[k]) * f for k in range(3)))


def ramp(anchors: list[str], n: int) -> list[str]:
    return [sample(anchors, i / (n - 1)) if n > 1 else anchors[-1] for i in range(n)]


def page_palette(name: str) -> dict:
    shared = json.loads(SHARED_GLOBE.read_text(encoding="utf-8"))
    page = json.loads((SRC / name / "palette.json").read_text(encoding="utf-8"))
    clash = sorted(set(page) & (set(shared["ramps"]) | {"globe"}))
    if clash:
        raise SystemExit(f"{name}/palette.json may not set shared globe settings: {clash}")
    return {**shared["ramps"], "globe": shared["look"], "page": page.get("page", {})}


def derive_palette(p: dict) -> dict:
    out = {
        "seq": {}, "year": {}, "alt": {}, "calm": {}, "div": {}, "mid": {},
        "cat": p["cat"], "globe": p["globe"], "page": p.get("page", {}),
    }
    for n in range(1, 12):
        for fam in ("seq", "year", "alt", "calm"):
            out[fam][str(n)] = ramp(p[fam], n)
    for fam in ("div", "mid"):
        for lo in range(1, 7):
            for hi in range(1, 7):
                low = ramp(p[fam]["low"], lo) if lo > 1 else [p[fam]["low"][-1]]
                high = ramp(p[fam]["high"], hi) if hi > 1 else [p[fam]["high"][0]]
                out[fam][f"{lo}:{hi}"] = low + high
    return out


# ------------------------------------------------------------------ assembly
def _json_block(block_id: str, payload_text: str) -> str:
    obj = json.loads(payload_text)
    body = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f'<script type="application/json" id="{block_id}">{body}</script>'


def assemble(name: str) -> str:
    pdir = SRC / name
    skeleton = (pdir / "skeleton.html").read_text(encoding="utf-8")
    style = (pdir / "style.css").read_text(encoding="utf-8")
    palette = derive_palette(page_palette(name))
    extra = PAGE_EXTRA.get(name, {})

    blocks = [
        _json_block(bid, path.read_text(encoding="utf-8"))
        for bid, path in SHARED_PAYLOADS + tuple(extra.get("payloads", ()))
    ]
    blocks.append(_json_block("atlas-palette", json.dumps(palette, ensure_ascii=False, sort_keys=True)))

    js_parts = [(SRC / "core" / f).read_text(encoding="utf-8") for f in CORE_JS + tuple(extra.get("core", ()))]
    js_parts.extend((pdir / f).read_text(encoding="utf-8") for f in extra.get("modules", ()))
    js_parts.append((pdir / "app.js").read_text(encoding="utf-8"))
    script = "\n".join(js_parts)

    for slot in ("@@STYLE@@", "@@PAYLOADS@@", "@@SCRIPT@@"):
        if skeleton.count(slot) != 1:
            raise SystemExit(f"{name}/skeleton.html must contain {slot} exactly once")
    html = (
        skeleton.replace("@@STYLE@@", style)
        .replace("@@PAYLOADS@@", "\n".join(blocks))
        .replace("@@SCRIPT@@", script)
    )
    return html.replace("\r\n", "\n")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="compare fresh build with shipped HTML files")
    ap.add_argument("--only", choices=PAGES)
    args = ap.parse_args(argv)
    names = [args.only] if args.only else list(PAGES)
    bad = 0
    for name in names:
        html = assemble(name)
        target = ROOT / OUT_NAME[name]
        if args.check:
            actual = target.read_bytes().replace(b"\r\n", b"\n") if target.is_file() else b""
            same = actual == html.encode("utf-8")
            print(f"{name}: {'identical' if same else 'DIFFERS'}")
            bad += not same
        else:
            target.write_bytes(html.encode("utf-8"))
            print(f"built {target.relative_to(ROOT).as_posix()} ({len(html.encode('utf-8')):,} bytes)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
