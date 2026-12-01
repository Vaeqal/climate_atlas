const CCT = {
  base: "https://climatechangetracker.org",
  chart: "yearly-greenhouse-gas-emissions-CO2-equivalent",
  title: "Greenhouse gas emissions in CO₂ equivalent, yearly",
  query: "?theme=dark&shadow=false&br=false",

  placed: "22 October 2026", placedLater: "29 October 2026",
  first: ["POL", "DEU", "USA", "IND", "BRA", "KEN", "IDN"],
  terms: "https://climatechangetracker.org/terms-of-service",
  height: 400,          // px: CCT's own embedding snippet uses height:400px, width:100%
  probeMs: 8000, frameMs: 15000,

  slug: {
    POL: "poland", DEU: "germany", USA: "united-states-of-america", IND: "india", BRA: "brazil", KEN: "kenya",
    IDN: "indonesia", AFG: "afghanistan", AGO: "angola", ALB: "albania", ARE: "united-arab-emirates",
    ARG: "argentina", ARM: "armenia", ATG: "antigua-and-barbuda", AUS: "australia", AUT: "austria",
    AZE: "azerbaijan", BDI: "burundi", BEL: "belgium", BEN: "benin", BFA: "burkina-faso", BGD: "bangladesh",
    BGR: "bulgaria", BHR: "bahrain", BHS: "bahamas", BIH: "bosnia-and-herzegovina", BLR: "belarus", BLZ: "belize",
    BOL: "plurinational-state-of-bolivia", BRB: "barbados", BRN: "brunei-darussalam", BTN: "bhutan", BWA: "botswana",
    CAF: "central-african-republic", CAN: "canada", CHE: "switzerland", CHL: "chile", CHN: "china",
    CIV: "cote-d-ivoire", CMR: "cameroon", COD: "democratic-republic-of-the-congo", COG: "congo",
    COK: "cook-islands", COL: "colombia", COM: "comoros", CPV: "cabo-verde", CRI: "costa-rica", CUB: "cuba",
    CYP: "cyprus", CZE: "czechia", DJI: "djibouti", DMA: "dominica", DNK: "denmark", DOM: "dominican-republic",
    DZA: "algeria", ECU: "ecuador", EGY: "egypt", ERI: "eritrea", ESP: "spain", EST: "estonia", ETH: "ethiopia",
    FIN: "finland", FJI: "fiji", FRA: "france", GAB: "gabon",
    GBR: "united-kingdom-of-great-britain-and-northern-ireland", GEO: "georgia", GHA: "ghana", GIN: "guinea",
    GMB: "gambia", GNB: "guinea-bissau", GNQ: "equatorial-guinea", GRC: "greece", GRD: "grenada", GTM: "guatemala",
    GUY: "guyana", HKG: "china-hong-kong-special-administrative-region", HND: "honduras", HRV: "croatia",
    HTI: "haiti", HUN: "hungary", IRL: "ireland", IRN: "islamic-republic-of-iran", IRQ: "iraq", ISL: "iceland",
    ISR: "israel", ITA: "italy", JAM: "jamaica", JOR: "jordan", JPN: "japan", KAZ: "kazakhstan", KGZ: "kyrgyzstan",
    KHM: "cambodia", KIR: "kiribati", KNA: "saint-kitts-and-nevis", KOR: "republic-of-korea", KWT: "kuwait",
    LAO: "lao-people-s-democratic-republic", LBN: "lebanon", LBR: "liberia", LBY: "libya", LCA: "saint-lucia",
    LIE: "liechtenstein", LKA: "sri-lanka", LSO: "lesotho", LTU: "lithuania", LUX: "luxembourg", LVA: "latvia",
    MAC: "china-macao-special-administrative-region", MAR: "morocco", MDA: "republic-of-moldova", MDG: "madagascar",
    MDV: "maldives", MEX: "mexico", MKD: "north-macedonia", MLI: "mali", MLT: "malta", MMR: "myanmar",
    MNE: "montenegro", MNG: "mongolia", MOZ: "mozambique", MRT: "mauritania", MUS: "mauritius", MWI: "malawi",
    MYS: "malaysia", NAM: "namibia", NER: "niger", NGA: "nigeria", NIC: "nicaragua", NIU: "niue",
    NLD: "kingdom-of-the-netherlands", NOR: "norway", NPL: "nepal", NRU: "nauru", NZL: "new-zealand", OMN: "oman",
    PAK: "pakistan", PAN: "panama", PER: "peru", PHL: "philippines", PNG: "papua-new-guinea",
    PRK: "democratic-people-s-republic-of-korea", PRT: "portugal", PRY: "paraguay", QAT: "qatar", ROU: "romania",
    RUS: "russian-federation", RWA: "rwanda", SAU: "saudi-arabia", SDN: "sudan", SEN: "senegal", SGP: "singapore",
    SLB: "solomon-islands", SLE: "sierra-leone", SLV: "el-salvador", SOM: "somalia", SRB: "serbia",
    SSD: "south-sudan", STP: "sao-tome-and-principe", SUR: "suriname", SVK: "slovakia", SVN: "slovenia",
    SWE: "sweden", SWZ: "eswatini", SYC: "seychelles", SYR: "syrian-arab-republic", TCD: "chad", TGO: "togo",
    THA: "thailand", TJK: "tajikistan", TKM: "turkmenistan", TLS: "timor-leste", TON: "tonga",
    TTO: "trinidad-and-tobago", TUN: "tunisia", TUR: "turkiye", TZA: "united-republic-of-tanzania", UGA: "uganda",
    UKR: "ukraine", URY: "uruguay", UZB: "uzbekistan", VCT: "saint-vincent-and-the-grenadines",
    VEN: "bolivarian-republic-of-venezuela", VNM: "viet-nam", VUT: "vanuatu", WSM: "samoa", YEM: "yemen",
    ZAF: "south-africa", ZMB: "zambia", ZWE: "zimbabwe",
  },
  open: {},             // iso -> true while the reader has the block open (kept across re-renders of the profile)
  log: [],              // probe surface: one record per load attempt (window.__CCT)
};
function cctUrls(iso) {
  const page = `${CCT.base}/nations/greenhouse-gas-emissions/${CCT.slug[iso]}`;
  return { page, chart: `${page}/${CCT.chart}`, embed: `${CCT.base}/embedding/nations/greenhouse-gas-emissions/${CCT.slug[iso]}/${CCT.chart}${CCT.query}` };
}
function cctHTML(iso) {
  if (!CCT.slug[iso]) return "";
  const u = cctUrls(iso);
  return `<h2>Climate Change Tracker<small data-role="meta">external chart · loads when opened</small></h2>` +
    `<details class="cct" data-cct="${iso}"${CCT.open[iso] ? " open" : ""}><summary>Emissions chart from Climate Change Tracker</summary>` +
    `<div class="cct-slot" data-cct-slot></div>` +
    `<p class="cct-credit" data-role="meta">Chart: <a href="${esc(u.chart)}" target="_blank" rel="noopener">${esc(CCT.title)}</a>, ClimateChangeTracker.org (Data for Action Foundation), ` +
    `<a href="${esc(CCT.terms)}" target="_blank" rel="noopener">CC BY</a>, embedded unchanged on ${CCT.first.includes(iso) ? CCT.placed : CCT.placedLater}. ` +
    `<a class="cct-full" href="${esc(u.page)}" target="_blank" rel="noopener">Full country page ↗</a></p></details>`;
}
function cctFallback(iso, why) {
  return `<div class="cct-fb" data-cct-fallback="${esc(why)}"><a href="${esc(cctUrls(iso).chart)}" target="_blank" rel="noopener">Open on Climate Change Tracker ↗</a>` +
    `<span>${why === "offline" ? "You are offline; the chart lives on climatechangetracker.org."
      : why === "file" ? "This copy of the atlas is opened as a file, and Climate Change Tracker's charts show only inside a web page."
      : "The chart could not be loaded here (offline, blocked or too slow)."}</span></div>`;
}
function wireCct(root, iso) {
  const d = root.querySelector("details.cct"); if (!d) return;
  d.addEventListener("toggle", () => { CCT.open[iso] = d.open; if (d.open) cctLoad(d, iso); else cctUnload(d); });
  if (d.open) cctLoad(d, iso);
}
function cctUnload(d) {
  const slot = d.querySelector("[data-cct-slot]"); if (!slot) return;
  slot.innerHTML = ""; slot.className = "cct-slot"; slot.style.height = "";
}
function cctLoad(d, iso) {
  const slot = d.querySelector("[data-cct-slot]"), u = cctUrls(iso), t0 = performance.now();
  const rec = { iso, t0, mode: null, probe_ms: null, load_ms: null, why: null, online: navigator.onLine };
  CCT.log.push(rec);
  const token = rec.t0; slot.dataset.token = token;
  const live = () => slot.isConnected && slot.dataset.token === String(token) && d.open;
  const fail = why => { if (!live()) return; rec.mode = "fallback"; rec.why = why; slot.className = "cct-slot fb"; slot.innerHTML = cctFallback(iso, why); };
  // known offline, or a page opened as a file: no reserved box, no request; the block opens straight to the link.
  // A file page can never show the chart, online or not: CCT's `frame-ancestors *` admits only web pages as
  // the frame's parent, so Chrome refuses the frame (ERR_BLOCKED_BY_RESPONSE) and would leave a grey error box.
  const known = navigator.onLine === false ? "offline" : location.protocol === "file:" ? "file" : null;
  if (known) {
    rec.mode = "fallback"; rec.why = known; slot.className = "cct-slot fb compact"; slot.style.height = ""; slot.innerHTML = cctFallback(iso, known);
    return;
  }
  slot.className = "cct-slot wait"; slot.style.height = CCT.height + "px";
  slot.innerHTML = `<div class="cct-wait">Loading the chart from climatechangetracker.org…</div>`;
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const pt = setTimeout(() => ctl && ctl.abort(), CCT.probeMs);
  fetch(u.embed, { method: "HEAD", mode: "no-cors", cache: "no-store", credentials: "omit", signal: ctl ? ctl.signal : undefined })
    .then(() => {
      clearTimeout(pt); if (!live()) return;
      rec.probe_ms = Math.round(performance.now() - t0);
      const f = document.createElement("iframe");
      f.src = u.embed; f.title = `${CCT.title}: ${NAMES[iso] || iso} (Climate Change Tracker)`;
      f.loading = "eager"; f.referrerPolicy = "strict-origin-when-cross-origin";
      f.setAttribute("scrolling", "no"); f.setAttribute("frameborder", "0");
      const ft = setTimeout(() => { if (live() && rec.mode !== "frame") { f.remove(); fail("timeout"); } }, CCT.frameMs);
      f.onload = () => { clearTimeout(ft); if (!live()) return; rec.mode = "frame"; rec.load_ms = Math.round(performance.now() - t0); slot.className = "cct-slot on"; const w = slot.querySelector(".cct-wait"); if (w) w.remove(); };
      f.onerror = () => { clearTimeout(ft); f.remove(); fail("error"); };
      slot.appendChild(f);
    })
    .catch(() => { clearTimeout(pt); fail(navigator.onLine === false ? "offline" : "unreachable"); });
}
window.__CCT = { log: CCT.log, slugs: () => Object.assign({}, CCT.slug), urls: iso => cctUrls(iso), height: CCT.height };
