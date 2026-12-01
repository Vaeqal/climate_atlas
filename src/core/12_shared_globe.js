const GLOBE_SHARED = J("atlas-globe");
function sharedGlobeOptions(page) {
  const clash = Object.keys(page || {}).filter(k => k in GLOBE_SHARED.look || k in GLOBE_SHARED.view || k in GLOBE_SHARED.projection);
  if (clash.length) throw new Error("a page may not set shared globe settings: " + clash.join(", "));
  return Object.assign({}, GLOBE_SHARED.look, GLOBE_SHARED.view, page);
}
/* projection and picture defaults (with their URL overrides); call once the globe is ready */
function applySharedGlobeDefaults(g) {
  const pj = GLOBE_SHARED.projection, im = GLOBE_SHARED.imagery, jobs = [];
  const flag = (k, d) => QS.get(k) === null ? d : QS.get(k) === "1";
  const center = QS.get("center") && CENTER_LON[QS.get("center")] !== undefined ? QS.get("center") : pj.center;
  if (center !== g.center) g.center = center;
  if (QS.get("view") === "flat" || (QS.get("view") === null && pj.flat)) jobs.push(g.setFlat(true));
  if (flag("south", pj.southUp)) g.setSouthUp(true);
  const ocean = flag("ocean", im.ocean), reveal = flag("reveal", im.reveal);
  if (ocean || reveal) jobs.push(g.setImagery(ocean, reveal));
  return Promise.all(jobs);
}
/* what the globe on this page actually uses, for the drift guard */
function sharedGlobeReport(g) {
  const pick = keys => { const o = {}; for (const k of keys) o[k] = g.opts[k]; return o; };
  return {
    ramps: { seq: PALETTE.seq, alt: PALETTE.alt, year: PALETTE.year, div: PALETTE.div, cat: PALETTE.cat },
    look: pick(Object.keys(GLOBE_SHARED.look)), view: pick(Object.keys(GLOBE_SHARED.view)),
    projection: { flat: g.flat, center: g.center, southUp: g.flip < 0 },
    imagery: { ocean: g.imgOcean, reveal: g.imgReveal },
  };
}
