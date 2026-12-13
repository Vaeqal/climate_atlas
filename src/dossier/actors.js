const ACT = J("data-projects");
const AREC = ACT.records;
const AKIND = {
  registry_project: { label: "Registry project", plural: "registry projects", one: "registry project", glyph: "dot" },
  headline_initiative: { label: "Headline initiative", plural: "headline initiatives", one: "headline initiative", glyph: "ring" },
};
const AID = {}, ABY = {};
AREC.forEach((r, i) => { AID[r.id] = i; if (r.iso) (ABY[r.iso] = ABY[r.iso] || []).push(i); });
/* headline initiatives first, then by name: an ordering for reading, not a rank */
const actorOrder = (a, b) => (AREC[b].kind === "headline_initiative") - (AREC[a].kind === "headline_initiative") || AREC[a].name.localeCompare(AREC[b].name) || a - b;
Object.values(ABY).forEach(l => l.sort(actorOrder));
const LIST_SHORT = 8;
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const plural = (n, k) => n === 1 ? AKIND[k].one : AKIND[k].plural;
function fmtLL(lat, lon) { return `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? "E" : "W"}`; }
function actorTag(r) { return r.kind === "headline_initiative" ? "initiative" : [r.project_type_code, r.registry].filter(Boolean).join(" · "); }
function actorRow(i, extra) {
  const r = AREC[i];
  return `<li data-actor-i="${i}" tabindex="0"><span class="ag ${AKIND[r.kind].glyph}"></span><span class="nm">${esc(r.name)}</span><span class="ty">${esc(extra || actorTag(r))}</span></li>`;
}
function wireActorRows(root) {
  root.querySelectorAll("[data-actor-i]").forEach(el => {
    const i = Number(el.dataset.actorI);
    el.onclick = () => APP.openActor(i, { fly: true });
    el.onkeydown = e => { if (e.key === "Enter") APP.openActor(i, { fly: true }); };
    el.onmouseenter = () => APP.points && APP.points.setHoverRecord(i);
    el.onmouseleave = () => APP.points && APP.points.setHoverRecord(null);
  });
}
function kindCounts(ids) { const c = { registry_project: 0, headline_initiative: 0 }; ids.forEach(i => c[AREC[i].kind]++); return c; }

/* The country profile's "Actors" section: counts and a short list that selects points. */
function countryActorsHTML(iso) {
  const ids = ABY[iso] || [], nm = NAMES[iso] || iso;
  if (!ids.length) return `<h2 id="secActors">Mapped projects &amp; initiatives</h2><p class="empty" data-role="meta">No mapped projects or initiatives in ${esc(nm)}.</p>`;
  const c = kindCounts(ids), types = {};
  ids.forEach(i => { const t = AREC[i].project_type; if (t) types[t] = (types[t] || 0) + 1; });
  const all = APP.actorsAll === iso, shown = all ? ids : ids.slice(0, LIST_SHORT);
  let h = `<h2 id="secActors">Mapped projects &amp; initiatives<small>${ids.length} on the map</small></h2><div class="acount">`;
  for (const k of ["registry_project", "headline_initiative"]) if (c[k]) h += `<div><span class="big">${c[k]}</span><span class="u"><span class="ag ${AKIND[k].glyph}"></span>${plural(c[k], k)}</span></div>`;
  h += `</div>`;
  const allC = kindCounts(AREC.map((_, i) => i));
  h += `<p class="sub" data-role="meta" style="margin:2px 0 8px">Globally, ${allC.registry_project} of ${AREC.length} mapped points come from voluntary carbon-offset registries and ${allC.headline_initiative} are hand-curated initiatives.</p>`;
  const tl = Object.entries(types).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (tl.length) h += `<p class="atypes">${tl.map(([t, n]) => `<b>${n}</b> ${esc(t)}`).join(" · ")}</p>`;
  h += `<ul class="alist" id="alist">${shown.map(i => actorRow(i)).join("")}</ul>`;
  if (ids.length > LIST_SHORT) h += `<button class="more" id="alistMore" type="button">${all ? "Show fewer" : "Show all " + ids.length}</button>`;
  return h;
}
/* The world view's actor summary: totals and the countries with most points. */
function worldActorsHTML() {
  const c = kindCounts(AREC.map((_, i) => i)), top = Object.entries(ABY).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, 6);
  let h = `<h2>Mapped projects &amp; initiatives<small>${AREC.length} on the map</small></h2><div class="acount">`;
  for (const k of ["registry_project", "headline_initiative"]) h += `<div><span class="big">${c[k]}</span><span class="u"><span class="ag ${AKIND[k].glyph}"></span>${plural(c[k], k)}</span></div>`;
  h += `</div><p class="sub" data-role="meta" style="margin:2px 0 8px">${c.registry_project} of ${AREC.length} mapped points come from voluntary carbon-offset registries; ${c.headline_initiative} are hand-curated initiatives.</p><p class="atypes">${top.map(([iso, l]) => `<span data-pick="${iso}" style="cursor:pointer"><b>${l.length}</b> ${esc(NAMES[iso])}</span>`).join(" · ")}</p>`;
  return h;
}

function linkInfo(r) {
  const note = (r.link_audit && r.link_audit.note) || "";
  if (!r.link) return { label: "Link unavailable", note };
  if (r.kind === "headline_initiative") return { label: "The initiative's own page", note };
  if (r.link_kind === "registry_search") return { label: `${r.registry} search page`, note };
  return { label: `Project page on ${r.registry}`, note };
}
function backLabel() {
  if (APP.astack.length > 1) return "Back to the list";
  return APP.current ? (NAMES[APP.current] || APP.current) : "World view";
}
function actorDetailHTML(i) {
  const r = AREC[i], k = AKIND[r.kind], src = ACT.sources[r.source], li = linkInfo(r);
  const licence = src.licence === "no_explicit_licence_found" ? "no explicit licence found" : src.licence;
  let h = `<button class="back" id="actorBack" type="button">← ${esc(backLabel())}</button>`;
  h += `<p class="eyebrow"><span class="ag ${k.glyph}"></span>${k.label}${r.project_type ? " · " + esc(cap(r.project_type)) : ""}</p>`;
  h += `<h1 class="actor">${esc(r.name)}</h1>`;
  h += `<p class="sub">${esc(r.country)} · ${fmtLL(r.lat, r.lon)}</p>`;
  h += `<p class="lede">${esc(r.summary)}</p><dl class="kv">`;
  h += `<dt>Kind</dt><dd>${k.label}</dd>`;
  if (r.project_type) h += `<dt>Type</dt><dd>${esc(cap(r.project_type))} (${esc(r.project_type_code)})</dd>`;
  if (r.registry) h += `<dt>Registry</dt><dd>${esc(r.registry)} · ${esc(r.registry_project_id)}</dd>`;
  h += `<dt>Place</dt><dd>${esc(r.country)}</dd><dt>Position</dt><dd>${fmtLL(r.lat, r.lon)}</dd></dl>`;
  h += `<div class="links">` + (r.link ? `<a class="go" href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${esc(li.label)} ↗</a>`
    : `<span class="go nolink" title="${esc(li.note)}">${esc(li.label)}</span>`);
  if (r.iso && r.iso !== APP.current) h += `<button class="go" id="actorCountry" type="button" data-iso="${r.iso}">${esc(NAMES[r.iso])} profile</button>`;
  h += `</div>`;
  if (APP.points && APP.points.arm === "A") {
    const km = 30 / (APP.globe.pxPerRad() / 6371.0088), near = APP.points.near(i, km);
    if (near.length) {
      const all = APP.nearAll === i, shown = all ? near : near.slice(0, LIST_SHORT);
      h += `<h2>Near this point<small>${near.length} within ${km >= 10 ? Math.round(km) : km.toFixed(1)} km</small></h2><ul class="alist">${shown.map(n => actorRow(n.i, (n.km < 10 ? n.km.toFixed(1) : Math.round(n.km)) + " km")).join("")}</ul>`;
      if (near.length > LIST_SHORT) h += `<button class="more" id="nearMore" type="button">${all ? "Show fewer" : "Show all " + near.length}</button>`;
    }
  }
  // results first: one quiet source line; how the position and the link were obtained is one click away
  h += `<details class="src" data-role="meta"><summary>Source: ${esc(src.short_label || src.title)} · ${esc(licence)}</summary>` +
    `<p>${esc(src.title)}. ${esc(src.publisher)}. <a href="${esc(src.primary_url)}" target="_blank" rel="noopener noreferrer">Source record ↗</a></p>` +
    `<p>Position: ${esc(r.location_basis)}.</p>${li.note ? `<p>${esc(li.note)}</p>` : ""}</details>`;
  return `<div data-role="result" data-actor="${esc(r.id)}">${h}</div>`;
}
function actorListHTML(v) {
  let h = `<button class="back" id="actorBack" type="button">← ${esc(APP.current ? (NAMES[APP.current] || APP.current) : "World view")}</button>`;
  h += `<p class="eyebrow">${v.ids.length} initiatives at this point</p><h1 class="actor">Which one?</h1>`;
  h += `<p class="sub">These share a location or sit too close together to separate at this zoom.</p>`;
  h += `<ul class="alist">${v.ids.map(i => actorRow(i)).join("")}</ul>`;
  return `<div data-role="result" data-actor-list="${v.ids.map(i => esc(AREC[i].id)).join(" ")}">${h}</div>`;
}

function initActors() {
  const g = APP.globe, chip = $("#hoverChip"), body = $("#colBody"), pane = $("#colActor");
  APP.astack = []; APP.actorsAll = null; APP.nearAll = null;
  const points = APP.points = new PointLayer(g, AREC, { maxZoom: g.opts.maxZoom });
  g.points = points;

  // hidden; Settings and the More-layers menu switch it on (?actors=1 opens with it on)
  points.on = QS.get("actors") === "1";

  /* ---- column: a country profile and an initiative share the column. The
     profile stays laid out underneath (hidden, not removed), so coming back
     finds it exactly where it was left. */
  function renderActorView() {
    const v = APP.astack[APP.astack.length - 1];
    if (!v) { pane.hidden = true; pane.innerHTML = ""; body.classList.remove("under"); body.removeAttribute("aria-hidden"); points.setSelected(null); g.hold = false; return; }

    pane.innerHTML = v.mode === "detail" ? actorDetailHTML(v.i) : actorListHTML(v);
    pane.hidden = false; pane.scrollTop = 0; body.classList.add("under"); body.setAttribute("aria-hidden", "true");
    points.setSelected(v.mode === "detail" ? v.i : null); g.hold = true;
    $("#actorBack").onclick = () => APP.actorBack();
    wireActorRows(pane);
    const cb = $("#actorCountry"); if (cb) cb.onclick = () => APP.select(cb.dataset.iso);
    const nm = $("#nearMore"); if (nm) nm.onclick = () => { APP.nearAll = APP.nearAll === v.i ? null : v.i; renderActorView(); };
  }
  APP.openActor = function (i, opt) {
    opt = opt || {};
    const top = APP.astack[APP.astack.length - 1];
    if (top && top.mode === "detail") APP.astack.pop();
    APP.astack.push({ mode: "detail", i }); APP.nearAll = null;
    points.setHoverRecord(null);
    if (opt.fly) { const s = points.screen(points.base, i), b = g.canvas.getBoundingClientRect(); if (!s.vis || s.x < 40 || s.y < 60 || s.x > b.width - 40 || s.y > b.height - 170) g.flyToLL(AREC[i].lon, AREC[i].lat, opt.instant); }
    renderActorView();
  };
  APP.renderActorView = renderActorView;
  APP.openActorList = function (ids) { APP.astack = [{ mode: "list", ids: ids.slice().sort(actorOrder) }]; renderActorView(); };
  APP.actorBack = function () { APP.astack.pop(); renderActorView(); };
  APP.closeActors = function () { if (APP.astack.length) { APP.astack = []; renderActorView(); } };
  APP.setArm = function (arm) { points.setArm(arm); renderKey(); if (APP.astack.length) renderActorView(); if (window.__ATLAS) window.__ATLAS.render(); };
  APP.setActorsOn = function (on) { points.on = !!on; if (!on) { points.setHover(null); chip.hidden = true; } renderKey(); g.draw(); if (APP.refreshLayers) APP.refreshLayers(); };

  /* ---- stage: key, arm switch, zoom */
  function renderKey() {
    $("#actorKey").innerHTML = points.on ? `<span class="kk"><span class="ag dot"></span>registry project</span><span class="kk"><span class="ag ring"></span>headline initiative</span>` : "";
  }
  renderKey();
  const zv = $("#zoomVal"); g.onView = () => { zv.textContent = "×" + (g.zoom >= 10 ? g.zoom.toFixed(0) : g.zoom.toFixed(1)); };
  g.onView();
  $("#zoomIn").onclick = () => g.zoomTo(g.zoom * 1.6); $("#zoomOut").onclick = () => g.zoomTo(g.zoom / 1.6);

  /* ---- hover chip and click */
  function showChip(html, x, y) { chip.innerHTML = html; chip.hidden = false; const w = chip.offsetWidth; chip.style.left = Math.max(6, Math.min(innerWidth - w - 8, x + 14)) + "px"; chip.style.top = (y + 14) + "px"; }
  function pointChip(pt) {
    const m = points.membersOf(pt.set, pt.idx);
    if (m.length > 1) return `<b>${m.length} initiatives</b><span class="k">${points.splitZoom(pt.set, pt.idx) ? "click to zoom in" : "click to list them"}</span>`;
    const r = AREC[m[0]]; let h = `<b>${esc(r.name)}</b><span class="k">${AKIND[r.kind].one} · ${esc(r.country)}</span>`;
    if (pt.same.length > 1) h += `<span class="mr">+${pt.same.length - 1} more at this point · click to list</span>`;
    else if (pt.inReach.length > 1) h += `<span class="mr">${pt.inReach.length - 1} more within reach</span>`;
    return h;
  }
  g.onHover = (iso, x, y, pt) => {
    if (pt) return showChip(pointChip(pt), x, y);
    if (!iso) { chip.hidden = true; return; }

    const m = APP.metric, v = getSrc(m.src, iso);
    let t = v ? fmt(v.v, fmtOpts(m)) + (m.unit && !m.cat && !m.year ? " " + m.unit : "") : (blankOf(m.src, iso) || "no record");
    if (v && oddYear(m.src, v.y)) t += " · " + v.y;
    showChip(`<b>${esc(NAMES[iso] || iso)}</b><span class="v">${esc(t)}</span>`, x, y);
  };
  g.onPointPick = pt => {
    const m = points.membersOf(pt.set, pt.idx);
    if (m.length > 1) {
      const z = points.splitZoom(pt.set, pt.idx); chip.hidden = true; points.setHover(null);
      if (z) g.flyToLL(pt.set.lon[pt.idx], pt.set.lat[pt.idx], false, z); else APP.openActorList(m);
      return;
    }
    const ids = []; pt.same.forEach(j => points.membersOf(pt.set, j).forEach(k => ids.push(k)));
    if (ids.length > 1) APP.openActorList(ids); else APP.openActor(m[0]);
  };

  /* ---- probe surface (read-only instruments plus state setters for captures) */
  const top = () => APP.astack[APP.astack.length - 1] || null;
  window.__ATLAS_PROJECTS = {
    count: () => points.base.n, ids: () => AREC.map(r => r.id), maxZoom: g.opts.maxZoom, options: () => Object.assign({}, points.o),
    pointSizeRange: () => points.pointSizeRange,
    view: () => { const G = g.geom(), b = g.canvas.getBoundingClientRect(); return { lon: g.lon / D2R, lat: g.lat / D2R, zoom: g.zoom, cx: G.cx, cy: G.cy, r: G.r, w: g.canvas.width, h: g.canvas.height, dpr: g.dpr, left: b.left, top: b.top, cssW: b.width, cssH: b.height }; },
    setView: (lon, lat, zoom) => { g.lon = lon * D2R; g.lat = lat * D2R; if (zoom) g.zoom = zoom; g.onView(); window.__ATLAS.render(); },
    screen: i => points.screen(points.base, i),
    clip: () => Array.from(points.probeClip()), pixels: () => points.probePixels(),
    pick: (sx, sy, type) => { const p = points.pick(sx, sy, type || "mouse"); return p ? { members: points.membersOf(p.set, p.idx).map(k => AREC[k] ? AREC[k].id : k), d: p.d, same: p.same.length, inReach: p.inReach.length } : null; },
    arm: () => points.arm, setArm: a => APP.setArm(a), setOn: on => APP.setActorsOn(on),
    levelInfo: () => { if (points.arm !== "B") return null; const s = points.set(); let badges = 0, largest = 1, inBadges = 0; for (let i = 0; i < s.n; i++) if (s.count[i] > 1) { badges++; inBadges += s.count[i]; largest = Math.max(largest, s.count[i]); } return { level: s.level, levels: points.levels.length, items: s.n, badges, inBadges, largest }; },
    state: () => { const v = top(), h = points.hover; return {
      actor: v && v.mode === "detail" ? AREC[v.i].id : null, list: v && v.mode === "list" ? v.ids.map(i => AREC[i].id) : null,
      paneId: (pane.querySelector("[data-actor]") || { getAttribute: () => null }).getAttribute("data-actor"), paneOpen: !pane.hidden,
      hover: h ? points.membersOf(h.set, h.idx).map(k => AREC[k] ? AREC[k].id : k) : null, chip: chip.hidden ? null : chip.textContent,
      selected: points.selected === null ? null : (AREC[points.selected] ? AREC[points.selected].id : points.selected),
      profile: APP.current, profileUnder: body.classList.contains("under"), scrollTop: body.scrollTop, scrollMax: body.scrollHeight - body.clientHeight,
      draws: points.lastDraws, arm: points.arm, on: points.on, errors: (window.__ERR || []).slice() }; },
    /* measurement-only: replace the records with n synthetic points (seeded), or restore */
    setSynthetic: n => { let s = 20260930 >>> 0; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; const recs = []; for (let i = 0; i < n; i++) recs.push({ lon: rnd() * 360 - 180, lat: Math.asin(rnd() * 2 - 1) / D2R, kind: rnd() < .06 ? "headline_initiative" : "registry_project" }); APP.closeActors(); points.setRecords(recs); window.__ATLAS.render(); return points.base.n; },
    restore: () => { points.setRecords(AREC); window.__ATLAS.render(); return points.base.n; },
    /* frame cost: forced full re-renders, real clock, batches timed as a whole */
    bench: async opt => {
      opt = Object.assign({ batches: 30, frames: 100 }, opt || {});
      const gl = g.gl, px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const spin = g.spin, on0 = points.on, lon0 = g.lon; g.spin = false; points.setHover(null);
      const run = on => { points.on = on; for (let f = 0; f < opt.frames; f++) { g.lon += .003; g._render(); } };
      const r = { on: [], off: [], onSync: [], offSync: [] }; let drawsOn = 0, drawsOff = 0;
      for (let w = 0; w < 2; w++) { run(false); sync(); run(true); sync(); }
      for (let b = 0; b < opt.batches; b++) for (const on of (b % 2 ? [true, false] : [false, true])) {
        sync(); await new Promise(res => setTimeout(res, 0)); sync();
        const t0 = performance.now(); run(on); const t1 = performance.now(); sync(); const t2 = performance.now();
        r[on ? "on" : "off"].push((t1 - t0) / opt.frames); r[on ? "onSync" : "offSync"].push((t2 - t0) / opt.frames);
        if (on) drawsOn = points.lastDraws; else drawsOff = points.lastDraws;
      }
      points.on = on0; g.spin = spin; g.lon = lon0; window.__ATLAS.render();
      let vis = 0; const b = points.base; for (let i = 0; i < b.n; i++) if (points.screen(b, i).vis) vis++;
      const med = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
      return { n: b.n, nearSide: vis, arm: points.arm, batches: opt.batches, frames: opt.frames, isolated: !!window.crossOriginIsolated,
        offMs: med(r.off), onMs: med(r.on), addedMs: med(r.on) - med(r.off), offSyncMs: med(r.offSync), onSyncMs: med(r.onSync), addedSyncMs: med(r.onSync) - med(r.offSync),
        addedDrawCalls: drawsOn - drawsOff, raw: r };
    },
  };
}

function bootActors() {
  const g = APP.globe, points = APP.points, S = window.__ATLAS_PROJECTS;
  if (QS.get("arm") === "B") APP.setArm("B");
  if (QS.get("actors") === "0" || QS.get("actors") === "1") APP.setActorsOn(QS.get("actors") === "1");
  const hasView = QS.get("lon") !== null && QS.get("lat") !== null;
  if (hasView) { g.lon = Number(QS.get("lon")) * D2R; g.lat = Number(QS.get("lat")) * D2R; }
  if (QS.get("zoom")) g.zoom = Math.max(.7, Math.min(g.opts.maxZoom, Number(QS.get("zoom"))));
  g.onView();
  const a = QS.get("actor");
  if (a && AID[a] !== undefined) { if (!hasView) { g.lon = AREC[AID[a]].lon * D2R; g.lat = AREC[AID[a]].lat * D2R; } APP.openActor(AID[a]); }
  const l = QS.get("alist"); if (l) { const ids = l.split(",").map(x => AID[x]).filter(x => x !== undefined); if (ids.length) APP.openActorList(ids); }
  if (QS.get("scroll") === "actors") { const el = document.getElementById("secActors"), b = $("#colBody"); if (el) b.scrollTop = el.offsetTop - 24; }
  const h = QS.get("hover");
  if (h && AID[h] !== undefined) {
    const s = points.screen(points.base, AID[h]), pt = points.pick(s.x, s.y, "mouse"), b = g.canvas.getBoundingClientRect();
    if (pt) { points.setHover(pt); g.onHover(null, s.x + b.left, s.y + b.top, pt); }
  }
}
