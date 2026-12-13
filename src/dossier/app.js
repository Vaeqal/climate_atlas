const $ = s => document.querySelector(s);
const PG = PALETTE.page;
const CHIPS = [["Emissions", ["ghg", "ghg_pc", "co2_growth", "co2_share"]], ["Energy", ["clean", "intensity"]],
  ["Commitments", ["nz_year", "nz_status"]], ["Money", ["subsidy"]], ["Impact", ["warming"]]];
const APP = { metric: MET.ghg, current: null, pal: null };

const stage = $("#stage");
APP.globe = new Globe($("#globe"), $("#globeOverlay"), sharedGlobeOptions({

  // deep zoom for the actor layer: 64x separates every pair of points more than about 1 km apart
  maxZoom: 64,
  fit: () => globeRoom(),
}));

function globeRoom() {
  const w = stage.clientWidth, h = stage.clientHeight, foot = $("#stageFoot"), b = $("#brand"), s = $("#settingsBtn");
  const top = Math.max(b.offsetTop + b.offsetHeight, s.offsetTop + s.offsetHeight) + 8;
  const bottom = (foot ? foot.offsetTop : h) - 6;
  const band = Math.max(40, bottom - top), r = Math.max(20, Math.min(w * .46, band / 2));
  return { cx: w / 2, cy: top + band / 2, r, top, bottom };
}

const COMPACT = matchMedia("(max-width: 640px), (max-height: 520px)");
function placeHead() {
  const head = $("#colHead"), body = $("#colBody"), main = $("#colMain");
  if (COMPACT.matches) { if (head.parentNode !== body || body.firstChild !== head) body.prepend(head); }
  else if (head.parentNode !== $("#column")) $("#column").insertBefore(head, main);
}
(COMPACT.addEventListener ? COMPACT.addEventListener("change", placeHead) : COMPACT.addListener(placeHead));
/* the column body's content; the head is lifted out first so a rewrite never drops it */
function setBody(html) {
  const head = $("#colHead"), body = $("#colBody");
  if (head.parentNode === body) $("#column").insertBefore(head, $("#colMain"));
  body.innerHTML = html; placeHead();
}

function renderChips() {
  const inPills = CHIPS.some(([, ids]) => ids.includes(APP.metric.id));
  const focused = document.activeElement && document.activeElement.closest && document.activeElement.closest("#metrics") ? document.activeElement.id : null;
  const pills = $("#pills") ? $("#pills").scrollLeft : 0;

  // menu's layers in the menu's order (layerOrder), wrapping at both ends
  const st = stepInfo(), nm = i => st.list[(st.i + i + st.list.length) % st.list.length];
  $("#metrics").innerHTML = `<div id="pills">` + CHIPS.map(([g, ids]) => `<div class="grp"><span class="gl">${g}</span>${ids.map(id =>
    `<button type="button" data-m="${id}" aria-pressed="${APP.metric.id === id}">${esc(MET[id].short)}</button>`).join("")}</div>`).join("") + `</div>` +
    `<div class="grp nav">` +
    (st.list.length > 1 ? `<button type="button" id="layer-prev" class="step" aria-label="Previous layer: ${esc(nm(-1).label)}" title="Previous layer: ${esc(nm(-1).label)}"><span aria-hidden="true">‹</span></button>` : "") +
    `<button type="button" id="moreLayers" aria-haspopup="dialog" aria-expanded="${!!(APP.openLayers && !$("#layersPanel").hidden)}" aria-pressed="${!inPills}" title="${esc(inPills ? "All layers" : "On the globe: " + APP.metric.label)}">${inPills ? "" : `<span class="cur" aria-hidden="true"></span>`}More layers${CAT.entries.length ? ` <span class="n">${CAT.entries.length}</span>` : ""}</button>` +
    (st.list.length > 1 ? `<button type="button" id="layer-next" class="step" aria-label="Next layer: ${esc(nm(1).label)}" title="Next layer: ${esc(nm(1).label)}"><span aria-hidden="true">›</span></button>` : "") + `</div>`;
  $("#metrics").querySelectorAll("button[data-m]").forEach(b => b.onclick = () => APP.setMetric(b.dataset.m));
  $("#moreLayers").onclick = () => APP.openLayers($("#layersPanel").hidden);
  const prev = $("#layer-prev"), next = $("#layer-next");
  if (prev) { prev.onclick = () => APP.stepLayer(-1); next.onclick = () => APP.stepLayer(1); }
  // arrow keys on either stepper button step too
  for (const b of [prev, next]) if (b) b.onkeydown = e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); APP.stepLayer(e.key === "ArrowLeft" ? -1 : 1, b.id); } };
  const p = $("#pills"); p.scrollLeft = pills;
  // a pill row that scrolls sideways (narrow stage) also follows the wheel, and keeps the pressed pill in view
  p.onwheel = e => { if (p.scrollWidth > p.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { p.scrollLeft += e.deltaY; e.preventDefault(); } };
  const on = p.querySelector('[aria-pressed="true"]');
  if (on && p.scrollWidth > p.clientWidth) { const l = on.offsetLeft - p.offsetLeft, r = l + on.offsetWidth; if (l < p.scrollLeft || r > p.scrollLeft + p.clientWidth) p.scrollLeft = l - 24; }
  if (focused && $("#" + focused)) $("#" + focused).focus({ preventScroll: true });
}
/* the layers the stepper visits: every row of the More-layers menu, in menu order */
function layerOrder() { return CAT.entries; }
function stepInfo() {
  const list = layerOrder(), cur = APP.metric ? (APP.metric.entryId || APP.metric.id) : null;
  return { list, i: list.findIndex(e => e.id === cur) };
}
APP.stepLayer = function (dir, focusId) {
  const st = stepInfo(); if (st.list.length < 2) return null;
  // from a layer that is not a menu row (none today), next starts at the first row and previous at the last
  const j = st.i < 0 ? (dir > 0 ? 0 : st.list.length - 1) : (st.i + dir + st.list.length) % st.list.length;
  const e = st.list[j];
  selectEntry(e.id);
  const el = $("#stepName");
  el.textContent = `${e.label} · ${j + 1} of ${st.list.length}`;
  el.classList.add("on"); clearTimeout(APP._stepT); APP._stepT = setTimeout(() => el.classList.remove("on"), 2600);
  if (focusId && $("#" + focusId)) $("#" + focusId).focus({ preventScroll: true });
  return e.id;
};
function renderLegend() {
  const p = APP.pal, labels = binLabels(p.scale, APP.metric.src);
  let h = p.swatches.map((c, i) => `<div class="lg"><span class="sw" style="background:rgb(${c})"></span><span class="lb">${esc(labels[i])}</span><span class="ct">${p.counts[i]}</span></div>`).join("");

  for (const b of p.blanks || []) h += `<div class="lg na bl" data-blank="1"><span class="sw" style="background:rgb(${b.color})"></span><span class="lb">${esc(b.label)}</span><span class="ct">${b.count}</span></div>`;
  h += `<div class="lg na"><span class="sw hatch"></span><span class="lb">no record</span><span class="ct">${p.absent}</span></div>`;
  $("#legend").innerHTML = h;

  const note = legendNote(APP.metric, p.scale), ln = $("#legendNote");
  ln.innerHTML = note.map(esc).join(" "); ln.hidden = !note.length;

  $("#legend").classList.toggle("words", p.scale.kind === "cat" || (p.scale.kind === "old" && labels.some(l => /[a-z]{4}/i.test(l))));
  fitLegend();
}

const LEGEND_SHORT = matchMedia("(max-height: 520px)");

const LEGEND_WRAP = matchMedia("(max-width: 640px) and (min-height: 521px)");
function fitLegend() {
  const L = $("#legend"); if (!L) return;
  const LEGEND_ROWS = LEGEND_SHORT.matches ? 1 : 2;
  L.classList.remove("scroll"); L.style.height = "";
  L.classList.toggle("wrap", LEGEND_WRAP.matches);
  if (LEGEND_WRAP.matches) return;
  const items = [...L.querySelectorAll(".lg")]; if (!items.length) return;
  const rows = new Set(items.map(e => e.offsetTop)).size, rowH = Math.max(...items.map(e => e.offsetHeight));
  const gap = parseFloat(getComputedStyle(L).rowGap) || 0;
  if (rows > LEGEND_ROWS) { L.classList.add("scroll"); L.scrollLeft = 0; }
  L.style.height = (LEGEND_ROWS * rowH + (LEGEND_ROWS - 1) * gap) + "px";
}
addEventListener("resize", fitLegend);
$("#legend").onwheel = e => { const L = e.currentTarget; if (L.scrollWidth > L.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { L.scrollLeft += e.deltaY; e.preventDefault(); } };
APP.setMetric = function (id) {
  const m = typeof id === "object" ? id : (MET[id] && !MET[id].noGlobe ? MET[id] : (typeof layerMetric === "function" ? layerMetric(id) : null));
  if (!m || m.noGlobe) return;
  APP.metric = m; APP.pal = paletteFor(APP.metric);
  APP.globe.setColors(APP.pal.colors); renderChips(); renderLegend();
  if (APP.current) renderDossier(APP.current); else renderWorld();
  if (!$("#sources").hidden) APP.openSources(true);
  if (APP.refreshLayers) APP.refreshLayers();
  syncUrl();
};

APP.urlLive = false;
function syncUrl() {
  if (!APP.urlLive || !APP.metric || CAT.synthetic) return;
  try {
    const p = new URLSearchParams(location.search);
    p.delete("metric"); p.set("layer", urlLayerId(APP.metric));
    if (APP.current) p.set("country", APP.current); else p.delete("country");
    const q = p.toString();
    if (q !== location.search.replace(/^\?/, "")) history.replaceState(history.state, "", location.pathname + "?" + q + location.hash);
  } catch (_) { /* file:// or a sandboxed frame: the address bar stays as it was */ }
}

/* ------------------------------------------------------------ world view */
function renderWorld() {
  const m = APP.metric, p = APP.pal, yr = dataYear(m.src);
  const title = `<p class="eyebrow">${esc(m.group)}${yr && !m.cat ? " · " + yr : ""}${m.facetNote ? " · " + esc(m.facetNote) : ""}</p><h1>${esc(m.label)}${m.unit && !m.cat && !m.year ? ` <span style="font-weight:400;color:var(--ink3);font-size:18px">${esc(m.unit)}</span>` : ""}</h1>`;
  let h = "";
  if (m.cat) {
    const labels = binLabels(p.scale, m.src);
    h += `<div class="headline">` + labels.map((l, i) => `<div><span class="big" style="color:rgb(${p.swatches[i]})">${p.counts[i]}</span><div class="sub" style="margin:4px 0 0">${esc(l)}</div></div>`).join("") + `</div>`;
    h += p.blank ? `<p class="sub">${CODES.length - p.absent - p.blanks.reduce((a, b) => a + b.count, 0)} of ${CODES.length} countries have a value; ${statedText(p)}; ${p.absent} have no record.</p>`
      : `<p class="sub">${CODES.length - p.absent} of ${CODES.length} countries have ${m.id === "nz_status" ? "a net-zero target standing" : "a record for this layer"} on record.</p>`;
    h += listByCategory(m);
  } else {
    const vals = valuesOf(m.src);
    h += p.blank ? `<p class="sub">${vals.length} of ${CODES.length} countries have a value; ${statedText(p)}; ${p.absent} have no record.</p>`
      : `<p class="sub">${vals.length} of ${CODES.length} countries have a record.</p>`;
    if (m.signed) {
      const up = vals.filter(x => x.v > 0).sort((a, b) => b.v - a.v), dn = vals.filter(x => x.v < 0).sort((a, b) => a.v - b.v);
      h += `<div class="headline"><div><span class="big dirU">${up.length}</span><div class="sub" style="margin:4px 0 0">countries up</div></div><div><span class="big dirD">${dn.length}</span><div class="sub" style="margin:4px 0 0">countries down</div></div></div>`;
      h += `<h2>Largest rises</h2>` + topList(up.slice(0, 7), m) + `<h2>Largest falls</h2>` + topList(dn.slice(0, 7), m);
    } else if (m.year) {
      const s = vals.slice().sort((a, b) => a.v - b.v || NAMES[a.iso].localeCompare(NAMES[b.iso]));
      h += `<h2>Earliest target years</h2>` + topList(s.slice(0, 12), m, true);
    } else {
      const s = vals.slice().sort((a, b) => b.v - a.v);
      h += `<h2>Largest ${m.unit === "%" ? "shares" : "values"}<small>top 12 of ${vals.length}</small></h2>` + topList(s.slice(0, 12), m);
    }
  }
  h += `<h2>How the countries spread<small>countries per colour bin</small></h2>` + histogram();
  h += worldActorsHTML();
  renderHead(title);
  setBody(`<div data-role="result">${h}</div>`);
  $("#colBody").querySelectorAll("[data-pick]").forEach(el => el.onclick = () => APP.select(el.dataset.pick));
  renderFoot(licenceLineHTML(m));
}
function statedText(p) { return p.blanks.map(b => `${b.count} read “${esc(b.label)}”`).join("; "); }
function topList(rows, m, asc) {
  const fo = fmtOpts(m);
  const max = Math.max(...rows.map(r => Math.abs(r.v)), 1e-9), sc = APP.pal.scale, sw = APP.pal.swatches;
  return `<ol class="top">` + rows.map((r, i) => {
    const c = sw[binOf(sc, r.v)], w = m.year ? 100 : Math.max(1.5, Math.abs(r.v) / max * 100);
    return `<li data-pick="${r.iso}"><span class="n">${i + 1}</span><span class="nm">${esc(NAMES[r.iso])}</span><span class="bar" style="width:${w}%;background:rgb(${c})"></span><span class="val">${V(m.src, r.iso, fmt(r.v, fo))}</span></li>`;
  }).join("") + `</ol>`;
}
function listByCategory(m) {

  const sc = APP.pal.scale, labels = binLabels(sc, m.src), raw = sc.kind === "old" ? sc.labels : sc.vocab || labels; let h = "";
  labels.forEach((l, i) => {
    const isos = CODES.filter(c => { const g = getSrc(m.src, c); return g && g.v === raw[i]; });
    h += `<h2>${esc(l)}<small>${isos.length}</small></h2><p class="sub" style="line-height:1.7">` + isos.map(c => `<span data-pick="${c}" style="cursor:pointer">${esc(NAMES[c])}</span>`).join(" · ") + `</p>`;
  });
  return h;
}
function histogram() {
  const p = APP.pal, labels = binLabels(p.scale, APP.metric.src), max = Math.max(...p.counts, p.absent, ...(p.blanks || []).map(b => b.count), 1);
  let h = `<div class="hist">` + p.counts.map((n, i) => `<div class="col"><span class="c">${n}</span><span class="b" style="height:${n / max * 70}px;background:rgb(${p.swatches[i]})"></span></div>`).join("");
  for (const b of p.blanks || []) h += `<div class="col bl"><span class="c">${b.count}</span><span class="b" style="height:${b.count / max * 70}px;background:rgb(${b.color})"></span></div>`;
  h += `<div class="col na"><span class="c">${p.absent}</span><span class="b" style="height:${p.absent / max * 70}px"></span></div></div>`;
  h += `<div class="histlab">` + labels.map(l => `<span>${esc(l)}</span>`).join("") + (p.blanks || []).map(b => `<span title="${esc(b.label)}">${esc(b.label)}</span>`).join("") + `<span>no record</span></div>`;
  return h;
}
function renderFoot(left) {
  const n = APP.current ? gapCount(APP.current) : null;

  $("#colFoot").innerHTML = `${left}<button class="sgb" type="button" id="sgOpen" data-role="meta">Sources &amp; licences${n !== null ? " · " + n + (n === 1 ? " gap" : " gaps") : ""}</button>`;
  $("#sgOpen").onclick = () => APP.openSources(true);
  wireLicenceLine();
}

function renderHead(title) {
  const head = $("#colHead"), opts = typeof layerOptionsHTML === "function" ? layerOptionsHTML() : "", world = !!title;

  if (!title && APP.metric) title = `<p class="lo-on"><span class="eyebrow">On the globe</span> <b>${esc(APP.metric.label)}</b>${APP.metric.unit && !APP.metric.cat && !APP.metric.year ? ` <span class="u">${esc(APP.metric.unit)}</span>` : ""}</p>`;
  head.classList.toggle("lo-c", !!title && !world);   // a country profile: a compact head
  head.hidden = !title;
  head.innerHTML = title ? `<div data-role="result" class="lo-title">${title}</div>${opts}` : "";
  $("#column").classList.toggle("has-head", !!title);
  if (opts) wireLayerOptions(head);
}

/* ------------------------------------------------------------ dossier */
function stat(m, iso, cls) {
  const g = getSrc(m.src, iso);
  if (!g) return `<span class="${cls || "big"}" style="color:var(--quiet);font-size:18px" data-role="meta">no record</span>`;
  const dir = m.signed ? (g.v > 0 ? " dirU" : g.v < 0 ? " dirD" : "") : "";
  const arrow = m.signed ? (g.v > 0 ? "▲ " : g.v < 0 ? "▼ " : "") : "";
  return `<span class="${cls || "big"}${dir}">${arrow}${V(m.src, iso, fmt(g.v, fmtOpts(m)), "v")}<span class="u"> ${esc(m.unit)}</span></span>`;
}
function renderDossier(iso) {
  const nm = NAMES[iso] || iso;
  const pop = getSrc(MET.population.src, iso), gdp = getSrc(MET.gdp.src, iso);
  let h = `<button class="close" type="button" aria-label="Back to the world view" id="closeD">×</button>`;
  h += `<p class="eyebrow">Country profile · ${iso}</p><h1 class="country">${esc(nm)}</h1>`;
  const sub = [];
  if (pop) sub.push(`Population ${V(MET.population.src, iso, fmt(pop.v, MET.population))}`);
  if (gdp) sub.push(`GDP $${V(MET.gdp.src, iso, fmt(gdp.v, MET.gdp))} <span data-role="meta">(${gdp.y})</span>`);
  h += `<p class="sub">${sub.join(" · ") || "&nbsp;"}</p>`;
  h += layerLineHTML(iso);
  // hero: size, per person, direction
  const heroM = [MET.ghg, MET.ghg_pc, MET.co2_growth];
  h += `<div class="hero">` + heroM.map(m => {
    const r = m.signed ? null : rankOf(m.src, iso);
    const k = m.id === "co2_growth" ? `CO₂ change, ${(getSrc(m.src, iso) || {}).y || "latest"} on the year before` : m.label;
    return `<div><div class="k">${layerLink(m.id, k)}</div>${stat(m, iso)}${r ? R(m.src, iso, r) : ""}</div>`;
  }).join("") + `</div>`;
  const trio = [MET.co2_share, MET.co2_cum_share, MET.warming].filter(m => hasSrc(m.src, iso));
  if (trio.length) h += `<div class="trio">` + trio.map(m => `<div><div class="k">${layerLink(m.id, m.short)}</div><div class="m">${V(m.src, iso, fmt(getSrc(m.src, iso).v, fmtOpts(m)))}<span class="u"> ${esc(m.unit)}</span></div>${R(m.src, iso, rankOf(m.src, iso))}</div>`).join("") + `</div>`;
  // sectors
  const sec = sectorRows(iso), pos = sec.filter(s => s.v > 0), tot = pos.reduce((a, s) => a + s.v, 0);
  if (sec.length) {
    h += `<h2>Where the emissions come from<small data-role="meta">Climate TRACE · 2024</small></h2>`;
    if (tot > 0) h += `<div class="stack">` + pos.map(s => `<span title="${esc(s.label)}" style="width:${s.v / tot * 100}%;background:${PG.sectors[SECTORS.indexOf(SECTORS.find(x => x.id === s.id))]}"></span>`).join("") + `</div>`;
    h += `<div class="rows">` + sec.map(s => {
      const q = SERIES_Q[s.src.slice(4)];
      return `<span class="dot" style="background:${PG.sectors[SECTORS.findIndex(x => x.id === s.id)]}"></span><span>${layerLink(q && q.id, s.label)}</span><span class="v">${V(s.src, iso, fmt(s.v))}</span><span class="pc">Mt</span>`;
    }).join("") + `</div>`;
  }
  // power
  const cl = getSrc(MET.clean.src, iso);
  if (cl) {
    const nu = getSrc(MET.nuclear_el.src, iso), fo = getSrc(MET.fossil_el.src, iso);
    h += `<h2>Electricity<small data-role="meta">Ember · ${esc(cl.y)}</small></h2>`;
    h += `<div class="headline" style="margin-top:0"><span><span class="big" style="font-size:32px">${V(MET.clean.src, iso, fmt(cl.v, MET.clean))}</span>${layerLink("clean", "% clean", "u")}</span>${R(MET.clean.src, iso, rankOf(MET.clean.src, iso))}</div>`;
    const nuv = nu ? nu.v : 0;
    h += `<div class="power"><span style="width:${nuv}%;background:#b494ea"></span><span style="width:${Math.max(0, cl.v - nuv)}%;background:#79c47a"></span><span style="width:${fo ? fo.v : 0}%;background:#8c6b52"></span></div>`;
    h += `<div class="pw-legend">${nu ? `<span><i style="background:#b494ea"></i>${layerLink("c34_ember__gen_nuclear", "nuclear")} ${V(MET.nuclear_el.src, iso, fmt(nu.v))}%</span>` : ""}<span><i style="background:#79c47a"></i>renewables and other clean</span>${fo ? `<span><i style="background:#8c6b52"></i>fossil ${V(MET.fossil_el.src, iso, fmt(fo.v))}%</span>` : ""}</div>`;
    const it = getSrc(MET.intensity.src, iso), ge = getSrc(MET.generation.src, iso);
    if (it || ge) h += `<div class="trio" style="margin-top:14px">` + [[MET.intensity, it], [MET.generation, ge], [MET.capacity, getSrc(MET.capacity.src, iso)]].filter(x => x[1]).map(([m, g]) => `<div><div class="k">${layerLink(m.id, m.short)}</div><div class="m">${V(m.src, iso, fmt(g.v, m))}<span class="u"> ${esc(m.unit)}</span></div>${R(m.src, iso, rankOf(m.src, iso))}</div>`).join("") + `</div>`;
  }
  h += gemHTML(iso);
  // fuels
  const fu = fuelRows(iso);
  if (fu.length) {
    const fmax = Math.max(...fu.map(f => f.v), 1e-9);
    h += `<h2>Fossil CO₂ by fuel<small data-role="meta">Global Carbon Budget · ${esc(fu[0].y)}</small></h2><div class="fuel">` +
      fu.map(f => {
        const q = SERIES_Q[f.src.slice(4)];
        return `<span>${layerLink(q && q.id, f.label)}</span><span class="bar" style="width:${Math.max(1, f.v / fmax * 100)}%"></span><span class="v">${V(f.src, iso, fmt(f.v))} <span class="rk">Mt</span></span>`;
      }).join("") + `</div>`;
  }
  // commitment
  const t = targetInfo(iso);
  h += `<h2>Net-zero target</h2>`;
  if (t.present && t.year) {
    const x0 = 2024, x1 = Math.max(2070, t.year + 5), pct = y => (y - x0) / (x1 - x0) * 100;
    h += `<div class="nz"><div class="line"></div><div class="seg" style="left:0;width:${pct(t.year)}%"></div>`;
    for (const y of [2030, 2040, 2050, 2060, 2070]) if (y <= x1) h += `<span class="tk" style="left:${pct(y)}%">${y}</span>`;
    h += `<span class="now" style="left:0"></span><span class="pin" style="left:${pct(t.year)}%"></span>`;
    h += `<span class="lab" style="left:${pct(t.year)}%"><b>${V(MET.nz_year.src, iso, String(t.year))}</b></span></div>`;
    h += `<div class="facts"><span>${esc(t.type)}</span><span>${V(MET.nz_status.src, iso, (getSrc(MET.nz_status.src, iso) || { v: t.status }).v)}</span><span>${esc(t.scope)}</span><span>${t.year - 2024} years after 2024</span></div>`;
  } else if (t.present) {

    const c8 = C08.countries[iso] || {}, ach = !!c8.ach || /achiev/i.test(c8.yraw || "");
    h += `<div class="nz-noyear" data-nz="noyear"><p class="nzt">${ach ? "Already achieved (no target year)" : "Target recorded, no target year"}</p>`;
    h += `<div class="facts"><span>${esc(t.type)}</span><span>${V(MET.nz_status.src, iso, (getSrc(MET.nz_status.src, iso) || { v: t.status }).v)}</span><span>${esc(t.scope)}</span>${c8.yraw ? `<span>source: “${esc(c8.yraw)}”</span>` : ""}</div></div>`;
  } else h += `<p class="empty">No net-zero target recorded for ${esc(nm)}.</p>`;
  h += esrHTML(iso);
  // producers
  const pr = producerRows(iso);
  if (pr.length >= 2) {
    const lo = Math.min(...pr.map(p => p.v)), hi = Math.max(...pr.map(p => p.v)), span = hi - lo || 1, pad = span * .08;
    const X = v => 6 + (v - lo + pad) / (span + 2 * pad) * 88;
    h += `<h2>National total across five sources<small>GHG excl. land use, Mt CO₂e</small></h2><div class="prod"><div class="ax"></div>`;
    pr.slice().sort((a, b) => a.v - b.v).forEach((p, i) => { h += `<span class="d" style="left:${X(p.v)}%"></span><span class="pl ${i % 2 ? "dn" : "up"}" style="left:${X(p.v)}%">${esc(p.label)} <b>${V(p.src, iso, fmt(p.v))}</b>${p.y ? ` (${esc(p.y)})` : ""}</span>`; });
    h += `</div><p class="sub" data-role="meta" style="margin-top:6px">Data year shown per source. Our World in Data excludes F-gases; PRIMAP-hist CR and TP are two priority variants of one series.</p>`;
  }

  if (typeof cctHTML === "function") h += cctHTML(iso);
  // money
  const sb = subsidyFor(iso);
  if (sb) {
    const sr = rankOf(sb.src, iso);
    h += `<h2>Explicit fossil-fuel subsidies<small data-role="meta">${esc(sb.label)} · ${esc(sb.y)}</small></h2><div class="headline" style="margin-top:0"><span class="big" style="font-size:28px">${V(sb.src, iso, fmt(sb.v, MET.subsidy))}<span class="u"> bn USD</span></span>${sr ? R(sb.src, iso, sr, null, sb.arm) : ""}</div>`;
  }
  h += recentYearsHTML(iso);
  h += newerMeasuresHTML(iso);
  h += countryActorsHTML(iso);
  // re-rendering the same profile (a metric switch, "show all") keeps the reader's place
  const body = $("#colBody"), was = body.querySelector("[data-profile]"), keep = was && was.getAttribute("data-profile") === iso ? body.scrollTop : 0;
  setBody(`<div data-role="result" data-profile="${iso}">${h}</div>`);
  $("#closeD").onclick = () => APP.select(null);
  wireLayerLinks(body);
  wireActorRows(body);
  if (typeof wireCct === "function") wireCct(body, iso);
  const more = $("#alistMore"); if (more) more.onclick = () => { APP.actorsAll = APP.actorsAll === iso ? null : iso; renderDossier(iso); };
  body.scrollTop = keep;
  renderHead(null);
  renderFoot(licenceLineHTML(APP.metric));
}

function layerLink(id, text, cls, title) {
  if (!id || !layerMetric(id)) return cls ? `<span class="${cls}">${esc(text)}</span>` : esc(text);
  const c = (cls ? cls + " " : "") + "lyr-lnk";
  const t = title || "Show this layer on the globe";
  return `<span class="${c}" data-open-layer="${esc(id)}" role="button" tabindex="0" title="${esc(t)}">${esc(text)}</span>`;
}
function wireLayerLinks(root) {
  const open = el => { const id = el.dataset.openLayer; if (id) selectEntry(id); };
  root.querySelectorAll("[data-open-layer]").forEach(el => {
    el.onclick = () => open(el);
    el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(el); } };
  });
}

function layerLineHTML(iso) {
  const m = APP.metric; if (!m) return "";
  const g = getSrc(m.src, iso), bits = [];
  const val = g ? V(m.src, iso, fmt(g.v, fmtOpts(m)), "v") + (m.unit && !m.cat && !m.year ? `<span class="u"> ${esc(m.unit)}</span>` : "")
    : `<span class="q" data-role="meta">${esc(blankOf(m.src, iso) || "no record")}</span>`;
  if (g && g.y) { const odd = oddYear(m.src, g.y); bits.push(`<span class="yr${odd ? " odd" : ""}" data-role="meta"${odd ? ` title="Not the usual year: most values here are from ${esc(dataYear(m.src))}"` : ""}>${esc(g.y)}</span>`); }
  const r = g && typeof g.v === "number" && !m.year ? rankOf(m.src, iso) : null;
  if (r) bits.push(R(m.src, iso, r));
  const lid = m.entryId || m.id;
  return `<div class="lyrline" data-layerline="1">${layerLink(lid, `${NAMES[iso] || iso} on this layer`, "k", `Show this layer on the globe: ${m.label}`)}<span class="lv">${val}${bits.length ? ` <span class="lm">· ${bits.join(" · ")}</span>` : ""}</span></div>`;
}

const RECENT = C23.registry.filter(q => q.section === "recent");
function recentYearsHTML(iso) {
  if (!RECENT.length) return "";
  const rows = [];
  for (const q of RECENT) {
    const src = "c23:" + q.canonical, g = getSrc(src, iso), cell = CELL[q.canonical] || {}, s = C23.series[q.canonical] || {};
    const st = !g ? blankOf(src, iso) : null;
    if (!g && !st) continue;
    const m = { src, unit: cell.unit, signed: !!s.signed };
    const v = g ? V(src, iso, fmt(g.v, fmtOpts(m)), "v") + (cell.unit ? `<span class="u"> ${esc(cell.unit)}</span>` : "") : `<span class="q">${esc(st)}</span>`;
    rows.push(`${layerLink(q.id, q.label, "nm")}<span class="vv">${v}</span>`);
  }
  if (!rows.length) return "";
  return `<h2>Recent power changes (2023–2025)<small data-role="meta">Ember · Nov 2026</small></h2><div class="newer" data-recent="1"><div class="nrows">${rows.join("")}</div></div>`;
}

const NEWER = C23.registry.filter(q => q.section === "more");
function newerMeasuresHTML(iso) {
  if (!NEWER.length) return "";
  const groups = [], none = [];
  for (const q of NEWER) {
    const src = "c23:" + q.canonical, g = getSrc(src, iso), cell = CELL[q.canonical] || {};
    if (!g) { const st = blankOf(src, iso); if (!st) { none.push(q); continue; } }
    const name = q.group + " · " + q.subgroup; let grp = groups.find(x => x.name === name); if (!grp) groups.push(grp = { name, rows: [] });
    const m = { src, unit: cell.unit, labels: vocabLabels(src) || undefined, signed: !!(C23.series[q.canonical] || {}).signed };
    const v = g ? V(src, iso, fmt(g.v, fmtOpts(m)), "v") + (typeof g.v === "number" && cell.unit ? `<span class="u"> ${esc(cell.unit)}</span>` : "") : `<span class="q">${esc(blankOf(src, iso))}</span>`;
    const yr = g && oddYear(src, g.y) ? ` <span class="yr odd" data-role="meta">${esc(g.y)}</span>` : "";
    grp.rows.push(`${layerLink(q.id, q.label, "nm")}<span class="vv">${v}${yr}</span>`);
  }
  const n = NEWER.length - none.length;
  let h = `<h2>More country measures<small data-role="meta">${n} of ${NEWER.length} with a value for ${esc(NAMES[iso] || iso)}</small></h2><div class="newer" data-more="1">`;
  for (const grp of groups) h += `<h3>${esc(grp.name)}</h3><div class="nrows">${grp.rows.join("")}</div>`;
  if (none.length) h += `<p class="sub nr-none">No record: ${none.map(q => layerLink(q.id, q.label)).join(" · ")}</p>`;
  return h + `</div>`;
}

const ESR = { target: "c23:esr__target_2030_pct", gap24: "c23:esr__gap_2024", gap23: "c23:esr__gap_2023", em24: "c23:esr__emissions_2024", em23: "c23:esr__emissions_2023" };
function esrHTML(iso) {
  if (!C23.series[ESR.target.slice(4)]) return "";
  const t = getSrc(ESR.target, iso), h2 = `<h2>EU 2030 Effort Sharing target<small data-role="meta">EU law · EEA</small></h2>`;
  if (!t) {
    // an EU outermost region is covered as part of its member state: said in every profile, without its numbers
    const why = blankOf(ESR.target, iso), part = !!why && why !== blankLabel(ESR.target);
    if (!part && !/^c23:esr__/.test(APP.metric.src)) return "";
    return h2 + `<p class="empty" data-esr="${part ? "part" : why ? "na" : "nr"}">${esc(why ? why.charAt(0).toUpperCase() + why.slice(1) : "No record")}.${part ? " Its emissions count under the member state's own target and progress; the atlas does not repeat them here." : ""}</p>`;
  }
  const gap = (src, yr, note) => {
    const q = SERIES_Q[src.slice(4)], g = getSrc(src, iso);
    if (!g) return `<div><div class="k">${layerLink(q && q.id, `${yr} vs its allowance`)}</div><div class="m" style="color:var(--quiet)">no record</div></div>`;
    const side = g.v > 0 ? "over it" : g.v < 0 ? "under it" : "at it";
    return `<div><div class="k">${layerLink(q && q.id, `${yr} vs its allowance`)}</div><div class="m">${V(src, iso, fmt(g.v, { signed: true }))}<span class="u"> %</span></div><div class="rk">${side} · ${note}</div></div>`;
  };
  let h = h2 + `<div class="trio esr" data-esr="covered">`;
  const tq = SERIES_Q[ESR.target.slice(4)];
  h += `<div><div class="k">${layerLink(tq && tq.id, "Binding cut by 2030")}</div><div class="m">${V(ESR.target, iso, fmt(t.v))}<span class="u"> %</span></div><div class="rk">below 2005 · ${iso === "ISL" || iso === "NOR" ? "EEA Agreement" : "EU law"}</div></div>`;
  h += gap(ESR.gap24, "2024", "preliminary") + gap(ESR.gap23, "2023", "reviewed") + `</div>`;
  const e24 = getSrc(ESR.em24, iso), e23 = getSrc(ESR.em23, iso);
  h += `<p class="sub" style="margin-top:8px">Covers transport, buildings, farming, small industry and waste; “vs its allowance” is the gap over (+) or under (−) the yearly limit as a share of 2005 emissions (EEA).`;
  if (e24 || e23) h += ` Effort Sharing emissions: ${e24 ? `${V(ESR.em24, iso, fmt(e24.v))} Mt CO₂e in 2024 (preliminary)` : ""}${e24 && e23 ? ", " : ""}${e23 ? `${V(ESR.em23, iso, fmt(e23.v))} in 2023` : ""}.`;
  if (iso === "ISL" || iso === "NOR") h += ` Set through the EEA Agreement; not yet raised to the EU's 2023 level.`;
  h += `</p>`;
  return h;
}

const GEMQ = { con: "c23:gem__coal_con_gw", bands: "c23:gem__coal_balance_bands", sw: "c23:gem__solar_wind_share_con" };
function gemHTML(iso) {
  if (!C23.series[GEMQ.con.slice(4)]) return "";
  if (![GEMQ.con, GEMQ.bands, GEMQ.sw].some(s => hasSrc(s, iso) || blankOf(s, iso))) return "";
  const cell = (src, k, unit, words) => {
    const q = SERIES_Q[src.slice(4)], g = getSrc(src, iso);
    return `<div><div class="k">${layerLink(q && q.id, k)}</div>${g ? `<div class="m"${words ? ' style="font-size:15px"' : ""}>${V(src, iso, words ? g.v : fmt(g.v))}${unit ? `<span class="u"> ${esc(unit)}</span>` : ""}</div>`
      : `<div class="m" style="font-size:14px;color:var(--ink3);font-weight:400">${esc(blankOf(src, iso) || "no record")}</div>`}</div>`;
  };
  return `<h2>Power being built<small data-role="meta">Global Energy Monitor · Sept 2026</small></h2><div class="trio esr" data-gem="1">` +
    cell(GEMQ.con, "Coal under construction", "GW") + cell(GEMQ.bands, "Coal built against retired", "", true) + cell(GEMQ.sw, "Solar + wind share of what is being built", "%") + `</div>`;
}

APP.select = function (iso, instant) {
  if (iso && !NAMES[iso]) iso = null;
  if (APP.closeActors) APP.closeActors();
  APP.current = iso; APP.globe.setSelected(iso);
  if (iso) { APP.globe.flyTo(iso, instant); renderDossier(iso); } else renderWorld();
  if (!$("#sources").hidden) APP.openSources(true);
  syncUrl();
};
APP.openSources = function (on) {
  const el = $("#sources"); el.hidden = !on; if (!on) return;
  $("#sgBody").innerHTML = APP.current ? sourcesHTML(APP.current, PROFILE_SRCS) : metricSourcesHTML(APP.metric);
};
$("#sgClose").onclick = () => APP.openSources(false);
addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("#layersPanel").hidden) { APP.openLayers(false); $("#moreLayers").focus(); }
  else if (!$("#settingsPanel").hidden) APP.openSettings(false);
  else if (!$("#sources").hidden) APP.openSources(false); else if (APP.astack && APP.astack.length) APP.actorBack(); else APP.select(null);
});

APP.globe.onPick = iso => APP.select(iso);

initLayers(); initSettings();
APP.setMetric("ghg");

APP.globe.ready.then(initActors);
bootConcept(APP, "dossier");
APP.globe.ready.then(bootActors).then(bootLayersUrl);

function bootLayersUrl() {
  const done = bootSettings();
  if (QS.get("layer")) APP.setMetric(QS.get("layer"));

  const sc = QS.get("scroll"), b = $("#colBody"), el = (sc === "esr" || sc === "gem") && b.querySelector(`[data-${sc}]`);
  if (el) { const h2 = el.previousElementSibling || el; b.scrollTop += h2.getBoundingClientRect().top - b.getBoundingClientRect().top - 24; }
  if (QS.get("synthetic")) setSyntheticCatalogue(Number(QS.get("synthetic")) || 150);
  if (QS.get("menu") === "layers") { APP.openLayers(true); if (QS.get("find")) { $("#lpSearch").value = QS.get("find"); renderLayersPanel(); } }
  if (QS.get("menu") === "settings") APP.openSettings(true);
  window.__ATLAS = Object.assign(window.__ATLAS || {}, {
    ready: false,
    state: () => Object.assign(settingsState(), { layer: APP.metric.entryId || APP.metric.id, src: APP.metric.src, label: APP.metric.label,
      licence: ($("#licLine") || {}).textContent || null, licenceTitle: ($("#licLine") || { getAttribute: () => null }).getAttribute("title"),
      layersOpen: !$("#layersPanel").hidden, settingsOpen: !$("#settingsPanel").hidden, country: APP.current, errors: (window.__ERR || []).slice() }),
    catalogue: () => CAT.entries.map(e => ({ id: e.id, kind: e.kind, label: e.label, group: e.group, pill: !!e.pill, grey: entryGrey(e),
      members: e.family ? e.family.members.map(x => ({ id: x.q.id, name: x.name })) : undefined })),

    options: () => optionGroups().map(g => ({ key: g.key, label: g.label, buttons: g.buttons.map(b => ({ text: b.text, on: b.on, why: b.why, current: !!b.current })) })),
    families: () => FAM.list.map(f => ({ id: f.id, label: f.label, dimension: f.dimension, group: f.group, members: f.members.map(x => ({ id: x.q.id, name: x.name, canonical: x.q.canonical })) })),
    imagery: () => ({ ocean: APP.globe.imgOcean, reveal: APP.globe.imgReveal, state: APP.globe.imgState }),
    aliases: () => Object.assign({}, CAT.alias), oldOrder: () => OLD.ORDER.slice(),
    shown: iso => { const g = getSrc(APP.metric.src, iso); return g ? g.v : null; },
    colour: iso => { const c = APP.pal.colors[iso]; return c === undefined ? null : c; },
    selectLayer: id => selectEntry(id), setMetric: id => APP.setMetric(id),
    openLayers: on => APP.openLayers(on !== false), openSettings: on => APP.openSettings(on !== false),
    setSynthetic: n => setSyntheticCatalogue(n), apply: (k, v) => APP.applySetting(k, v),
    busy: () => APP.settingsBusy,
  });
  return done.then(() => { if (window.__ATLAS && window.__ATLAS.render) window.__ATLAS.render(); APP.urlLive = true; window.__ATLAS.ready = true; });
}
