# Climate Atlas (v1.0.1)

A self-contained interactive global climate atlas: public country-level climate data (emissions, energy mix, net-zero targets, warming attribution, subsidies, impacts, and mapped projects & initiatives) drawn on one globe with recorded provenance and licences.

- **`index.html`** — welcome globe (*Orbit*) with seven headline questions and a direct link into the full atlas.
- **`dossier.html`** — the full atlas (*Dossier*): 80+ country-level layers, country profiles, multi-source comparisons, settings, and mapped projects & initiatives.

## Open locally

1. **Directly from disk (`file://`):** open `index.html` or `dossier.html` in any modern browser (WebGL 2 recommended; Canvas 2D fallback included).
2. **With a local static server:**

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/` (welcome globe) or `http://localhost:8000/dossier.html` (full atlas).

## Host it

The repository root is a plain static site — upload `index.html`, `dossier.html`, `imagery/`, and `DATA_LICENSES.md` to any static host.

To host on **GitHub Pages** in one step:

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**.

## Adjust, rebuild, and test

Editable sources live under `src/` (`src/core/` for shared globe, data, and registry modules; `src/dossier/` and `src/orbit/` for page layout, CSS, and palettes; `src/data/` for the pre-normalised data snapshots). Rebuild and verify both pages with Python 3 (standard library only, zero dependencies to install):

```bash
python src/build.py          # rebuilds index.html and dossier.html
python src/build.py --check  # verifies the built pages match src/
python src/test_atlas.py     # runs the self-contained verification suite
```

## Offline & network behaviour

- Opening `index.html` or `dossier.html` makes **zero external network requests**. All country data is embedded in the HTML pages, and the NASA Blue Marble satellite background loads from the sibling `imagery/` folder.
- **Optional on-demand chart:** when served over HTTP/HTTPS, opening a country profile in `dossier.html` and explicitly expanding the closed *Climate Change Tracker* block loads that country's chart from `https://climatechangetracker.org`. Nothing is fetched until you open the block, and from `file://` it shows a plain link instead.

## Licences

- **Code:** Apache License 2.0 ([`LICENSE`](LICENSE)).
- **Data & imagery:** third-party datasets embedded in `index.html`, `dossier.html`, and `src/data/` keep their original licences and attributions, listed in full in [`DATA_LICENSES.md`](DATA_LICENSES.md). In particular, 18 layers come from PRIMAP-hist under **CC BY-NC-SA 4.0**, which carries to copies of the built pages that include them.
