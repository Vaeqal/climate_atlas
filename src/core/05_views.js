function cleanScaleNote(s) {
  if (!s || !s.scale_note) return "";
  const raw = s.scale_note;
  if (/^Bins: quintiles/i.test(raw)) return "Colour bands group countries into equal-sized bands, split at powers of ten where values span wide ranges.";
  if (/^Scale: diverging about a stated reference/i.test(raw)) {
    const m = raw.match(/reference\s+—\s+([^—]+?)\s+—/);
    return m ? `Colour bands split at ${m[1].trim()}, with two bands on each side.` : "Colour bands split at the reference value, with two bands on each side.";
  }
  if (/^Swatches are states in the source vocabulary/i.test(raw)) return "Colours distinguish categories and do not imply a ranking.";
  return raw;
}
function cleanNotShippedName(id) {
  return (id.split("__")[1] || id).replace(/_/g, " ");
}
function cleanNotShippedReason(reason) {
  if (!reason) return "";
  if (/Data Explorer with no API/i.test(reason)) return "Published through an interactive web explorer without a bulk download API.";
  if (/has no \(gas, sector\) mapping on disk/i.test(reason)) return "Not included in the downloaded Climate Watch extract.";
  if (/not in the cached extract: the cached workbook/i.test(reason)) return "Not included in the EDGAR total-GHG extract used here.";
  if (/not in the cached yearly generation file/i.test(reason)) return "Published in a separate Ember release not included in this snapshot.";
  if (/not a column of the cached fossil-CO2 flat file/i.test(reason)) return "Published in a separate Global Carbon Budget land-use file not included here.";
  if (/needs a free account and a browser login/i.test(reason)) return "Requires an IEA account login; the tracker's IEA series is used instead.";
  if (/cannot be isolated from the tracker workbook/i.test(reason)) return "Explicit-only subset is not separated in the tracker file used here.";
  if (/returns 403 to non-browser clients/i.test(reason)) return "Not available for automated download; the tracker's OECD series is used instead.";
  return reason;
}
function satelliteCredit() {
  const el = document.getElementById("data-imagery");
  if (!el) return "";
  try { const m = J("data-imagery"); return `${m.source.split(" (")[0]}, July 2004 composite · public domain`; } catch (_) { return ""; }
}
function allLicencesList() {
  const seen = new Set(), out = [];
  const add = text => { const t = (text || "").trim(); if (t && !seen.has(t)) { seen.add(t); out.push(t); } };
  for (const v of Object.values(C23.licences || {})) add(v);
  const sm = (ATL.meta && ATL.meta.source_manifest && ATL.meta.source_manifest.sources) || {};
  if (sm.climate_watch_net_zero) add("Climate Watch net-zero (WRI) · " + sm.climate_watch_net_zero.rights_note);
  if (sm.edgar_2025_ghg) add("EDGAR (JRC) · " + sm.edgar_2025_ghg.rights_note);
  if (sm.ember_generation) add("Ember · " + sm.ember_generation.rights_note);
  if (typeof ACT !== "undefined" && ACT && ACT.sources) {
    for (const s of Object.values(ACT.sources)) {
      const lic = s.licence === "no_explicit_licence_found" ? "no explicit licence found" : s.licence;
      add(`${s.short_label || s.title} (${s.publisher}) · ${lic}`);
    }
  }
  if (typeof CCT !== "undefined") add("Climate Change Tracker (Data for Action Foundation) · CC BY (embedded charts)");
  const sat = satelliteCredit(); if (sat) add(sat);
  if (ATL.meta && ATL.meta.boundary_source) add(`${ATL.meta.boundary_source.name} ${ATL.meta.boundary_source.version} · ${ATL.meta.boundary_source.license}`);
  return out;
}
function allLicencesHTML() {
  const list = allLicencesList();
  return `<section class="sg-sec"><details class="sg-all"><summary>All atlas sources and licences (${list.length})</summary><ul class="sg-used">` +
    list.map(t => `<li><small>${esc(t)}</small></li>`).join("") +
    `</ul><p><small><a href="DATA_LICENSES.md" target="_blank" rel="noopener">Full data licences and attributions (DATA_LICENSES.md)</a></small></p></details></section>`;
}

/* Metric-level sources (the world view's "Sources & licences"). */
function cleanConversionNote(conv) {
  if (!conv) return "";
  if (/tCO2e\s*->\s*MtCO2e/i.test(conv)) return "converted from source tonnes";
  if (/USD nominal\s*->\s*USD billion/i.test(conv)) return "converted from nominal USD";
  if (/kt\s*->\s*Mt/i.test(conv)) return "converted from thousand tonnes";
  if (/Gg\s*->\s*Mt/i.test(conv)) return "converted from gigagrams (thousand tonnes)";
  if (/MW\s*->\s*GW/i.test(conv)) return "converted from megawatts";
  return "converted at ingest";
}
function metricSourcesHTML(m) {
  const vals = valuesOf(m.src), n = m.cat ? CODES.filter(c => hasSrc(m.src, c)).length : vals.length;
  const prod = producerOf(m.src), lic = licenceOf(m.src);
  const licLine = lic && lic.toLowerCase().startsWith(prod.toLowerCase()) ? esc(lic) : `<b>${esc(prod)}</b>${lic ? ". " + esc(lic) : ""}`;
  let h = `<section class="sg-sec"><h4>${esc(m.label)}</h4><p>${licLine}</p>`;
  if (m.src === "atlas:per_capita" && PER_CAPITA_NOTE) h += `<p>${esc(PER_CAPITA_NOTE)}</p>`;
  if (m.src.startsWith("c23:")) {
    const key = m.src.slice(4), c = CELL[key], s = C23.series[key];
    if (c) {
      const conv = s && s.provenance && s.provenance.unit_conversion;
      const unitNote = conv ? ` Unit shown: ${c.unit} (${cleanConversionNote(conv)}).` : (c.unit ? ` Unit: ${c.unit}.` : "");
      h += `<p>${esc(c.description)}${esc(unitNote)}</p>`;
    }
    const sn = cleanScaleNote(s); if (sn) h += `<p>${esc(sn)}</p>`;
  }

  const sts = blankStates(m.src), cnt = sts.map(st => CODES.filter(c => blankOf(m.src, c) === st.label).length), nb = cnt.reduce((a, b) => a + b, 0);
  const abs = CODES.length - n - nb;
  if (sts.length) {
    h += `<p>${n} of ${CODES.length} countries have a value; ${sts.map((st, k) => `${cnt[k]} read “${esc(st.label)}”`).join("; ")} (plain grey)${abs ? `; ${abs} without a record are hatched` : ""}.</p></section>`;
  } else {
    h += abs ? `<p>${n} of ${CODES.length} countries have a record; ${abs} without a record are hatched, never shown as zero.</p></section>`
      : `<p>All ${CODES.length} countries have a record.</p></section>`;
  }
  h += allLicencesHTML();
  h += `<section class="sg-sec"><h4>Scales and colours</h4><p>Each colour shows one measure, grouped into bands from the data (or split at a reference value). Ranks such as “6th of 220” order countries with a record from highest to lowest.</p></section>`;
  const sat = satelliteCredit();
  h += `<section class="sg-sec"><h4>Map and snapshot</h4><p>Boundaries: ${esc(ATL.meta.boundary_source.name)} ${esc(ATL.meta.boundary_source.version)} · ${esc(ATL.meta.boundary_source.license)}.${sat ? " Satellite background: " + esc(sat) + "." : ""} Data snapshot: ${esc(SNAPSHOT_LABEL)}.</p><p>Svalbard is drawn inside Norway’s map boundary and takes Norway’s colour on every layer, including EU Effort Sharing layers.</p></section>`;
  h += `<section class="sg-sec"><details class="sg-all"><summary>Not included in this snapshot (${C23.not_shipped.length} source layers)</summary><ul class="sg-ns">`;
  for (const x of C23.not_shipped) h += `<li><b>${esc(x.producer)}</b> · ${esc(cleanNotShippedName(x.layer_id))} — ${esc(cleanNotShippedReason(x.reason))}</li>`;
  h += `</ul></details></section>`;
  return h;
}
/* One-line attribution for the active layer (always visible, quiet). */
function attribution(m) { return producerOf(m.src) + " · " + (dataYear(m.src) || "") ; }

/* Sectors of one country (Climate TRACE), largest first; negatives kept apart. */
function sectorRows(iso) {
  const rows = []; for (const s of SECTORS) { const g = getSrc(s.src, iso); if (g) rows.push(Object.assign({ v: g.v }, s)); }
  rows.sort((a, b) => b.v - a.v); return rows;
}
function fuelRows(iso) { const rows = []; for (const f of FUELS) { const g = getSrc(f.src, iso); if (g) rows.push(Object.assign({ v: g.v, y: g.y }, f)); } rows.sort((a, b) => b.v - a.v); return rows; }
function producerRows(iso) { const rows = []; for (const p of PRODUCERS) { const g = getSrc(p.src, iso); if (g) rows.push(Object.assign({ v: g.v, y: g.y }, p)); } return rows; }
function targetInfo(iso) {
  const t = ATL.layers.target[iso];
  if (!t || t.target_state !== "target_present") return { present: false, state: t ? t.target_state : "no_row" };
  return { present: true, year: t.target_year ? Number(t.target_year) : null, status: t.target_status, scope: t.target_scope, type: t.target_type };
}
/* The profile's list of every quantity it can print (for the gaps count). */
const PROFILE_SRCS = [
  ...["ghg", "ghg_pc", "co2_growth", "co2_share", "co2_cum_share", "warming", "clean", "intensity", "generation", "nz_year", "subsidy", "population", "gdp"].map(id => ({ src: MET[id].src, label: MET[id].short, year: MET[id].year })),
  ...SECTORS.map(s => ({ src: s.src, label: "Sector: " + s.label })),
  ...FUELS.map(f => ({ src: f.src, label: "Fuel: " + f.label })),
];
function gapCount(iso) { return PROFILE_SRCS.filter(s => s.src === MET.subsidy.src ? !subsidyFor(iso) : !hasSrc(s.src, iso)).length; }
