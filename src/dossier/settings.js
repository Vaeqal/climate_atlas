const CENTER_LABEL = { greenwich: "Greenwich", human: "Population · 74° E", pacific: "Pacific · 180°" };
function settingsState() {
  const g = APP.globe, p = APP.points;
  return { flat: g.flat, center: g.center, south: g.flip < 0, ocean: g.imgOcean, reveal: g.imgReveal, imagery: g.imgState,
    spin: !!g.spin, legend: !$("#legend").hidden, actors: p ? p.on : null, arm: p ? p.arm : null };
}
function renderSettings() {
  const el = $("#settingsPanel"); if (el.hidden) return;
  const s = settingsState(), man = J("data-imagery");
  const seg = (key, opts, cur) => `<div class="st-seg" role="radiogroup">` + opts.map(([v, l]) => `<button type="button" data-set="${key}" data-value="${v}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join("") + `</div>`;
  const sw = (key, on, label, note) => `<button type="button" class="st-sw" role="switch" data-set="${key}" data-value="${!on}" aria-checked="${on}"><span class="knob"></span><span class="lb">${esc(label)}</span>${note ? `<span class="nt">${esc(note)}</span>` : ""}</button>`;
  const imgNote = s.imagery === "loading" ? "loading…" : s.imagery === "unavailable" ? "unavailable — " + (APP.globe.imgReason || "") : "";
  let h = `<div class="st-row"><span class="st-k">Map</span>${seg("flat", [[false, "Globe"], [true, "Flat map"]], s.flat)}</div>`;
  h += `<p class="st-note">Equal Earth projection (equal-area).</p>`;
  h += `<div class="st-row st-col"><span class="st-k">Centred on</span>${seg("center", Object.keys(CENTER_LABEL).map(k => [k, CENTER_LABEL[k]]), s.center)}</div>`;
  h += `<div class="st-row"><span class="st-k">Orientation</span>${seg("south", [[false, "North up"], [true, "South up"]], s.south)}</div>`;
  h += `<p class="st-note">All map views show the same data.</p>`;
  h += `<div class="st-row st-col"><span class="st-k">Satellite picture</span>${sw("ocean", s.ocean, "On the ocean", s.ocean ? imgNote : "")}${sw("reveal", s.reveal, "On countries with no record", s.reveal ? imgNote : "")}</div>`;
  h += `<p class="st-note">${esc(man.source.split(" (")[0])}, July 2004 (background only).</p>`;
  if (s.actors !== null) {
    h += `<div class="st-row st-col"><span class="st-k">Mapped projects &amp; initiatives</span>${sw("actors", s.actors, "Show projects on the map")}</div>`;
    h += `<div class="st-row"><span class="st-k">Crowded places</span>${seg("arm", [["A", "Points"], ["B", "Badges"]], s.arm)}</div>`;
  }
  h += `<div class="st-row st-col"><span class="st-k">Display</span>${sw("legend", s.legend, "Legend")}${sw("spin", s.spin, "Globe turns by itself")}</div>`;
  $("#stBody").innerHTML = h;
  $("#stBody").querySelectorAll("[data-set]").forEach(b => b.onclick = () => applySetting(b.dataset.set, b.dataset.value));
}
function applySetting(key, value) {
  const g = APP.globe, on = value === true || value === "true" || value === "1";
  let p = Promise.resolve();
  if (key === "flat") p = g.setFlat(on);
  else if (key === "center") p = g.setCenter(value);
  else if (key === "south") g.setSouthUp(on);
  else if (key === "ocean") p = g.setImagery(on, g.imgReveal);
  else if (key === "reveal") p = g.setImagery(g.imgOcean, on);
  else if (key === "actors") APP.setActorsOn(on);
  else if (key === "arm") APP.setArm(value);
  else if (key === "legend") $("#legend").hidden = !on;
  else if (key === "spin") { g.spin = on; g.draw(); }
  renderSettings();
  APP.settingsBusy = p.then(() => { renderSettings(); if (window.__ATLAS) window.__ATLAS.render(); });
  return APP.settingsBusy;
}
function initSettings() {
  const panel = $("#settingsPanel"), btn = $("#settingsBtn");
  APP.openSettings = on => {
    panel.hidden = !on; btn.setAttribute("aria-expanded", String(!!on));

    if (on) { const f = $("#stageFoot"); panel.style.maxHeight = f ? Math.max(160, f.offsetTop - panel.offsetTop - 8) + "px" : ""; }
    if (on) { if (APP.openLayers) APP.openLayers(false); renderSettings(); }
  };
  btn.onclick = () => APP.openSettings(panel.hidden);
  $("#stClose").onclick = () => APP.openSettings(false);
  APP.applySetting = applySetting; APP.settingsBusy = Promise.resolve();
}

function bootSettings() {
  const done = applySharedGlobeDefaults(APP.globe);
  if (QS.get("spin") === "0") APP.globe.spin = false;
  if (QS.get("legend") === "0") $("#legend").hidden = true;
  return done;
}
