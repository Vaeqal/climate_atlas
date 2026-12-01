/* ---------------------------------------------------------------- inherited-layer adapters
   (hooked into core/00_data.js for sources that start with "old:") */

const CUT = {"c23_ffst__country_subsidy_total": "subsidy", "c23_climate_watch__net_zero_target_year": "nz_year", "c08_target_state": "nz_status"};
function oldSrc(id, iso) {
  const spec = OLD.LAYERS[id]; if (!spec) return null;
  const v = spec.value(iso); return v === null || v === undefined ? null : { v, y: null };
}
const _oldScales = {};
function oldScale(id) {
  if (_oldScales[id]) return _oldScales[id];
  const spec = OLD.LAYERS[id];
  let swatches, labels, bin;
  if (spec.kind === "cat") {
    swatches = spec.vocab.map(v => spec.colors[v]); labels = spec.vocab.slice(); bin = v => spec.vocab.indexOf(v);
  } else {
    const extra = spec.legendExtra || [], c = spec.colors, t = spec.ticks || [];
    labels = t.length === c.length ? t.slice() : t.length === c.length + 1 ? c.map((_, i) => t[i] + "–" + t[i + 1]) : c.map((_, i) => String(i + 1));
    swatches = c.concat(extra.map(e => e[0])); labels = labels.concat(extra.map(e => e[1]));
    bin = v => { const b = spec.bucket(v); return typeof b === "string" ? c.length + extra.findIndex(e => e[0] === b) : b; };
  }
  if (spec.colorSub) swatches = swatches.map(x => spec.colorSub[x] || x);
  return (_oldScales[id] = { kind: "old", swatches, labels, bin });
}
function oldProducer(id) { const l = OLD.LAYERS[id].licence; return l.length ? l.map(k => OLD.LICENCE[k].split(" · ")[0]).join(" + ") : "No source included"; }
function oldLicence(id) {
  const spec = OLD.LAYERS[id], l = spec.licence.map(k => OLD.LICENCE[k]).join("; ");
  return (l ? l + ". " : "") + spec.note + (spec.caveat ? " (" + spec.caveat + ")" : "");
}

/* ---------------------------------------------------------------- licence line
   One short line: the producer and the licence of the layer on the globe. */
const ATLAS_LICENCE = { "atlas:per_capita": ["edgar", "owid"], "atlas:emissions": ["edgar"], "atlas:target_year": ["climate_watch"] };
function licenceShort(m) {
  const src = m.src;
  if (src.startsWith("c23:")) {
    // producer and the licence clause; cut at the first ";" only when the kept part still states a licence
    const c = CELL[src.slice(4)], full = c ? (C23.licences[c.licence_key] || "") : "", parts = full.split(" · ");
    const head = parts[1] ? parts[1].split(";")[0] : "", lic = /CC BY|licen|public domain|terms|©/i.test(head) && head.split("(").length === head.split(")").length ? head : (parts[1] || "");
    return parts[0] + (lic ? " · " + lic : "");
  }
  if (src.startsWith("old:")) { const l = OLD.LAYERS[src.slice(4)].licence; return l.length ? l.map(k => OLD.LICENCE[k]).join(" + ") : "No source included"; }
  if (src === "atlas:per_capita") return OLD.LICENCE.edgar.replace("2025 GHG", "2025 GHG total") + " ÷ " + OLD.LICENCE.owid;
  const keys = ATLAS_LICENCE[src] || (src.startsWith("atlas:target") ? ["climate_watch"] : src.endsWith("_share") ? ["ember"] : []);
  return keys.map(k => OLD.LICENCE[k]).join(" + ") || producerOf(src);
}

function licenceLineHTML(m) {
  const full = producerOf(m.src) + " — " + licenceOf(m.src), open = !!APP.licOpen;
  return `<span class="att lic${open ? " open" : ""}" id="licLine" data-role="meta" role="button" tabindex="0" aria-expanded="${open}" title="${esc(open ? "Tap to close" : full)}"><b>${esc(m.short || m.label)}</b> · ${esc(licenceShort(m))}${open ? `<small class="lic-full">${esc(full)} <a class="lic-all" href="#sources" data-open-sources="1">Sources &amp; licences →</a> · <a class="lic-all" href="DATA_LICENSES.md" target="_blank" rel="noopener">DATA_LICENSES.md</a></small>` : ""}</span>`;
}
function wireLicenceLine() {
  const el = $("#licLine"); if (!el) return;
  const flip = () => { APP.licOpen = !APP.licOpen; const m = APP.metric; el.outerHTML = licenceLineHTML(m); wireLicenceLine(); };
  el.onclick = e => {
    if (e.target && e.target.closest && e.target.closest("[data-open-sources]")) { e.preventDefault(); e.stopPropagation(); APP.openSources(true); return; }
    if (e.target && e.target.closest && e.target.closest("a[href='DATA_LICENSES.md']")) { e.stopPropagation(); return; }
    flip();
  };
  el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } };
}

/* ---------------------------------------------------------------- the catalogue */
const CAT = { entries: [], byId: {}, alias: {}, real: null, synthetic: 0 };
const SERIES_Q = {}; for (const q of C23.registry) for (const c of q.cells) SERIES_Q[c.series] = q;
/* Legacy main-atlas layers that read the very same record as a Dossier source. */
const OLD_SAME = { electricity: "atlas:clean_share", emissions_per_capita: "atlas:per_capita", emissions: "atlas:emissions" };
function c23Metric(q, series, entryId) {
  const cell = OLD.c23Cell(q, series), s = C23.series[series], note = cell.facets.filter(Boolean).join(" · ");
  return M(q.id + (series === q.canonical ? "" : "~" + series), "c23:" + series, q.label, cell.unit, {
    short: q.label, group: q.group + " · " + q.subgroup, entryId, quantity: q, facetNote: note,
    cat: s.kind === "cat", count: /population/.test(series) && !/per_/.test(series), money: /__gdp$/.test(series),
    year: cell.unit === "year",
    signed: !!s.signed,
    labels: vocabLabels("c23:" + series) || undefined,
    calm: !!s.calm,
    alt: !!s.alt });
}
function oldMetric(id) {
  const spec = OLD.LAYERS[id];
  return M(id, "old:" + id, spec.label, spec.unit || "", { short: spec.label, group: spec.group, entryId: id, cat: spec.kind === "cat", year: !!spec.plainNumber,
    labels: Object.assign({}, spec.sentinel || {}, vocabLabels("old:" + id) || {}) });
}
function buildCatalogue() {
  const globeMetrics = METRICS.filter(m => !m.noGlobe), bySrc = {};
  globeMetrics.forEach(m => bySrc[m.src] = m);
  const entries = [], alias = {}, groupOfMetric = {};
  for (const id of OLD.ORDER) {
    if (CUT[id]) continue;
    const q = OLD.c23Quantity(id), key = q ? "c23:" + q.canonical : OLD_SAME[id];
    if (key && bySrc[key]) { alias[id] = bySrc[key].id; groupOfMetric[bySrc[key].id] = q ? q.group + " · " + q.subgroup : OLD.LAYERS[id].group; continue; }
    entries.push(q ? { id, kind: "c23", label: q.label, group: q.group + " · " + q.subgroup, quantity: q, metric: () => c23Metric(q, q.canonical, id) }
      : { id, kind: "old", label: OLD.LAYERS[id].label, group: OLD.LAYERS[id].group, metric: () => oldMetric(id) });
  }
  for (const m of globeMetrics) {
    const s = m.src.startsWith("c23:") ? m.src.slice(4) : null, q = s ? SERIES_Q[s] : null;
    const group = groupOfMetric[m.id] || (q ? q.group + " · " + q.subgroup : m.group);
    Object.assign(m, { entryId: m.id, quantity: q || null });
    entries.push({ id: m.id, kind: "metric", label: m.label, group, quantity: q || null, metric: () => m, pill: CHIPS.some(([, ids]) => ids.includes(m.id)) });
  }
  // order: the top-level groups as the Dossier's pills read (emissions first), then each

  const rank = id => { const i = OLD.ORDER.indexOf(id); if (i >= 0) return i; const a = Object.keys(alias).find(k => alias[k] === id); return a ? OLD.ORDER.indexOf(a) : 1000 + METRICS.indexOf(MET[id]); };
  const sub = []; entries.slice().sort((a, b) => rank(a.id) - rank(b.id)).forEach(e => { if (!sub.includes(e.group)) sub.push(e.group); });
  sub.sort((a, b) => topRank(a) - topRank(b) || (a.includes(" · ") - b.includes(" · ")));
  entries.sort((a, b) => sub.indexOf(a.group) - sub.indexOf(b.group) || rank(a.id) - rank(b.id));
  CAT.alias = alias;
  CAT.entries = foldFamilies(entries); CAT.byId = {}; CAT.entries.forEach(e => CAT.byId[e.id] = e);
  CAT._hasAny = {};
}

const FAM = { list: [], byQ: {}, byId: {} };
function buildFamilies() {
  const spec = J("data-subtypes");
  for (const f of spec.families) {
    const re = new RegExp(f.match), qs = C23.registry.filter(q => re.test(q.quantity));
    qs.sort((a, b) => OLD.ORDER.indexOf(a.id) - OLD.ORDER.indexOf(b.id));
    const groups = new Set(qs.map(q => q.group + " · " + q.subgroup));
    if (qs.length < 2 || groups.size !== 1) throw new Error(`subtype family ${f.id}: ${qs.length} quantities in ${groups.size} subgroups`);
    // subtype names: the members' labels minus the words all of them share at either end
    const words = qs.map(q => q.label.split(" "));
    const shared = (i, end) => words.every(w => w.length > i + 1 && (end ? w[w.length - 1 - i] === words[0][words[0].length - 1 - i] : w[i] === words[0][i]));
    let pre = 0; while (shared(pre, false)) pre++;
    let suf = 0; while (words.every(w => w.length > pre + suf + 1) && shared(suf, true)) suf++;
    const fam = { id: "fam_" + f.id, label: f.label, dimension: f.dimension, group: [...groups][0], members: [] };
    qs.forEach((q, i) => {

      const name = (f.names && f.names[q.quantity]) || words[i].slice(pre, words[i].length - suf).join(" ");
      const mem = { q, name: name.charAt(0).toUpperCase() + name.slice(1) };
      fam.members.push(mem);
      if (FAM.byQ[q.id]) throw new Error(`quantity ${q.id} is in two subtype families`);
      FAM.byQ[q.id] = { fam, mem };
    });
    FAM.list.push(fam); FAM.byId[fam.id] = fam;
  }
}
/* the metric a member draws: the Dossier layer it aliases, else the quantity at its canonical series */
function memberMetric(fam, mem) {
  const a = CAT.alias[mem.q.id];
  if (a && MET[a]) { MET[a].entryId = fam.id; return MET[a]; }
  return c23Metric(mem.q, mem.q.canonical, fam.id);
}
/* replace the members' menu rows by one row per family, where its first member stood */
function foldFamilies(entries) {
  if (!FAM.list.length) buildFamilies();
  const rowOf = {};   // menu-entry id -> family
  for (const fam of FAM.list) for (const mem of fam.members) rowOf[CAT.alias[mem.q.id] || mem.q.id] = fam;
  const out = [], placed = new Set();
  for (const e of entries) {
    const fam = rowOf[e.id];
    if (!fam) { out.push(e); continue; }
    if (e.kind === "metric") { const m = MET[e.id]; if (m) m.entryId = fam.id; }
    if (placed.has(fam.id)) continue;
    placed.add(fam.id);
    out.push({ id: fam.id, kind: "family", label: fam.label, group: fam.group, family: fam, quantity: null,
      pill: fam.members.some(mem => CHIPS.some(([, ids]) => ids.includes(CAT.alias[mem.q.id]))),
      metric: () => memberMetric(fam, fam.members[0]) });
  }
  return out;
}
function familyOfMetric(m) {
  const q = m && m.quantity; return q && FAM.byQ[q.id] ? FAM.byQ[q.id] : null;
}

function recordReason(src) {
  if (APP.current) return hasSrc(src, APP.current) ? "" : (blankOf(src, APP.current) || "no record") + " for " + (NAMES[APP.current] || APP.current);
  return CODES.some(c => hasSrc(src, c)) ? "" : "no record for any country";
}
function cellText(c) { return (c.facets.filter(Boolean).join(" · ") || "as published") + " — " + c.producer; }
/* the series chooseSubtype() would draw for a member, from the current state */
function subtypeTarget(fam, mem) {
  const cur = APP.metric && APP.metric.src.startsWith("c23:") ? CELL[APP.metric.src.slice(4)] : null;
  const same = cur && mem.q.cells.find(c => c.producer === cur.producer && JSON.stringify(c.facets) === JSON.stringify(cur.facets));
  return same && same.series !== mem.q.canonical ? "c23:" + same.series : memberMetric(fam, mem).src;
}
function optionGroups() {
  if (CAT.synthetic || !APP.metric) return [];
  const groups = [], hit = familyOfMetric(APP.metric);
  if (hit) {
    const { fam, mem } = hit;
    groups.push({ key: "subtype", label: fam.dimension, title: fam.label, buttons: fam.members.map(x => {
      const on = x === mem, why = on ? "" : recordReason(subtypeTarget(fam, x));
      return { attr: `data-subtype="${esc(x.q.id)}"`, text: x.name, on, why, title: x.q.label };
    }) });
  }
  const q = currentQuantity();
  if (q && q.cells.length > 1) {
    const series = APP.metric.src.slice(4); OLD.C23_STATE[q.id] = series;
    const active = OLD.c23Active(q);
    const button = (facet, v, on, text) => {
      if (on) return { attr: `data-facet="${esc(facet)}" data-value="${esc(v)}"`, text, on: true, why: "", title: cellText(active) };
      const c = OLD.c23Choose(q, facet, v);
      const wanted = active.facets.slice(); if (facet !== "producer") wanted[OLD.C23_FACET_INDEX[facet]] = v;
      const exact = c && c.facets.join("|") === wanted.join("|") && c.producer === (facet === "producer" ? v : active.producer);
      const why = !c ? "not published" : recordReason("c23:" + c.series) || (exact ? "" : "not published for the current combination; switches to " + cellText(c));
      return { attr: `data-facet="${esc(facet)}" data-value="${esc(v)}"`, text, on: false, why, title: c ? cellText(c) : "" };
    };
    for (const f of OLD.C23_FACETS) {
      const vals = OLD.c23FacetValues(q, f); if (vals.length < 2) continue;
      groups.push({ key: f, label: C23.facet_labels[f], buttons: vals.map(v => button(f, v, v === active.facets[OLD.C23_FACET_INDEX[f]], v || "as published")) });
    }
    const prods = OLD.c23Producers(q);
    // the drawn series' own producer is shown (pressed) even when it is not one of the offered

    if (prods.length > 1) groups.push({ key: "producer", label: C23.facet_labels.producer, buttons: (prods.includes(active.producer) ? prods : [active.producer, ...prods])
      .map(v => Object.assign(button("producer", v, v === active.producer, v), prods.includes(v) ? {} : { current: true, title: cellText(active) + " (currently shown)" })) });
  }
  return groups;
}

function layerOptionsHTML() {
  const groups = optionGroups(); if (!groups.length) return "";
  const row = g => `<div class="lo-row" role="radiogroup" aria-label="${esc(g.label)}" data-group="${esc(g.key)}"${g.title ? ` title="${esc(g.title)}"` : ""}><span class="lo-lab">${esc(g.label)}</span><span class="lo-box"><span class="lo-seg">` +
    g.buttons.map(b => `<button type="button" ${b.attr} aria-pressed="${b.on}"${b.current ? ' data-current="1"' : ""}${b.why ? ' class="nr"' : ""} title="${esc(b.why ? b.text + " — " + b.why : b.title)}">${esc(b.text)}</button>`).join("") +
    `</span></span></div>`;
  const sub = groups.filter(g => g.key === "subtype"), rest = groups.filter(g => g.key !== "subtype"), fold = rest.length >= 2;
  let h = sub.map(row).join("");
  if (fold) {
    const chosen = rest.map(g => (g.buttons.find(b => b.on) || {}).text).filter(Boolean).join(" · ");
    h += `<div class="lo-row lo-fold" data-group="fold"><span class="lo-lab">Options</span><button type="button" id="optsToggle" class="lo-tog" aria-expanded="${!!APP.optsOpen}" title="${esc(rest.map(g => g.label).join(", "))}"><span class="lo-sum">${esc(chosen)}</span> <span class="lo-n">${rest.length} choices ${APP.optsOpen ? "▴" : "▾"}</span></button></div>`;
    if (APP.optsOpen) h += rest.map(row).join("");
  } else h += rest.map(row).join("");
  return `<div id="layerOpts" class="lopts" data-role="result" aria-label="Options of this layer">` + h + `</div>`;
}
function wireLayerOptions(root) {
  const tog = root.querySelector("#optsToggle");
  if (tog) tog.onclick = () => { APP.optsOpen = !APP.optsOpen; if (APP.current) renderDossier(APP.current); else renderWorld(); const t = $("#optsToggle"); if (t) t.focus({ preventScroll: true }); };
  root.querySelectorAll("#layerOpts [data-subtype]").forEach(b => b.onclick = () => chooseSubtype(b.dataset.subtype));
  root.querySelectorAll("#layerOpts [data-facet]").forEach(b => b.onclick = () => chooseFacet(b.dataset.facet, b.dataset.value));
  root.querySelectorAll("#layerOpts .lo-seg").forEach(seg => {
    // a row longer than the column scrolls sideways (wheel too); the chosen option is kept in view
    seg.addEventListener("wheel", e => { if (seg.scrollWidth > seg.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { seg.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    // scroll only when the chosen option would sit under the fade, and then just far enough
    const on = seg.querySelector('[aria-pressed="true"]'), FADE = 44;
    if (on) { const right = on.offsetLeft - seg.offsetLeft + on.offsetWidth; if (right > seg.clientWidth - FADE) seg.scrollLeft = Math.min(seg.scrollWidth, right - seg.clientWidth + FADE); }
    const box = seg.parentNode, fade = () => { box.classList.toggle("lo-more", seg.scrollLeft + seg.clientWidth < seg.scrollWidth - 1); box.classList.toggle("lo-less", seg.scrollLeft > 1); };
    fade(); seg.addEventListener("scroll", fade);
  });
}
/* switch to another member; a facet chosen on the current member (per capita,
   another producer, …) is kept when the new member publishes the same cell */
function chooseSubtype(qid) {
  const hit = FAM.byQ[qid]; if (!hit) return false;
  const { fam, mem } = hit, cur = APP.metric && APP.metric.src.startsWith("c23:") ? CELL[APP.metric.src.slice(4)] : null;
  const same = cur && mem.q.cells.find(c => c.producer === cur.producer && JSON.stringify(c.facets) === JSON.stringify(cur.facets));
  if (!same || same.series === mem.q.canonical) { APP.setMetric(memberMetric(fam, mem)); return true; }
  showSeries(mem.q, same.series); return true;
}
const TOP_ORDER = ["Emissions", "Energy", "Recent years", "Commitments", "Commitment", "Impact", "Nature and land", "Money", "Context"];
function topRank(group) { const t = group.split(" · ")[0], i = TOP_ORDER.indexOf(t); return i < 0 ? TOP_ORDER.length : i; }
/* the metric-like object to draw for a catalogue id (an old id is resolved through its alias) */
function layerMetric(id) {
  if (typeof id === "string" && id.includes("~")) return facetMetric(id);
  if (CUT[id]) id = CUT[id];
  if (FAM.byQ[id]) { const { fam, mem } = FAM.byQ[id]; return memberMetric(fam, mem); }
  if (CAT.alias[id]) id = CAT.alias[id];
  const e = CAT.byId[id]; return e ? e.metric() : (MET[id] && !MET[id].noGlobe ? MET[id] : null);
}
function entryHasAny(e) {
  if (CAT._hasAny[e.id] === undefined) {
    const srcs = e.family ? e.family.members.map(x => memberMetric(e.family, x).src) : [e.metric().src];
    CAT._hasAny[e.id] = CODES.some(c => srcs.some(s => hasSrc(s, c)));
  }
  return CAT._hasAny[e.id];
}
/* greyed: no record for the open country (or, with no country open, for any
   country), at the layer's current facet */
function entryGrey(e) {
  if (e.synthetic) return !!e.grey;
  const on = APP.metric && (APP.metric.entryId || APP.metric.id) === e.id;
  if (e.family && !on) return APP.current ? !e.family.members.some(x => hasSrc(memberMetric(e.family, x).src, APP.current)) : !entryHasAny(e);
  const cur = on ? APP.metric : e.metric();
  return APP.current ? !hasSrc(cur.src, APP.current) : !entryHasAny(e);
}
function searchHay(e) {
  let h = e.label + " " + e.group;
  if (e.family) { for (const x of e.family.members) { h += " " + x.q.label; for (const c of x.q.cells) h += " " + c.producer + " " + c.unit + " " + c.facets.join(" "); } return h.toLowerCase(); }
  const m = e.metric();
  if (e.quantity) for (const c of e.quantity.cells) h += " " + c.producer + " " + c.unit + " " + c.facets.join(" ");
  else h += " " + producerOf(m.src) + " " + (m.unit || "");
  return h.toLowerCase();
}

function currentQuantity() { return APP.metric && APP.metric.quantity || null; }
function facetRowsHTML() {
  const q = currentQuantity(); if (!q || q.cells.length < 2) return "";
  const series = APP.metric.src.slice(4); OLD.C23_STATE[q.id] = series;
  const active = OLD.c23Active(q); let h = "";
  const row = (label, values, isOn, text, facet) => `<div class="lp-frow" role="radiogroup" aria-label="${esc(label)}"><span class="lp-flab">${esc(label)}</span>` +
    values.map(v => `<button type="button" data-facet="${esc(facet)}" data-value="${esc(v)}" aria-pressed="${isOn(v)}">${esc(text(v))}</button>`).join("") + `</div>`;
  for (const f of OLD.C23_FACETS) {
    const vals = OLD.c23FacetValues(q, f); if (vals.length < 2) continue;
    h += row(C23.facet_labels[f], vals, v => v === active.facets[OLD.C23_FACET_INDEX[f]], v => v || "as published", f);
  }
  const prods = OLD.c23Producers(q);
  if (prods.length > 1) h += row(C23.facet_labels.producer, prods, v => v === active.producer, v => v, "producer");
  let note = "";
  if (prods.length > 1) note += prods.length + " sources publish this measure; switching shows that source's figures. ";
  if (active.independence && active.independence !== "rival estimate") note += "Drawn: " + active.producer + ", " + active.independence + ".";
  const same = APP.metric.label === q.label;
  return `<div class="lp-this"><span class="lp-tl">On the globe: <b>${esc(APP.metric.label)}</b>${same ? "" : ` — one series of <i>${esc(q.label)}</i>`}</span>${h}${note ? `<p class="lp-note">${esc(note)}</p>` : ""}</div>`;
}
function chooseFacet(facet, value) {
  const q = currentQuantity(); if (!q) return;
  OLD.C23_STATE[q.id] = APP.metric.src.slice(4);
  const cell = OLD.c23Choose(q, facet, value); if (!cell) return;
  showSeries(q, cell.series);
}
function showSeries(q, series) { APP.setMetric(seriesMetric(q, series)); }
/* the metric that draws one series of a quantity: the Dossier layer with that series, else the quantity at it */
function seriesMetric(q, series) {
  const same = METRICS.find(m => !m.noGlobe && m.src === "c23:" + series);
  if (same) return same;
  const entryId = FAM.byQ[q.id] ? FAM.byQ[q.id].fam.id : CAT.alias[q.id] || (CAT.byId[q.id] ? q.id : CUT[q.id] || ((APP.metric && APP.metric.entryId) || q.id));
  return c23Metric(q, series, entryId);
}

function urlLayerId(m) {
  if (m.quantity && m.src.startsWith("c23:")) { const r = layerMetric(m.id); if (!r || r.src !== m.src) return m.quantity.id + "~" + m.src.slice(4); }
  return m.id;
}

function facetMetric(id) {
  const k = id.indexOf("~"); if (k < 0) return null;
  const q = C23.registry.find(r => r.id === id.slice(0, k)), series = id.slice(k + 1);
  return q && q.cells.some(c => c.series === series) ? seriesMetric(q, series) : null;
}

/* ---------------------------------------------------------------- the panel */
function renderLayersPanel() {
  const el = $("#layersPanel"); if (el.hidden) return;
  const cur = APP.metric ? (APP.metric.entryId || APP.metric.id) : null, qtxt = ($("#lpSearch").value || "").trim().toLowerCase();
  const byGroup = []; let shown = 0, grey = 0;
  for (const e of CAT.entries) {
    if (qtxt && !(e.hay || (e.hay = searchHay(e))).includes(qtxt)) continue;
    let g = byGroup.find(x => x.name === e.group); if (!g) byGroup.push(g = { name: e.group, rows: [] });
    const gr = entryGrey(e); grey += gr; shown++;

    const why = gr ? ((APP.current && !e.family && !e.synthetic && blankOf(e.metric().src, APP.current)) || "no record") : "";
    g.rows.push(`<button type="button" class="lyr${gr ? " nr" : ""}" data-layer="${esc(e.id)}"${e.id === cur ? ' aria-current="true"' : ""} title="${esc(e.label + (gr ? " — " + why + (APP.current ? " for " + (NAMES[APP.current] || APP.current) : " for any country") : ""))}"><span class="nm">${esc(e.label)}</span></button>`);
  }
  const who = APP.current ? (NAMES[APP.current] || APP.current) : null;
  $("#lpCount").textContent = (qtxt ? `${shown} of ${CAT.entries.length} layers match` : `${CAT.entries.length} layers`) +
    (grey ? ` · ${grey} greyed: no record ${who ? "for " + who : "for any country"}` : "") + (CAT.synthetic ? " · synthetic catalogue for a layout test" : "") +
    (typeof FP !== "undefined" && !CAT.synthetic ? ` · ${FP.programmes.length} initiative footprint${FP.programmes.length === 1 ? "" : "s"}` : "");
  $("#lpFacets").innerHTML = CAT.synthetic ? "" : facetRowsHTML();
  $("#lpGrid").innerHTML = byGroup.map(g => {
    const [top, ...rest] = g.name.split(" · ");
    return `<section class="lg-blk"><h4><span class="t">${esc(top)}</span>${rest.length ? `<span class="s">${esc(rest.join(" · "))}</span>` : ""}</h4>${g.rows.join("")}</section>`;
  }).join("") + actorMenuHTML(qtxt) || `<p class="lp-empty">No layer matches “${esc(qtxt)}”.</p>`;
  // density: full names while everything fits on one screen; past that (100+ layers), one line
  // per layer with the full name on hover, so the whole catalogue still shows without scrolling
  // (measured against the room the panel can give the list, not the list's own box, which follows its content)
  const grid = $("#lpGrid"); grid.classList.remove("dense");
  const room = el.getBoundingClientRect().bottom - 16 - 13 - grid.getBoundingClientRect().top;
  if (grid.scrollHeight > room + 2) grid.classList.add("dense");
  $("#lpGrid").querySelectorAll("[data-layer]").forEach(b => b.onclick = () => { selectEntry(b.dataset.layer); APP.openLayers(false); });
  const asw = $("#lpGrid [data-actors]"); if (asw) asw.onclick = () => APP.setActorsOn(asw.getAttribute("aria-checked") !== "true");
  $("#lpFacets").querySelectorAll("[data-facet]").forEach(b => b.onclick = () => chooseFacet(b.dataset.facet, b.dataset.value));
}

function actorMenuHTML(qtxt) {
  if (CAT.synthetic || !APP.points || (qtxt && !"mapped projects initiatives actors on the map registry projects".includes(qtxt))) return "";
  const on = !!APP.points.on;
  return `<section class="lg-blk lg-ov"><h4><span class="t">On the map</span><span class="s">drawn over any layer</span></h4>` +
    `<button type="button" class="lyr ov" role="switch" data-actors="1" aria-checked="${on}" title="Show mapped registry projects and initiatives as points on the globe"><span class="nm">Projects</span> <span class="ovn">${on ? "shown" : "hidden"}</span></button></section>`;
}
function selectEntry(id) {
  if (CUT[id]) id = CUT[id];
  if (FAM.byQ[id]) return chooseSubtype(id);
  const e = CAT.byId[CAT.alias[id] || id] || (MET[id] && MET[id].entryId && CAT.byId[MET[id].entryId] && !MET[id].noGlobe ? { metric: () => MET[id] } : null);
  if (!e) return false;
  if (e.synthetic) { APP.setMetric(e.draws); return true; }
  APP.setMetric(e.metric()); return true;
}
function initLayers() {
  buildCatalogue(); CAT.real = CAT.entries;
  const panel = $("#layersPanel"), search = $("#lpSearch");
  APP.openLayers = on => {
    panel.hidden = !on; $("#moreLayers") && $("#moreLayers").setAttribute("aria-expanded", String(!!on));
    if (on) { if (APP.openSettings) APP.openSettings(false); renderLayersPanel(); try { search.focus({ preventScroll: true }); } catch (_) { /* old browsers */ } }
  };
  search.addEventListener("input", () => renderLayersPanel());
  addEventListener("resize", () => { if (!panel.hidden) renderLayersPanel(); });   // the density follows the window
  $("#lpClose").onclick = () => APP.openLayers(false);
  panel.addEventListener("click", e => { if (e.target === panel) APP.openLayers(false); });
  APP.refreshLayers = renderLayersPanel;
}
/* A synthetic catalogue for the layout test (150 entries by default): same
   panel, same code path; each synthetic entry draws one of the Dossier layers. */
function setSyntheticCatalogue(n) {
  if (!n) { CAT.entries = CAT.real; CAT.synthetic = 0; }
  else {
    const out = [], draws = METRICS.filter(m => !m.noGlobe), groups = ["Emissions", "Energy", "Commitments", "Money", "Impact", "Context", "Land", "Adaptation", "Finance", "Actors"];
    const names = CAT.real.map(e => e.label);
    for (let i = 0; i < n; i++) {
      const g = groups[i % groups.length], id = "syn_" + String(i + 1).padStart(3, "0");
      out.push({ id, kind: "synthetic", synthetic: true, label: `S${String(i + 1).padStart(3, "0")} ${names[i % names.length]}`, group: g + " · part " + (1 + (Math.floor(i / groups.length) % 3)),
        draws: draws[i % draws.length].id, grey: i % 7 === 3, metric: () => draws[i % draws.length] });
    }
    out.sort((a, b) => a.group.localeCompare(b.group) || a.id.localeCompare(b.id));
    CAT.entries = out; CAT.synthetic = n;
  }
  CAT.byId = {}; CAT.entries.forEach(e => CAT.byId[e.id] = e);
  renderLayersPanel(); return CAT.entries.length;
}
