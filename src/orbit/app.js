const $ = s => document.querySelector(s);
const PG = PALETTE.page;
const QUESTIONS = [
  ["co2_growth", "Is CO₂ still rising?"], ["ghg", "Who emits the most?"], ["ghg_pc", "Who emits most per person?"],
  ["clean", "How clean is the power?"], ["nz_year", "Who has set a net-zero year?"], ["nz_status", "How firm are net-zero targets?"],
  ["subsidy", "Who subsidises fossil fuels?"],
];

// controversial and questionable; the layer stays in the Dossier.
const CARDS = ["ghg", "ghg_pc", "co2_growth", "clean", "intensity", "subsidy"];
const APP = { metric: MET.co2_growth, current: null, pal: null, k: 0, kTarget: 0 };
const PALS = {}; const palOf = id => PALS[id] || (PALS[id] = paletteFor(MET[id]));

APP.globe = new Globe($("#globe"), $("#globeOverlay"), sharedGlobeOptions({
  // layout only: look, view and picture are the shared settings (core/globe.json)
  fit: () => {
    const w = innerWidth, h = innerHeight, k = APP.k;

    // room between them (it used to sit behind the question list, centred on the whole screen)
    if (w <= 760 && h > w) {
      const ex = $("#explore").getBoundingClientRect(), co = $("#country");
      const top = APP.current ? ex.bottom + 10 : $("#questions").getBoundingClientRect().bottom + 8;
      const bottom = APP.current && !co.hidden ? co.getBoundingClientRect().top + 34 : ex.top - 10;
      const band = Math.max(60, bottom - top);
      return { cx: w / 2, cy: top + band / 2, r: Math.max(30, Math.min(w * .44, band / 2)) };
    }
    const sel = document.body.classList.contains("sel"), key = w + "x" + h;

    const exEl = $("#explore"), coEl = $("#country");
    const exR = sel && exEl ? exEl.getBoundingClientRect() : null;
    const coR = sel && coEl && !coEl.hidden ? coEl.getBoundingClientRect() : null;
    const top1 = (exR && exR.height ? exR.bottom : 66) + 12;
    const bot1 = (coR && coR.height ? coR.top : h - 296) + 12;
    const band1 = Math.max(80, bot1 - top1);
    const r1 = Math.min(band1 / 2, w * .24), cx1 = w * .56, cy1 = top1 + band1 / 2;

    // below the top row (brand, Sources & gaps), above the credit line, right of the question list, left of
    // the legend where it shows; no larger than before (r0). It used to be centred on the whole screen
    // height, so at 800x450 (and on a landscape phone) its lower edge ran under the credit line.
    // with a country open the credit line is hidden and the button sits at the top, so the room without a
    // country is remembered from the last time it was measured at this size (the globe glides between the two)
    if (!sel || !APP.fit0 || APP.fit0.key !== key) {
      const R = s => { const e = $(s); return e && getComputedStyle(e).display !== "none" ? e.getBoundingClientRect() : null; };
      const br = R("#brand"), sg = R("#sgOpen"), q = R("#questions"), lg = R("#legend"), at = sel ? null : R("#attr"), ex = sel ? null : R("#explore");
      const top = Math.max(br ? br.bottom : 0, sg ? sg.bottom : 0) + 8;
      let bottom = (at && at.width ? at.top : h - 30) - 8;
      if (ex && q && ex.right > q.right + 14 && ex.top < bottom) bottom = ex.top - 8;
      const right = lg && lg.width ? lg.left - 14 : w - 16, band = Math.max(60, bottom - top);
      const r0 = Math.min(h * .44, w * .27);

      const clear = q && q.width ? q.right + 14 : 16, fit = l => Math.max(30, Math.min(r0, (right - l) / 2, band / 2));
      const left = fit(clear) >= fit(16) * .8 ? clear : 16;
      APP.fit0 = { key, cx: (left + right) / 2, cy: top + band / 2, r: fit(left) };
    }
    const f0 = APP.fit0;
    return { cx: f0.cx + (cx1 - f0.cx) * k, cy: f0.cy + (cy1 - f0.cy) * k, r: f0.r + (r1 - f0.r) * k };
  },
}));
function animateK() {
  const step = () => { const d = APP.kTarget - APP.k; if (Math.abs(d) < .01) { APP.k = APP.kTarget; APP.globe.draw(); return; } APP.k += d * .18; APP.globe.draw(); requestAnimationFrame(step); };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || QS.get("still") === "1") { APP.k = APP.kTarget; APP.globe.draw(); } else requestAnimationFrame(step);
}

/* static star field: seeded, drawn once per resize */
function stars() {
  const c = $("#stars"), dpr = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  const x = c.getContext("2d"); x.scale(dpr, dpr); let s = 20260929;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const g = x.createRadialGradient(innerWidth * .55, innerHeight * .5, 0, innerWidth * .55, innerHeight * .5, innerWidth * .7);
  g.addColorStop(0, "#0b1224"); g.addColorStop(1, "#04050a"); x.fillStyle = g; x.fillRect(0, 0, innerWidth, innerHeight);
  const n = Math.round(innerWidth * innerHeight / 2600);
  for (let i = 0; i < n; i++) { const a = rnd(), r = rnd() < .06 ? 1.1 : .55; x.globalAlpha = .12 + .45 * a * a; x.fillStyle = a > .9 ? "#dfe8ff" : "#aab4d6"; x.beginPath(); x.arc(rnd() * innerWidth, rnd() * innerHeight, r, 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
stars(); addEventListener("resize", stars);

/* ------------------------------------------------------------ questions */
function answerHTML(m) {
  const p = APP.pal, vals = m.cat ? [] : valuesOf(m.src), yr = dataYear(m.src);
  const li = rows => `<ol>` + rows.map(r => `<li data-pick="${r.iso}"><span>${esc(NAMES[r.iso])}</span><b>${V(m.src, r.iso, fmt(r.v, m))}</b></li>`).join("") + `</ol>`;
  if (m.id === "co2_growth") {
    const up = vals.filter(v => v.v > 0), dn = vals.filter(v => v.v < 0);
    const absVals = valuesOf("c23:owid__co2_growth_abs"), totVals = valuesOf("c23:gcb__fossil_co2_total");
    let glob = "";
    if (absVals.length) {
      const dMt = absVals.reduce((a, x) => a + x.v, 0);
      const curMt = totVals.reduce((a, x) => a + x.v, 0);
      const pct = curMt > Math.abs(dMt) ? (100 * dMt / (curMt - dMt)) : null;
      const dir = dMt > 0 ? "rose" : dMt < 0 ? "fell" : "was flat";
      glob = ` Global total CO₂ ${dir} by ${fmt(Math.abs(dMt), { tiny: 0 })} Mt${pct !== null ? ` (${fmt(pct, { signed: true })}%)` : ""}.`;
    }
    return `<span class="big"><span class="dirU">${up.length}</span><small>rose</small> <span class="dirD">${dn.length}</span><small>fell</small></span><div class="cap">of ${vals.length} countries (unweighted): CO₂ excl. land use in ${yr} against the year before.${glob} Largest falls:</div>` + li(dn.sort((a, b) => a.v - b.v).slice(0, 4));
  }
  if (m.id === "clean") {
    const top = p.counts[p.counts.length - 1];
    return `<span class="big">${top}<small>countries</small></span><div class="cap">generate more than 80% of their electricity from clean sources, of ${vals.length} with a record.</div>` + li(vals.filter(v => v.v > 80).sort((a, b) => b.v - a.v || NAMES[a.iso].localeCompare(NAMES[b.iso])).slice(0, 4));
  }
  if (m.id === "nz_year") return `<span class="big">${vals.length}<small>countries</small></span><div class="cap">have a net-zero year on record. Earliest:</div>` + li(vals.sort((a, b) => a.v - b.v || NAMES[a.iso].localeCompare(NAMES[b.iso])).slice(0, 4));
  if (m.cat) {
    const labels = binLabels(p.scale);
    return `<span class="big">${p.counts[0]}<small>${esc(labels[0].toLowerCase())}</small></span><div class="cap">${labels.slice(1).map((l, i) => `${p.counts[i + 1]} ${esc(l.toLowerCase())}`).join(" · ")} · ${p.absent} with no record</div>`;
  }
  if (m.id === "subsidy") {
    const pos = vals.filter(v => v.v > 0);
    return `<span class="big">${pos.length}<small>countries</small></span><div class="cap">with non-zero explicit fossil-fuel subsidies in the IMF series (bn USD), plus ${vals.length - pos.length} recorded as zero. <a class="ql" href="dossier.html?layer=subsidy">All 4 sources in Dossier →</a> Largest in IMF:</div>` + li(pos.sort((a, b) => b.v - a.v).slice(0, 4));
  }
  const s = vals.sort((a, b) => b.v - a.v), t = s[0];
  return `<span class="big">${V(m.src, t.iso, fmt(t.v, m))}<small>${esc(m.unit)}</small></span><div class="cap">${esc(NAMES[t.iso])} — the largest of ${vals.length} countries with a record. Next:</div>` + li(s.slice(1, 5));
}
function renderQuestions() {
  $("#questions").innerHTML = QUESTIONS.map(([id, q]) => {
    const on = APP.metric.id === id;
    return `<button class="q" type="button" data-m="${id}" aria-pressed="${on}">${esc(q)}</button>` + (on && !APP.current ? `<div class="ans">${answerHTML(MET[id])}</div>` : "");
  }).join("");
  $("#questions").querySelectorAll(".q").forEach(b => b.onclick = () => APP.setMetric(b.dataset.m));
  $("#questions").querySelectorAll("[data-pick]").forEach(el => el.onclick = () => APP.select(el.dataset.pick));
  if (APP.globe) APP.globe.draw();
}
function renderLegend() {
  const p = APP.pal, labels = binLabels(p.scale), m = APP.metric;
  let h = `<div class="t">${esc(m.label)}${m.unit && !m.cat && !m.year ? ", " + esc(m.unit) : ""}</div>`;
  const order = p.swatches.map((c, i) => i).reverse();
  h += order.map(i => `<div class="row"><span class="sw" style="background:rgb(${p.swatches[i]})"></span><span>${esc(labels[i])}</span><span class="ct">${p.counts[i]}</span></div>`).join("");
  h += `<div class="row na"><span class="sw"></span><span>no record</span><span class="ct">${p.absent}</span></div>`;
  const note = legendNote(m, p.scale);
  if (note.length) h += `<div class="lnote" id="legendNote">${note.map(esc).join(" ")}</div>`;
  $("#legend").innerHTML = h;
  $("#attr").textContent = "Globe: " + attribution(m);
}
APP.setMetric = function (id) {
  if (MET[id].noGlobe) return;
  APP.metric = MET[id]; APP.pal = palOf(id);
  APP.globe.setColors(APP.pal.colors); renderQuestions(); renderLegend();
  if (APP.current) renderCards(APP.current);
  if (!$("#sources").hidden) APP.openSources(true);
};

/* ------------------------------------------------------------ country cards */
function miniHist(id, iso) {
  const p = palOf(id), g = getSrc(MET[id].src, iso), b = g ? binOf(p.scale, g.v) : -1, max = Math.max(...p.counts, p.absent, 1);
  return `<div class="hist">` + p.counts.map((n, i) => `<span class="${i === b ? "me" : ""}" style="height:${Math.max(6, n / max * 100)}%;background:rgb(${p.swatches[i]})"></span>`).join("") +
    `<span class="na${b < 0 ? " me" : ""}" style="height:${Math.max(6, p.absent / max * 100)}%"></span></div>`;
}
function card(id, iso) {
  const m = MET[id], on = APP.metric.id === id ? " on" : "";
  if (id === "subsidy") {
    const sb = subsidyFor(iso);
    if (!sb) return `<div class="card${on}" data-m="${id}"><div class="k">${esc(m.label)}</div><div class="nr" data-role="meta">no record</div>${miniHist(id, iso)}</div>`;
    const r = rankOf(sb.src, iso);
    const k = `Explicit fossil-fuel subsidies (${sb.arm})`;
    return `<div class="card${on}" data-m="${id}"><div class="k">${esc(k)}</div><div class="big">${V(sb.src, iso, fmt(sb.v, m))}<small>${esc(m.unit)}</small></div>${r ? `<div class="rk">${R(sb.src, iso, r, null, sb.arm)}</div>` : ""}${miniHist(id, iso)}</div>`;
  }
  const g = getSrc(m.src, iso);
  if (!g) return `<div class="card${on}" data-m="${id}"><div class="k">${esc(m.label)}</div><div class="nr" data-role="meta">no record</div>${miniHist(id, iso)}</div>`;
  const dir = m.signed ? (g.v > 0 ? "dirU" : g.v < 0 ? "dirD" : "") : "", arrow = m.signed ? (g.v > 0 ? "▲" : g.v < 0 ? "▼" : "") : "";
  const r = m.signed ? null : rankOf(m.src, iso);
  const k = m.id === "co2_growth" ? `CO₂ change, ${g.y} on the year before` : m.label;
  return `<div class="card${on}" data-m="${id}"><div class="k">${esc(k)}</div><div class="big ${dir}">${arrow}${m.money ? "$" : ""}${V(m.src, iso, fmt(g.v, m))}<small>${esc(m.money ? "" : m.unit)}</small></div>${r ? `<div class="rk">${R(m.src, iso, r)}</div>` : ""}${miniHist(id, iso)}</div>`;
}
function renderCards(iso) {
  const nm = NAMES[iso] || iso, t = targetInfo(iso), st = getSrc(MET.nz_status.src, iso);
  let h = `<span class="iso">${iso}</span><h1${nm.length > 16 ? ' class="long"' : ""}>${esc(nm)}</h1>`;
  if (t.present && t.year) {
    h += `<span class="nz">Net zero <b>${V(MET.nz_year.src, iso, String(t.year))}</b> · ${st ? V(MET.nz_status.src, iso, st.v) : esc(t.status)}</span>`;
  } else if (t.present) {
    const c8 = (C08.countries && C08.countries[iso]) || {}, ach = !!c8.ach || /achiev/i.test(c8.yraw || "");
    h += `<span class="nz" data-nz="noyear">${ach ? "Net zero <b>already achieved</b> (no target year)" : "Net-zero target recorded (no target year)"} · ${st ? V(MET.nz_status.src, iso, st.v) : esc(t.status)}</span>`;
  } else {
    h += `<span class="nz">No net-zero target recorded</span>`;
  }
  h += `<button class="src" id="sgCountry" type="button" data-role="meta">Sources &amp; licences · ${gapCount(iso)}</button><button class="x" id="closeC" type="button" aria-label="Close the country">×</button>`;
  $("#cHead").innerHTML = h;
  let r = CARDS.map(id => card(id, iso)).join("");
  const sec = sectorRows(iso).filter(s => s.v > 0).slice(0, 4);
  r += `<div class="card" data-m=""><div class="k">Largest sectors · Mt CO₂e</div>` + (sec.length ? `<div class="sec">` + sec.map(s => `<div><span>${esc(s.label)}</span>${V(s.src, iso, fmt(s.v))}</div>`).join("") + `</div>` : `<div class="nr" data-role="meta">no record</div>`) + `</div>`;
  $("#rail").innerHTML = r + "";
  $("#rail").setAttribute("data-profile", iso);
  $("#rail").querySelectorAll(".card[data-m]").forEach(el => { if (el.dataset.m) el.onclick = () => APP.setMetric(el.dataset.m); });
  $("#closeC").onclick = () => APP.select(null);
  $("#sgCountry").onclick = () => APP.openSources(true);
}

function actorSlot() { return ""; }

APP.select = function (iso, instant) {
  if (iso && !NAMES[iso]) iso = null;
  APP.current = iso; APP.globe.setSelected(iso);
  document.body.classList.toggle("sel", !!iso);
  $("#explore").href = "dossier.html" + (iso ? "?country=" + iso : "");
  $("#country").hidden = !iso; APP.kTarget = iso ? 1 : 0;
  if (iso) { renderCards(iso); $("#cHead").insertAdjacentHTML("beforeend", ""); $("#cHead .x").insertAdjacentHTML("beforebegin", actorSlot(iso)); }
  if (instant) { APP.k = APP.kTarget; }
  if (iso) APP.globe.flyTo(iso, instant);
  renderQuestions(); animateK();
  if (!$("#sources").hidden) APP.openSources(true);
};
APP.openSources = function (on) {
  const el = $("#sources"); el.hidden = !on; if (!on) return;
  $("#sgBody").innerHTML = APP.current ? sourcesHTML(APP.current, PROFILE_SRCS) : metricSourcesHTML(APP.metric);
};
$("#sgOpen").onclick = () => APP.openSources(true);
$("#attr").onclick = () => APP.openSources(true);
$("#sgClose").onclick = () => APP.openSources(false);
addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("#sources").hidden) APP.openSources(false); else APP.select(null); } });
const chip = $("#hoverChip");
APP.globe.onHover = (iso, x, y) => {
  if (!iso) { chip.hidden = true; return; }
  const g = getSrc(APP.metric.src, iso);
  chip.innerHTML = `${esc(NAMES[iso] || iso)}<span class="v">${g ? esc(fmt(g.v, APP.metric)) + (APP.metric.unit ? " " + esc(APP.metric.unit) : "") : "no record"}</span>`;
  chip.style.left = (x + 14) + "px"; chip.style.top = (y + 12) + "px"; chip.hidden = false;
};
APP.globe.onPick = iso => APP.select(iso);

APP.setMetric("co2_growth");
bootConcept(APP, "orbit");
APP.globe.ready.then(() => applySharedGlobeDefaults(APP.globe));
