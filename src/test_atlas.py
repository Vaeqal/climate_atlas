"""Self-contained verification suite for Climate Atlas (Python 3 stdlib only).

Usage (from the repository root):
    python src/test_atlas.py
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"


def _iter_text_files():
    for p in sorted(ROOT.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT).as_posix()
        if rel.startswith(".git/") or rel == ".git":
            continue
        if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".gif", ".webp", ".ico"):
            continue
        if p.name.endswith(".jpg.js"):
            continue
        yield p, rel


class TestClimateAtlas(unittest.TestCase):
    def test_build_check_passes(self):
        r = subprocess.run(
            [sys.executable, str(SRC / "build.py"), "--check"],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(r.returncode, 0, msg=r.stdout + r.stderr)

    def test_clean_architecture(self):
        self.assertFalse((SRC / "concepts").exists(), "legacy src/concepts/ should not exist")
        self.assertFalse((SRC / "js").exists(), "legacy src/js/ should not exist")
        self.assertFalse((SRC / "chrome").exists(), "legacy src/chrome/ should not exist")
        self.assertTrue((SRC / "core" / "registry.js").is_file(), "src/core/registry.js missing")
        build_text = (SRC / "build.py").read_text(encoding="utf-8")
        self.assertNotIn("_end_of_statement", build_text, "JS brace parser should not exist in src/build.py")
        self.assertNotIn("inherit_module", build_text, "inherit_module should not exist in src/build.py")

    def test_prenormalised_layers(self):
        layers = json.loads((SRC / "data" / "layers.json").read_text(encoding="utf-8"))
        cells = {c["series"]: c for q in layers["registry"] for c in q["cells"]}
        series = layers["series"]

        # Converted display units baked in at export time
        self.assertEqual(cells["climate_trace__country_total"]["unit"], "Mt CO₂e")
        self.assertEqual(cells["climate_trace__country_annual_power"]["unit"], "Mt CO₂e")
        self.assertEqual(cells["climate_trace__country_annual_fluorinated_gases"]["unit"], "Mt CO₂e")
        self.assertEqual(cells["ffst__country_subsidy_total::IMF"]["unit"], "bn USD")
        self.assertEqual(cells["primap_hist__histcr__total_ch4"]["unit"], "Mt CH₄")
        self.assertEqual(cells["primap_hist__histcr__total_n2o"]["unit"], "Mt N₂O")

        # Change series signed flag and stated blank states
        self.assertTrue(series["owid__co2_growth_prct"].get("signed"))
        self.assertFalse(series["climate_watch__hist_sector_lulucf"].get("signed"))
        blanks = series["cw__lts_submitted"].get("blank") or []
        self.assertTrue(any(b.get("label") == "not submitted" for b in blanks))

        # No unread publishedUnit field
        self.assertFalse(any("publishedUnit" in c for c in cells.values()))

    def test_zero_internal_leftovers(self):
        # Construct tokens dynamically so this test file itself stays clean.
        pats = (
            ("ticket_id", re.compile(r"\b" + "CLIMATE" + r"-\d+[A-Z]?\b")),
            ("review_id", re.compile(r"\bR(?:0[1-9]|1[0-9]|2[0-4])\b")),
            ("wave_id", re.compile(r"\bC5[0-9]\b")),
            ("ruling", re.compile(r"\b(?:owner|user|charter)\s+ruling\b", re.I)),
            ("option_ab", re.compile(r"\b[Oo]ption\s+[AB]\b")),
            ("legacy_ref", re.compile(r"\b(?:main\s+atlas|concept\s+[AC])\b", re.I)),
            ("workspace_path", re.compile(r"""(?:^|[\s'"(\[])(?:docs|scripts|tests|archive|atlas_src)/""")),
            ("legacy_fix", re.compile(r"\b(?:fixes" + r"50|verify_climate|build_climate|c08_disagreement|publishedUnit|__C3[123])\b")),
        )
        hits = []
        for p, rel in _iter_text_files():
            if rel == "src/test_atlas.py":
                continue
            text = p.read_text(encoding="utf-8", errors="ignore")
            for label, pat in pats:
                m = pat.search(text)
                if m:
                    hits.append(f"[{label}] {rel}: {m.group(0)!r}")
        self.assertEqual(hits, [], msg="Internal leftovers found:\n" + "\n".join(hits[:20]))

    def test_data_licenses_coverage_and_urls(self):
        dl = (ROOT / "DATA_LICENSES.md").read_text(encoding="utf-8")
        layers = json.loads((SRC / "data" / "layers.json").read_text(encoding="utf-8"))
        used_keys = {c["licence_key"] for q in layers["registry"] for c in q["cells"] if c.get("licence_key")}
        for lk in sorted(used_keys):
            provider = layers["licences"][lk].split(" · ", 1)[0].strip()
            self.assertIn(provider, dl, f"DATA_LICENSES.md missing provider {provider!r} ({lk})")

        rows = [
            line for line in dl.splitlines()
            if line.startswith("| ") and not line.startswith("| Provider")
        ]
        self.assertGreaterEqual(len(rows), 25)
        for row in rows:
            if "Hand-curated headline initiatives" in row:
                self.assertIn("No single upstream URL", row)
            else:
                self.assertIn("https://", row, f"DATA_LICENSES.md row missing https:// URL: {row}")
        self.assertNotIn("CC-BY-4.0.csv.", dl)


if __name__ == "__main__":
    unittest.main(verbosity=2)
