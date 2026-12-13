"use strict";
const J = id => JSON.parse(document.getElementById(id).textContent);
const ATL = J("data-atlas"), C08 = J("data-commitments"), C23 = J("data-layers"), C14 = J("data-markers");
const TINY_DEFAULT = 0.01, TINY_BY_UNIT = {"°C": 0.001};
const PER_CAPITA_NOTE = "Divides EDGAR total greenhouse-gas emissions by Our World in Data population.";
const USUAL_YEAR = C23.usual_year || 2024;
function vocabLabels(src) {
  if (src.startsWith("c23:")) { const s = C23.series[src.slice(4)]; return (s && s.vocab_labels) || null; }
  if (src.startsWith("old:") && typeof OLD !== "undefined") { const sp = OLD.LAYERS[src.slice(4)]; return (sp && sp.vocabLabels) || null; }
  return null;
}
const PALETTE = J("atlas-palette");
const CODES = C23.codes.slice();                       // the 229-country universe
const IDX = {}; CODES.forEach((c, i) => IDX[c] = i);
const CELL = {};                                        // series -> registry cell (+ quantity)
for (const q of C23.registry) for (const cell of q.cells) CELL[cell.series] = Object.assign({ quantity: q }, cell);

const MAP_UNIT_NAMED = ["GBR", "CYP", "PSE", "PRT", "BEL", "TZA", "BIH", "ATG"];
function countryName(iso) {
  const t = ATL.layers.target[iso];
  if (MAP_UNIT_NAMED.includes(iso) && t) return t.country_name.split("_")[0];
  const c = ATL.countries[iso]; if (c) return c.name;
  return t ? t.country_name : iso;
}
const NAMES = {}; CODES.forEach(c => NAMES[c] = countryName(c));

const num = s => (s === "" || s === null || s === undefined) ? null : Number(s);

/* One getter per source key. Returns {v, y} or null. y = observation year. */
function getSrc(src, iso) {
  const [ns, key] = [src.slice(0, src.indexOf(":")), src.slice(src.indexOf(":") + 1)];

  if (ns === "old") return oldSrc(key, iso);
  if (ns === "c23") {
    const s = C23.series[key], i = IDX[iso];
    if (!s || i === undefined) return null;
    const v = s.values[i]; if (v === null || v === undefined) return null;
    return { v, y: s.years ? s.years[i] : null };
  }
  if (ns === "atlas") {
    if (key === "per_capita") { const r = ATL.per_capita[iso]; return r ? { v: Number(r.tonnes_per_capita), y: r.emissions_as_of } : null; }
    if (key === "population") { const r = ATL.per_capita[iso]; return r ? { v: Number(r.population), y: r.population_as_of } : null; }
    if (key === "emissions") { const r = ATL.layers.emissions[iso]; const v = r && num(r.emissions_mtco2e); return v === null || v === undefined ? null : { v, y: r.emissions_as_of }; }
    if (key.endsWith("_share")) {
      const c51s = C23.series["ember__" + key];
      if (c51s) {
        const i = IDX[iso];
        if (i !== undefined && c51s.values[i] !== null && c51s.values[i] !== undefined) {
          return { v: c51s.values[i], y: c51s.years ? c51s.years[i] : null };
        }
      }
      const r = ATL.layers.electricity[iso]; if (!r) return null;
      const v = num(r[key + "_pct"]); return v === null ? null : { v, y: r.electricity_as_of };
    }
    if (key.startsWith("target_")) {
      const r = ATL.layers.target[iso]; if (!r || r.target_state !== "target_present") return null;
      const raw = r[key]; if (raw === "" || raw === undefined) return null;
      return { v: key === "target_year" ? Number(raw) : raw, y: r.target_as_of };
    }
  }
  return null;
}
function hasSrc(src, iso) { return getSrc(src, iso) !== null; }

/* A series may state more than one (remediation after review: an EU outermost
   region is "covered as part of France", not "not applicable"): `blank` is a
   list of {label, codes}; the first takes look.blank, a second look.blankAlt. */
const _blankSets = {};
function blankStates(src) {
  const s = src.startsWith("c23:") ? C23.series[src.slice(4)] : null;
  return s && s.blank ? (Array.isArray(s.blank) ? s.blank : [s.blank]) : [];
}
function blankOf(src, iso) {
  if (hasSrc(src, iso)) return null;
  const sets = _blankSets[src] || (_blankSets[src] = blankStates(src).map(st => new Set(st.codes)));
  const k = sets.findIndex(x => x.has(iso));
  return k < 0 ? null : blankStates(src)[k].label;
}
function blankLabel(src) { const st = blankStates(src); return st.length ? st[0].label : null; }

/* Single-quantity ordering: position 1 = largest value, among countries of the
   229 universe that HAVE a record. Not a score, not a grade: one quantity, one
   ordering, and the denominator is always printed with it. */
const _rankCache = {};
function rankOf(src, iso) {
  if (!_rankCache[src]) {
    const vals = []; for (const c of CODES) { const g = getSrc(src, c); if (g && typeof g.v === "number") vals.push(g.v); }
    vals.sort((a, b) => b - a); _rankCache[src] = vals;
  }
  const g = getSrc(src, iso); if (!g || typeof g.v !== "number") return null;
  const vals = _rankCache[src]; let above = 0; for (const x of vals) { if (x > g.v) above++; else break; }
  return { pos: above + 1, n: vals.length };
}
function valuesOf(src) { const out = []; for (const c of CODES) { const g = getSrc(src, c); if (g && typeof g.v === "number") out.push({ iso: c, v: g.v, y: g.y }); } return out; }

const LEGACY_SCALES = {
  "atlas:per_capita": { edges: [1, 3, 7, 15], strict: true },           // v<1?0:v<3?1…
  "atlas:clean_share": { edges: [20, 40, 60, 80], strict: false },      // v<=20?0…
  "atlas:emissions": { edges: [1, 10, 100, 1000, 10000], strict: true },
  "atlas:target_year": { edges: [2040, 2050, 2060], strict: false, year: true },
};
function scaleFor(src) {
  if (src.startsWith("old:")) return oldScale(src.slice(4));
  if (LEGACY_SCALES[src]) { const l = LEGACY_SCALES[src]; return { kind: l.year ? "year" : "seq", edges: l.edges, strict: l.strict, ref: null }; }
  if (src.startsWith("c23:")) {
    const key = src.slice(4), s = C23.series[key];

    if (s.kind === "cat") { const col = s.colours; return { kind: "cat", vocab: s.vocab, ordered: !!s.ordered, colours: col && col.length === s.vocab.length ? col : null }; }
    const ref = s.reference, edges = s.edges;
    return { kind: ref === null || ref === undefined ? "seq" : "div", edges, strict: false, ref, refLabel: s.ref_label,
      median: ref !== null && ref !== undefined && /median/i.test((s.reference_text || "") + " " + (s.ref_label || "")),
      nonNeg: typeof s.min === "number" && s.min > -1e-9,
      zeroText: zeroRounded(key) ? zeroText(key) : null,
      yearUnit: (CELL[key] || {}).unit === "year",
      zeroLabel: s.zero_label && edges[0] === 0 ? s.zero_label : null };
  }
  return null;
}

function zeroRounded(key) { const s = C23.series[key]; return !!(s && s.zero_rounded); }
function tinyFor(unit) { for (const u in TINY_BY_UNIT) if ((unit || "").includes(u)) return TINY_BY_UNIT[u]; return TINY_DEFAULT; }
function zeroText(key) {
  const s = C23.series[key], c = CELL[key], t = tinyFor(c ? c.unit : "");
  return typeof s.min === "number" && s.min < 0 ? "≈ 0" : "< " + String(t);
}
function binOf(scale, v) {
  if (scale.kind === "old") return scale.bin(v);
  if (scale.kind === "cat") return scale.vocab.indexOf(v);
  const e = scale.edges;
  for (let i = 0; i < e.length; i++) if (scale.strict ? v < e[i] : v <= e[i]) return i;
  return e.length;
}
/* Concept palette lookup: swatches were generated at build time from the
   concept's palette.json anchors (Python, one source of truth; the verifier
   checks their contrast from the same file). */
function swatchesFor(scale, m) {
  if (scale.kind === "old") return scale.swatches;

  if (scale.kind === "cat") return scale.colours ? scale.colours : scale.ordered ? PALETTE.seq[String(scale.vocab.length)] : PALETTE.cat[String(scale.vocab.length)];
  const n = scale.edges.length + 1;

  if (scale.kind === "div") {
    const lo = scale.edges.indexOf(scale.ref) + 1, hi = n - lo;
    if (m && m.alt && !scale.median) return PALETTE.div[hi + ":" + lo].slice().reverse();
    return PALETTE[scale.median && PALETTE.mid ? "mid" : "div"][lo + ":" + hi];
  }
  if (scale.kind === "year") return PALETTE.year[String(n)];

  const zero = sw => scale.zeroLabel ? [PALETTE.div["2:1"][0]].concat(sw.slice(1)) : sw;
  if (m && m.calm && PALETTE.calm) return zero(PALETTE.calm[String(n)]);
  if (m && m.alt) return zero(PALETTE.alt[String(n)]);
  return zero(PALETTE.seq[String(n)]);
}
const hex2rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const M = (id, src, label, unit, extra) => Object.assign({ id, src, label, unit }, extra || {});
const METRICS = [
  // headline emissions
  M("ghg", "c23:edgar__ghg_total_ar5", "Greenhouse-gas emissions", "Mt CO₂e", { short: "GHG total", group: "Emissions", q: "Who emits the most?" }),
  M("ghg_pc", "atlas:per_capita", "Emissions per person", "t CO₂e", { short: "Per person", group: "Emissions", q: "Who emits most per person?" }),
  M("co2_growth", "c23:owid__co2_growth_prct", "CO₂ change on the year before", "%", { short: "CO₂ change", group: "Emissions", signed: true, q: "Is CO₂ still rising?" }),
  M("co2_share", "c23:owid__share_global_co2", "Share of world CO₂", "%", { short: "Share of world CO₂", group: "Emissions" }),
  M("co2_cum_share", "c23:owid__share_global_cumulative_co2", "Share of all CO₂ emitted to date", "%", { short: "Cumulative share", group: "Emissions" }),
  M("warming", "c23:owid__temperature_change_from_ghg", "Warming caused by emissions", "°C", { short: "Warming caused", group: "Impact", q: "Who caused the warming so far?" }),
  M("fossil_co2", "c23:gcb__fossil_co2_total", "Fossil CO₂", "Mt CO₂", { short: "Fossil CO₂", group: "Emissions" }),
  M("co2_pc", "c23:owid__co2_per_capita", "CO₂ per person", "t", { short: "CO₂ per person", group: "Emissions" }),
  M("cons_co2_pc", "c23:owid__consumption_co2_per_capita", "Consumption CO₂ per person", "t", { short: "Consumption CO₂ / person", group: "Emissions" }),
  M("lulucf", "c23:climate_watch__hist_sector_lulucf", "Land use and forests", "Mt CO₂e", { short: "Land use", group: "Emissions" }),
  // energy
  M("clean", "atlas:clean_share", "Clean electricity share", "%", { short: "Clean power", group: "Energy", alt: true, q: "How clean is the power?" }),
  M("fossil_el", "atlas:fossil_share", "Fossil share of electricity", "%", { short: "Fossil power", group: "Energy", noGlobe: true }),
  M("nuclear_el", "atlas:nuclear_share", "Nuclear share of electricity", "%", { short: "Nuclear power", group: "Energy", noGlobe: true }),
  M("intensity", "c23:ember__intensity_annual", "Carbon intensity of power", "g CO₂/kWh", { short: "Power intensity", group: "Energy" }),
  M("generation", "c23:ember__generation_yearly", "Electricity generated", "TWh", { short: "Generation", group: "Energy", calm: true }),
  M("capacity", "c23:ember__capacity_annual", "Generating capacity", "GW", { short: "Capacity", group: "Energy", calm: true }),
  M("energy_pc", "c23:owid__energy_per_capita", "Energy use per person", "kWh", { short: "Energy / person", group: "Energy" }),
  // commitments
  M("nz_year", "atlas:target_year", "Net-zero target year", "", { short: "Net-zero year", group: "Commitments", year: true, q: "Who has set a net-zero year?" }),
  M("nz_status", "c23:climate_watch__net_zero_status", "Net-zero target standing", "", { short: "Target standing", group: "Commitments", cat: true, q: "How firm are net-zero targets?" }),
  // money
  // FFST values are USD billions (provenance unit_conversion "USD nominal -> USD billion (/1e9)");

  M("subsidy", "c23:ffst__country_subsidy_total::IMF", "Explicit fossil-fuel subsidies (IMF)", "bn USD", { short: "Fossil subsidies", group: "Money", q: "Who subsidises fossil fuels?" }),
  // context
  M("population", "c23:owid__population", "Population", "", { short: "Population", group: "Context", count: true, noGlobe: true }),
  M("gdp", "c23:owid__gdp", "GDP (2011 int-$)", "$", { short: "GDP", group: "Context", money: true, noGlobe: true }),
];
const MET = {}; METRICS.forEach(m => MET[m.id] = m);

/* All four FFST subsidy arms (mutually exclusive across countries; 193 countries total). */
const SUBSIDY_ARMS = [
  { arm: "IMF", src: "c23:ffst__country_subsidy_total::IMF", label: "IMF via FFST" },
  { arm: "IEA", src: "c23:ffst__country_subsidy_total::IEA", label: "IEA via FFST" },
  { arm: "OECD", src: "c23:ffst__country_subsidy_total::OECD", label: "OECD via FFST" },
  { arm: "NRP Estimate", src: "c23:ffst__country_subsidy_total::NRP Estimate", label: "NRP Estimate via FFST" },
];
function subsidyFor(iso) {
  for (const a of SUBSIDY_ARMS) {
    const g = getSrc(a.src, iso);
    if (g) return Object.assign({ v: g.v, y: g.y }, a);
  }
  return null;
}

/* Sector and fuel breakdowns (the profile's "where it comes from"). */
const SECTORS = [
  ["power", "Power"], ["transportation", "Transport"], ["manufacturing", "Manufacturing"],
  ["fossil_fuel_operations", "Fossil-fuel operations"], ["agriculture", "Agriculture"],
  ["buildings", "Buildings"], ["waste", "Waste"], ["mineral_extraction", "Mineral extraction"],
].map(([k, l]) => ({ id: "sec_" + k, src: "c23:climate_trace__country_annual_" + k, label: l, unit: "Mt CO₂e" }));
SECTORS.push({ id: "sec_fgas", src: "c23:climate_trace__country_annual_fluorinated_gases", label: "Fluorinated gases", unit: "Mt CO₂e" });
const FUELS = [["coal", "Coal"], ["oil", "Oil"], ["gas", "Gas"], ["cement", "Cement"], ["flaring", "Flaring"], ["other", "Other"]]
  .map(([k, l]) => ({ id: "fuel_" + k, src: "c23:gcb__" + k + "_co2", label: l, unit: "Mt CO₂" }));
/* Same quantity, several producers: a real result (their spread), not a caveat. */
const PRODUCERS = [
  { id: "p_edgar", src: "c23:edgar__ghg_total_ar5", label: "EDGAR" },
  { id: "p_cw", src: "c23:climate_watch__hist_ghg_all_excl_lulucf", label: "Climate Watch" },
  { id: "p_primap_cr", src: "c23:primap_hist__histcr__total_excl_lulucf_kyoto_ghg", label: "PRIMAP-hist (CR)" },
  { id: "p_primap_tp", src: "c23:primap_hist__histtp__total_excl_lulucf_kyoto_ghg", label: "PRIMAP-hist (TP)" },
  { id: "p_owid", src: "c23:owid__total_ghg_excluding_lucf", label: "Our World in Data" },
];

/* ---------------------------------------------------------------- formatting
   Deterministic, and parseable by the verifier: digits, one decimal point,
   thousands commas, a leading minus/plus, an optional k/M/bn/tn suffix. */
function fmt(v, opts) {
  opts = opts || {};
  if (typeof v !== "number") return (opts.labels && opts.labels[v]) || String(v);
  if (opts.year) return String(Math.round(v));
  const a = Math.abs(v); let s;

  const tiny = opts.tiny !== undefined ? opts.tiny : tinyFor(opts.unit);
  if (a === 0 && opts.zeroText) return opts.zeroText;
  if (tiny && a > 0 && a < tiny) { if (a < tiny * 1e-6) return "0"; return (v > 0 ? "< " : "> −") + String(tiny); }
  if (opts.money || opts.count) {
    const units = [[1e12, "tn"], [1e9, "bn"], [1e6, "M"], [1e3, "k"]];
    for (const [d, u] of units) if (a >= d) { const x = v / d; s = (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2)) + " " + u; break; }
    if (!s) s = v.toFixed(0);
  } else if (a >= 1000) s = Math.round(v).toLocaleString("en-US");
  else if (a >= 100) s = v.toFixed(0);
  else if (a >= 10) s = v.toFixed(1);
  else if (a >= 1) s = v.toFixed(2);
  else if (a === 0) s = "0";
  else { const d = Math.min(8, 1 - Math.floor(Math.log10(a))); s = v.toFixed(d); }
  if (opts.signed && v > 0) s = "+" + s;
  return s.replace(/^-/, "−");
}
function ordinal(n) { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
/* A value element the verifier can recompute. */
function V(src, iso, text, cls) { return `<b class="${cls || "v"}" data-src="${esc(src)}" data-iso="${iso}">${esc(text)}</b>`; }
function R(src, iso, r, style, arm) {
  if (!r) return "";
  const t = style === "hash" ? `#${r.pos}` : ordinal(r.pos);
  const suf = arm ? ` (${esc(arm)})` : "";
  return `<span class="rk" title="Position among the ${r.n} countries with a record${arm ? " in " + esc(arm) : ""}, highest first" data-src="rank:${esc(src)}" data-iso="${iso}">${t} <i>of ${r.n}${suf}</i></span>`;
}

function fmtOpts(m) {
  const key = m.src.startsWith("c23:") ? m.src.slice(4) : null;
  return Object.assign({}, m, { zeroText: key && zeroRounded(key) ? zeroText(key) : null, labels: m.labels || vocabLabels(m.src) || undefined });
}
function metricValueHTML(m, iso, cls) {
  const g = getSrc(m.src, iso); if (!g) return null;
  return V(m.src, iso, fmt(g.v, m), cls);
}

function oddYear(src, y) { if (!y) return false; return String(y) !== String(dataYear(src)) || String(y) !== String(USUAL_YEAR); }
const _dataYear = {};
function dataYear(src) {
  // the modal observation year of a series (for a quiet "2024" tag)
  if (src in _dataYear) return _dataYear[src];
  const c = {}; for (const iso of CODES) { const g = getSrc(src, iso); if (g && g.y) c[g.y] = (c[g.y] || 0) + 1; }
  let best = null, bn = 0; for (const [y, n] of Object.entries(c)) if (n > bn) { best = y; bn = n; } return (_dataYear[src] = best);
}

/* Colour of every country for one metric: iso -> [r,g,b] | "absent". */
function paletteFor(m) {
  const scale = scaleFor(m.src), sw = swatchesFor(scale, m).map(hex2rgb), out = {}, counts = new Array(sw.length).fill(0); let absent = 0;
  const blanks = blankStates(m.src).map((st, k) => ({ label: st.label, count: 0, color: hex2rgb(k ? PALETTE.globe.blankAlt : PALETTE.globe.blank) }));
  const blank = blanks[0] || null;
  for (const iso of CODES) {
    const g = getSrc(m.src, iso), bl = !g && blanks.length ? blankOf(m.src, iso) : null;
    if (bl) { const b = blanks.find(x => x.label === bl); out[iso] = b.color; b.count++; continue; }
    if (!g) { out[iso] = "absent"; absent++; continue; }
    const b = binOf(scale, g.v); if (b < 0) { out[iso] = "absent"; absent++; continue; }
    out[iso] = sw[b]; counts[b]++;
  }
  return { colors: out, swatches: sw, scale, counts, absent, blank, blanks };
}
function binLabels(scale, src) {
  const vl = src ? vocabLabels(src) : null, w = x => (vl && vl[x]) || x;
  if (scale.kind === "old") return scale.labels.map(w);
  if (scale.kind === "cat") return scale.vocab.map(w);

  const e = scale.edges.map(x => scale.kind === "year" || scale.yearUnit ? fmt(x, { year: true }) : Math.abs(x) >= 1e4 ? fmt(x, { money: true }) : fmt(x, { tiny: 0 })), out = [];
  const lt = scale.strict ? "<" : "≤", gt = scale.strict ? "≥" : ">";
  out.push(lt + " " + e[0]);
  for (let i = 1; i < e.length; i++) out.push(e[i - 1] + (e[i - 1].startsWith("−") || e[i].startsWith("−") ? " to " : " – ") + e[i]);
  out.push(gt + " " + e[e.length - 1]);
  if (scale.nonNeg && scale.edges[0] === 0) out[0] = scale.zeroText || "0";
  if (scale.zeroLabel) out[0] = scale.zeroLabel;
  return out;
}

function legendNote(m, scale) {
  const key = m.src.startsWith("c23:") ? m.src.slice(4) : null, out = [];
  if (m.src === "atlas:per_capita" && PER_CAPITA_NOTE) out.push(PER_CAPITA_NOTE);
  const s = key ? C23.series[key] : null;
  if (s && s.legend_notes) out.push(...s.legend_notes);
  if (scale && scale.kind === "div" && scale.median) out.push(`Teal below, sand above the median of countries (${fmt(scale.ref, { tiny: 0 })}${m.unit ? " " + m.unit : ""}).`);
  return out;
}

/* ---------------------------------------------------------------- sources & gaps
   The quiet layer: everything about provenance, licences and absence, built
   once here so every concept shows the same facts behind its one control. */
function producerOf(src) {
  if (src.startsWith("old:")) return oldProducer(src.slice(4));
  if (src.startsWith("c23:")) { const c = CELL[src.slice(4)]; return c ? c.producer : "?"; }
  if (src === "atlas:per_capita") return "EDGAR (JRC) total emissions ÷ Our World in Data population";
  if (src.startsWith("atlas:target")) return "Climate Watch (WRI) net-zero tracker";
  if (src.endsWith("_share")) return "Ember";
  if (src === "atlas:emissions") return "EDGAR (JRC)";
  return "?";
}
function licenceOf(src) {
  if (src.startsWith("old:")) return oldLicence(src.slice(4));
  if (src.startsWith("c23:")) { const c = CELL[src.slice(4)]; return c ? (C23.licences[c.licence_key] || "") : ""; }
  const sm = ATL.meta.source_manifest.sources;
  if (src.startsWith("atlas:target")) return sm.climate_watch_net_zero.rights_note;
  if (src.endsWith("_share")) {
    if (C23.licences && C23.licences.c51_ember_2026_11) return C23.licences.c51_ember_2026_11;
    return "Ember · " + sm.ember_generation.rights_note;
  }
  return "EDGAR · " + sm.edgar_2025_ghg.rights_note;
}
const SNAPSHOT_LABEL = "Nov 2026 (Ember 17 Nov 2026, IEA CCUS Nov 2026, GEM/EEA Oct 2026, EDGAR/OWID/GCB/Climate Watch/PRIMAP/FFST 2024–2025; core baseline Jul 2026)";
function sourcesAndGaps(iso, srcs) {
  const used = {}, gaps = [], old = [];
  for (const s of srcs) {
    let effSrc = s.src, g = getSrc(s.src, iso);
    if (!g && s.src === MET.subsidy.src) {
      const sb = subsidyFor(iso);
      if (sb) { effSrc = sb.src; g = sb; }
    }
    const p = producerOf(effSrc);
    if (!g) { gaps.push(s.label); continue; }
    (used[p] = used[p] || { producer: p, licence: licenceOf(effSrc), items: [] }).items.push(s.label);
    if (g.y && Number(g.y) < 2024 && !s.year) old.push(`${s.label}: ${g.y}`);
  }
  const c8 = C08.countries[iso] || null;
  return {
    used: Object.values(used), gaps, old,
    target: c8 && c8.src_link ? { title: c8.src_link.title, url: c8.src_link.url, legal: c8.legal, stat: (c8.stat || "").replace(/<br>/g, "; ") } : null,
    notShipped: C23.not_shipped, interim: C08.interim_reason, disagreement: C08.disagreement_reason,
    boundaries: ATL.meta.boundary_source.name + " " + ATL.meta.boundary_source.version + " · " + ATL.meta.boundary_source.license,
    snapshot: SNAPSHOT_LABEL,
  };
}
function sourcesHTML(iso, srcs, opts) {
  opts = opts || {};
  const sg = sourcesAndGaps(iso, srcs); let h = "";
  h += `<section class="sg-sec"><h4>Sources used in this profile</h4><ul class="sg-used">`;
  for (const u of sg.used) h += `<li><b>${esc(u.producer)}</b> — ${esc(u.items.join(", "))}<br><small>${esc(u.licence)}</small></li>`;
  h += `</ul></section>`;
  if (sg.target) h += `<section class="sg-sec"><h4>Net-zero record</h4><p>${esc(sg.target.stat)}. Primary document: <a href="${esc(sg.target.url)}" rel="noreferrer" target="_blank">${esc(sg.target.title)}</a></p></section>`;
  h += `<section class="sg-sec"><h4>Missing records for ${esc(NAMES[iso] || iso)}</h4><p>${sg.gaps.length ? esc(sg.gaps.join(" · ")) : "Every measure in this profile has a record."}</p>`;
  if (sg.old.length) h += `<p>Older than 2024: ${esc(sg.old.join(" · "))}</p>`;
  h += `<p>Missing values are hatched on the globe and marked “no record”, never shown as zero.</p></section>`;
  if (typeof allLicencesHTML === "function") h += allLicencesHTML();
  h += `<section class="sg-sec"><h4>Scales and colours</h4><p>Each colour shows one measure, grouped into bands from the data (or split at a reference value such as zero or the country median). Ranks such as “6th of 220” order countries with a record from highest to lowest. Climate TRACE sector totals are converted from tonnes to Mt CO₂e; fossil-fuel subsidies are converted from USD to bn USD.</p></section>`;
  const sat = typeof satelliteCredit === "function" ? satelliteCredit() : "";
  h += `<section class="sg-sec"><h4>Map and snapshot</h4><p>Boundaries: ${esc(sg.boundaries)}.${sat ? " Satellite background: " + esc(sat) + "." : ""} Data snapshot: ${esc(sg.snapshot)}.</p><p>Svalbard is drawn inside Norway’s map boundary and takes Norway’s colour on every layer, including EU Effort Sharing layers.</p></section>`;
  h += `<section class="sg-sec"><details class="sg-all"><summary>Not included in this snapshot (${sg.notShipped.length} source layers)</summary><ul class="sg-ns">`;
  for (const n of sg.notShipped) h += `<li><b>${esc(n.producer)}</b> · ${esc(cleanNotShippedName(n.layer_id))} — ${esc(cleanNotShippedReason(n.reason))}</li>`;
  h += `</ul><p><small>Interim pledges: not included because no licence-cleared source is available in this snapshot.</small></p></details></section>`;
  return h;
}
