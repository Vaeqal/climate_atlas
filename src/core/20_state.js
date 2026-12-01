const QS = new URLSearchParams(location.search);
function bootConcept(APP, name) {
  const g = APP.globe;
  if (QS.get("still") === "1") g.spin = false;
  if (QS.get("sheen") === "0") g.sheen = false;
  window.__ATLAS = {
    concept: name, ready: false,
    path: () => g.path, frames: () => g.frames,
    // page coordinates (the canvas may sit inside a panel)
    geom: () => { const G = g.geom(), b = g.canvas.getBoundingClientRect(); return { cx: G.cx + b.left, cy: G.cy + b.top, r: G.r }; },
    metric: () => APP.metric && APP.metric.id,
    profileIso: () => APP.current || null,
    select: iso => APP.select(iso, true),
    openSources: on => APP.openSources(on !== false),
    metricIds: () => METRICS.filter(m => !m.noGlobe).map(m => m.id),
    setMetric: id => APP.setMetric(id),
    render: () => { if (g._raf) { cancelAnimationFrame(g._raf); g._raf = null; } if (g.vis) g._render(); },

    globe: () => sharedGlobeReport(g),
  };
  g.ready.then(() => {
    if (QS.get("metric") && MET[QS.get("metric")]) APP.setMetric(QS.get("metric"));
    if (QS.get("country")) APP.select(QS.get("country").toUpperCase(), true);
    if (QS.get("sources") === "1") APP.openSources(true);
    // Settle with a synchronous render rather than waiting on animation frames:
    // headless Chrome under virtual time does not service rAF inside an iframe,
    // which is how the probe harness loads a concept.
    window.__ATLAS.render();
    setTimeout(() => { window.__ATLAS.render(); window.__ATLAS.ready = true; }, 60);
  }).catch(err => { window.__ATLAS.error = String(err && err.stack || err); console.error(err); });
}
