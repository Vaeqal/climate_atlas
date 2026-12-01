# Data & Imagery Licences

The code in this repository is licensed under the **Apache License 2.0** (see [`LICENSE`](LICENSE)).

The built atlas pages (`index.html`, `dossier.html`) and the pre-normalised data snapshots under `src/data/` embed third-party datasets under their own licences. Those upstream licences apply whenever you redistribute the built pages or data files.

## Key licence notices

- **ShareAlike & NonCommercial (PRIMAP-hist):** 18 shipped emissions layers come from **PRIMAP-hist** under **CC BY-NC-SA 4.0**. Because `index.html` and `dossier.html` embed those series, PRIMAP-hist's CC BY-NC-SA 4.0 terms carry to copies of the built pages that include them. If you need a purely commercial or non-ShareAlike build, remove the PRIMAP-hist series before rebuilding.
- **Public-health / non-promotional terms:** **WHO Global Health Observatory** data is licensed for public health purposes with attribution and no commercial promotion; **FAOSTAT** data is CC BY 4.0 with FAO's database terms (no use to promote a commercial enterprise).
- **Sources without an explicit licence:**
  - **Fossil Fuel Subsidy Tracker (OECD + IISD)** (`4` shipped subsidy series): no explicit tracker-level licence found (`© IISD and OECD`); included with full attribution to the tracker and underlying component providers (IMF, IEA, OECD).
  - **Hand-curated headline initiatives** (optional projects overlay): one-line factual descriptions drawn from each initiative's public pages; those pages publish no data licence, so none is asserted, and there is no single upstream URL (each card links to its own public page).
- **Non-redistributable series excluded:** IEA/OECD-restricted Climate Watch series, IEA-EDGAR CC BY-NC-ND fossil CO₂, and Climate Action Tracker series are **not shipped** in this release (`0` shipped series).

## Complete list of shipped sources

| Provider / Dataset | Scope in atlas | Licence & attribution |
|---|---|---|
| Climate TRACE | 10 shipped series | CC BY 4.0 except enumerated external datasets (https://climatetrace.org/data) |
| Climate Watch (WRI) | 1 shipped series | Third-party; WRI cannot grant original rights — cite FAOSTAT · Not WRI-authored CC BY. (https://www.fao.org/contact-us/terms/db-terms-of-use/en/) |
| Climate Watch (WRI) | 10 shipped series | CC BY 4.0 for WRI-authored Climate Watch series · WRI cannot grant rights over embedded third-party series (IEA, FAOSTAT, etc.). (https://www.climatewatchdata.org/about/permissions) |
| EDGAR (JRC) | 1 shipped series | CC BY 4.0 for EU-owned EDGAR material · IEA-EDGAR fossil CO2 component is separately CC BY-NC-ND / IEA-encumbered. (https://edgar.jrc.ec.europa.eu/dataset_ghg2025) |
| Ember (17 Nov 2026 release) | 56 shipped series | CC BY 4.0; Yearly Electricity Data (updated 17 November 2026), ember-energy.org (https://ember-energy.org/data/yearly-electricity-data/) |
| Fossil Fuel Subsidy Tracker (OECD + IISD) | 4 shipped series | No explicit tracker-level licence found (© IISD and OECD) (https://fossilfuelsubsidytracker.org/) |
| Global Carbon Project / Global Carbon Budget | 7 shipped series | CC BY 4.0 (https://www.globalcarbonproject.org/carbonbudget/) |
| Our World in Data CO2 & GHG dataset | 76 shipped series | CC BY for OWID-produced data/visualizations/code; upstream licences also apply · Third-party series redistributed by OWID keep their original licences; co-cite upstreams. Do not use the NZT net-zero grapher as this dataset's licence primary. (https://github.com/owid/co2-data) |
| PRIMAP-hist | 18 shipped series | CC BY-NC-SA 4.0 (PRIMAP-hist v2.7+) · Non-commercial; ShareAlike propagates to combined artifacts. (https://primap.org/primap-hist/) |
| CEDS (Community Emissions Data System), v_2024_07_08 | 7 shipped series | CC BY 4.0 (https://zenodo.org/records/12803197) |
| Climate Watch (WRI) | 7 shipped series | CC BY 4.0 for WRI-authored series (https://www.climatewatchdata.org/about/permissions) |
| U.S. Energy Information Administration (EIA) | 6 shipped series | Public domain (U.S. Government work); attribution requested (https://www.eia.gov/about/copyrights_reuse.php) |
| FAO, FAOSTAT | 8 shipped series | CC BY 4.0, with FAO's database terms (no use to promote a commercial enterprise) (https://www.fao.org/contact-us/terms/db-terms-of-use/en/) |
| Global Forest Watch / University of Maryland (Hansen et al., GFC v1.13) | 4 shipped series | CC BY 4.0 (https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/download.html) |
| Internal Displacement Monitoring Centre (IDMC), GIDD | 3 shipped series | CC BY-IGO (https://data.humdata.org/dataset/idmc-internal-displacements-new-displacements-associated-with-disasters) |
| World Health Organization, Global Health Observatory | 1 shipped series | WHO dataset licence: royalty-free use "for public health purposes", with attribution to WHO; minimal alteration; no commercial promotion (https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions) |
| World Bank / ESMAP, Global Solar Atlas (Solargis) | 1 shipped series | CC BY 4.0 (https://datacatalog.worldbank.org/search/dataset/0038379) |
| World Bank, What a Waste 3.0 | 4 shipped series | CC BY 4.0 (https://datacatalog.worldbank.org/search/dataset/0039597/what-a-waste-global-database) |
| World Bank, World Development Indicators | 10 shipped series | CC BY 4.0 (World Bank default for its datasets); per-indicator custodian notes kept in the indicator metadata (https://datacatalog.worldbank.org/public-licenses) |
| WRI, Aqueduct 4.0 country rankings | 10 shipped series | CC BY 4.0 (https://www.wri.org/data/aqueduct-40-country-rankings) |
| European Environment Agency (EEA) | 4 shipped series | CC BY 4.0 (https://www.eea.europa.eu/en/datahub/datahubitem-view/e9ce7eb8-8439-4f2f-96f8-279a36c5fa7a) |
| European Union (Regulation (EU) 2018/842) | 1 shipped series | reuse authorised (Decision 2011/833/EU) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02018R0842-20230516) |
| Global Energy Monitor (GIPT) | 5 shipped series | CC BY 4.0 (globalenergymonitor.org/creative-commons-license) (https://globalenergymonitor.org/projects/global-integrated-power-tracker) |
| International Energy Agency (IEA) | 12 shipped series | CC BY 4.0; CCUS Projects Database (2026), iea.org (https://www.iea.org/data-and-statistics/data-product/ccus-projects-database) |
| Climate Watch Net-Zero Tracker (WRI) | Core net-zero target layers (climatewatch_net_zero_slice retrieved 2026-07-19T19:10:00+00:00) | Climate Watch net-zero indicator content (WRI-authored), CC-BY-4.0. (https://www.climatewatchdata.org/) |
| EDGAR 2025 GHG (European Commission JRC) | Core national GHG & per-capita layers (EDGAR_2025_GHG, 1970-2024, GWP_100_AR5_GHG) | European Union material is CC BY 4.0 unless otherwise noted; IEA-EDGAR CO2 has separate restrictions, but this total-GHG extract is retained with the EDGAR rights note. (https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/EDGAR/datasets/EDGAR_2025_GHG/EDGAR_AR5_GHG_1970_2024.zip) |
| Ember Yearly Electricity Data | Core electricity mix & generation layers (ember-data-api main, api_generation_yearly.csv) | CC BY 4.0 (Ember API documentation). (https://raw.githubusercontent.com/ember-energy/ember-data-api/main/data/api_generation_yearly.csv) |
| Natural Earth 1:50m Admin-0 Map Units v5.1.2 | Country map boundaries | Public domain (https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_map_units.geojson) |
| NASA Blue Marble Next Generation (Visible Earth) | Satellite background (July 2004 composite (world.topo.bathy.200407), 3x5400x2700) | Public domain (NASA imagery use policy); attribution requested, not required — Credit: NASA Earth Observatory (Reto Stockli, NASA Goddard Space Flight Center) (https://visibleearth.nasa.gov/image-use-policy) |
| An open-access database of nature-based carbon offset project boundaries (Karnik, Kilbride, Goodbody, Ross and Ayrey — Zenodo deposit) | Mapped projects & initiatives (optional overlay) | CC BY 4.0 (https://zenodo.org/records/11459391) |
| Hand-curated headline initiatives (Atlas curators, from each initiative's public pages) | Mapped projects & initiatives (optional overlay) | No explicit licence found (No single upstream URL — each initiative card links to its own public page) |
| Climate Change Tracker (Data for Action Foundation) | On-demand country emissions chart (loaded only when opened over HTTP/HTTPS; not embedded) | CC BY (https://climatechangetracker.org/terms) |
