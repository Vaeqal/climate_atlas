/* Legacy layer registry and facet helpers. */
const OLD = (function () {
  const DATA = ATL;

const UNSPECIFIED="#9aae9f";

const NO_QUALIFYING="#4a525b";

const NO_NET_ZERO="#b0524a";

const WHEEL=["#4d8ce0","#d24ec9","#e6bf3d","#38c5e0","#d1732e","#7b5cff","#8fbf5a","#a0959f"];

const LICENCE={
 climate_watch:"Climate Watch net-zero (WRI) · CC BY 4.0",
 edgar:"EDGAR 2025 GHG (JRC) · CC BY 4.0",
 ember:"Ember electricity · CC BY 4.0",
 owid:"OWID population · CC BY 4.0"
};

function c08(code){return C08.countries[code]||null}

const GHOST_CODES=["ANT","EUU","GIB","SCG"];

const ALL_CODES=Object.keys(DATA.layers.target).filter(c=>!GHOST_CODES.includes(c));

const N_COUNTRIES=ALL_CODES.length;

const countWhere=test=>ALL_CODES.filter(code=>test(c08(code))).length;

function catLayer(spec){
 /* Colour assignment is by the vocabulary's own sorted order, published in the
    legend note. It is an index into a wheel, never a rank. */
 const vocab=spec.vocab,colors={};
 vocab.forEach((v,i)=>{colors[v]=spec.colors&&spec.colors[v]?spec.colors[v]:WHEEL[i%WHEEL.length]});
 const counts={};let missing=0;
 for(const code of ALL_CODES){const v=spec.value(code);if(v===null||v===undefined)missing++;else counts[v]=(counts[v]||0)+1}
 return Object.assign({},spec,{kind:"cat",colors,counts,missing,
  colorFor(code){const v=spec.value(code);return v===null||v===undefined?null:(colors[v]||WHEEL[WHEEL.length-1])}})
}

function rampLayer(spec){
 const counts={};let missing=0;
 for(const code of ALL_CODES){const v=spec.value(code);if(v===null||v===undefined)missing++;else{const k=spec.bucket(v);counts[k]=(counts[k]||0)+1}}
 return Object.assign({},spec,{kind:"ramp",counts,missing,
  colorFor(code){const v=spec.value(code);if(v===null||v===undefined)return null;const b=spec.bucket(v);return typeof b==="string"?b:spec.colors[b]}})
}

function covValue(c,field){if(!c)return null;const i=C08.cov_fields.indexOf(field),k=c.cov[i];return k===undefined||k===-1?null:C08.vocab[field][k]}

function covField(field,label,caveatNoun){
 const vocab=C08.vocab[field]||[];
 return catLayer({id:"c08_cov_"+field.replace("nz_",""),group:"Commitment · coverage",label,licence:["climate_watch"],
  note:"Verbatim Climate Watch "+field+" scope indicator. Swatches are assigned in the source vocabulary's alphabetical order and carry no ranking; a broader scope is not drawn as a better one.",
  caveat:caveatNoun,vocab,value:code=>covValue(c08(code),field)})
}

const LAYER_LIST=[
 catLayer({id:"c08_combined",group:"Commitment · combined",label:"Combined state",licence:["climate_watch"],
  note:"the current extract combined_state. Three distinct states, no ordering: a recorded long-horizon target, a recorded goal with no usable year, and no record at all. Since the current extract removed the interim arm, no country can be target+pledge.",

  caveat:countWhere(c=>!c||c.cs==="no-data")+" of "+N_COUNTRIES+" countries have no record in this extract",
  vocab:["target-only","unknown"],
  colors:{"target-only":"#4d8ce0",unknown:UNSPECIFIED},
  value:code=>{const c=c08(code);if(!c||c.cs==="no-data")return null;return c.cs}}),
 catLayer({id:"c08_target_state",group:"Commitment · long-horizon target",label:"Record state",licence:["climate_watch"],
  note:"long_horizon_target.state, rendered as recorded / recorded-without-usable-year / no record.",
  caveat:countWhere(c=>!c||c.lhs==="no_data")+" of "+N_COUNTRIES+" countries carry no long-horizon record",
  vocab:["present","unknown_target"],
  colors:{present:"#4d8ce0",unknown_target:UNSPECIFIED},
  value:code=>{const c=c08(code);if(!c||c.lhs==="no_data")return null;return c.lhs}}),
 rampLayer({id:"c08_target_year",group:"Commitment · long-horizon target",label:"Target year",licence:["climate_watch"],
  note:"long_horizon_target.target_year_numeric. A ramp over time, not a ranking of ambition: an earlier year is drawn earlier, not better. Countries whose recorded goal has no usable year keep their own flat colour rather than being placed on the ramp.",
  caveat:"a target year is a declaration, never a measured outcome",
  colors:["#2e9d5e","#7cc487","#c3d391","#ecd9a1"],ticks:["≤2040","2050","2060",">2060"],
  legendExtra:[[UNSPECIFIED,"goal recorded, year unusable"]],
   plainNumber:true,sentinel:{unknown:"goal recorded, year unusable"},
  scaleName:"fixed year cuts (2040/2050/2060)",edges:[2040,2050,2060],
  /* A recorded goal whose year the source does not state as a usable number
     belongs in the "year unusable" bucket, never in the no-record hatch: the
     record exists, the year does not. */
  value:code=>{const c=c08(code);if(!c||c.lhs==="no_data")return null;return c.y===null?"unknown":c.y},
  bucket:v=>v==="unknown"?UNSPECIFIED:(v<=2040?0:v<=2050?1:v<=2060?2:3)}),
 catLayer({id:"c08_legal",group:"Commitment · long-horizon target",label:"Legal instrument",licence:["climate_watch"],
  note:"long_horizon_target.legal_status, the primary instrument head from the source's nz_status field. These are KINDS OF INSTRUMENT, not degrees of commitment: the atlas does not rank law above policy above pledge, and the swatches follow the vocabulary's alphabetical order to make that explicit.",
  caveat:"an instrument type is not a measure of ambition",
  vocab:["In Law","In Policy Document","In Political Pledge"],
  colors:{"In Law":"#7b5cff","In Policy Document":"#38c5e0","In Political Pledge":"#d1732e"},
  value:code=>{const c=c08(code);return c&&c.legal?c.legal:null}}),
 catLayer({id:"c08_achieved",group:"Commitment · long-horizon target",label:"Reported already achieved",licence:["climate_watch"],
  note:"long_horizon_target.already_achieved — whether the SOURCE reports the target as achieved. This is a self-reported claim carried verbatim; the atlas neither verifies nor contradicts it.",
  caveat:"self-reported by the source, not verified here",
  vocab:["reported achieved","not reported achieved"],
  colors:{"reported achieved":"#d24ec9","not reported achieved":"#4d8ce0"},
  value:code=>{const c=c08(code);if(!c||c.lhs==="no_data")return null;return c.ach?"reported achieved":"not reported achieved"}}),
 catLayer({id:"c08_coverage",group:"Commitment · coverage",label:"Coverage record",licence:["climate_watch"],
  note:"coverage.state — whether the source publishes scope indicators for this country at all. Exactly the drawable countries in the Climate Watch slice.",
  caveat:countWhere(c=>!!c&&c.cov_state==="present")+" of "+N_COUNTRIES+" countries have any scope record",
  vocab:["present"],colors:{present:"#4d8ce0"},
  value:code=>{const c=c08(code);return c&&c.cov_state==="present"?"present":null}}),
 covField("nz_ghg","Gases covered","gas scope is recorded verbatim, including “unclear”"),
 covField("nz_sec","Sectors covered","the source's own casing is preserved, not normalised"),
 covField("nz_ship","Shipping & aviation","most records state the scope is unclear"),
 covField("nz_offset","International offsets","most records state the scope is unclear"),
 covField("nz_separate_net_gross","Net vs gross","net-only is the source's most common record"),
 catLayer({id:"c08_interim",group:"Commitment · other components",label:"Interim pledge",licence:[],
  note:"interim_pledge.state. Unavailable for every one of the "+N_COUNTRIES+" countries: the current extract removed the accepted-atlas interim arm because its values carried a retired source's lineage, and no licence-clean replacement is authorized.",
  caveat:"this component has no authorized source at all",
  absentLabel:"unavailable — no authorized source for any country",
  vocab:[],value:()=>null}),
 catLayer({id:"c08_recency",group:"Commitment · other components",label:"Record dating",licence:["climate_watch"],
  note:"recency. Every record in this extract shares one retrieval time ("+C08.retrieved_at+"); what differs is whether the source dates its own instruments. The verbatim status string is on each country card.",
  caveat:"one retrieval snapshot; instrument dates come from the source",
  vocab:["instrument dating recorded"],colors:{"instrument dating recorded":"#4d8ce0"},
  value:code=>{const c=c08(code);return c&&c.stat!==null?"instrument dating recorded":null}}),
 rampLayer({id:"target_net_zero",group:"Commitments · accepted atlas",label:"Net-zero family",licence:["climate_watch"],
  note:"Only Net zero, carbon/climate/GHG neutral, zero-carbon and carbon/net-negative types. Sooner target years read stronger on the ramp; a country with no such target is drawn no-record, not scored.",
  caveat:"declarations only; no progress is implied",
  colors:["#2e9d5e","#7cc487","#c3d391","#ecd9a1"],ticks:["≤2040","2050","2060",">2060"],
  legendExtra:[[NO_NET_ZERO,"no net-zero-family target"],[UNSPECIFIED,"target, year unspecified"]],
   plainNumber:true,sentinel:{no_year:"target, year unspecified",no_target:"no net-zero-family target"},
  scaleName:"fixed year cuts (≤2040/2050/2060)",edges:[2040,2050,2060],
  value:code=>{const r=DATA.classifications.net_zero[code];if(r)return Number(r.target_year)||"no_year";const f=DATA.layers.target[code];return f?"no_target":null},
  bucket:v=>v==="no_year"?UNSPECIFIED:v==="no_target"?NO_NET_ZERO:(v<=2040?0:v<=2050?1:v<=2060?2:3)}),
 rampLayer({id:"target_reduction",group:"Commitments · accepted atlas",label:"Reduction pledges",licence:["climate_watch"],
  note:"Separate from net-zero declarations; no progress claim is implied. Pledge nearness is not pledge strength. the current extract retired this arm, so it is empty in the current extract.",
  caveat:"retired arm: no reduction pledge survives the current extract",
  colors:["#f5e0a3","#d7ad55","#b87837","#7e4328"],ticks:["≤2030","2035","2050",">2050"],
  legendExtra:[[NO_QUALIFYING,"no reduction-type pledge"],[UNSPECIFIED,"pledge, year unspecified"]],
   plainNumber:true,sentinel:{no_year:"pledge, year unspecified",no_pledge:"no reduction-type pledge"},
  scaleName:"fixed year cuts (≤2030/2035/2050)",edges:[2030,2035,2050],
  value:code=>{const r=DATA.classifications.reduction[code];if(r)return Number(r.target_year)||"no_year";const f=DATA.layers.target[code];return f?"no_pledge":null},
  bucket:v=>v==="no_year"?UNSPECIFIED:v==="no_pledge"?NO_QUALIFYING:(v<=2030?0:v<=2035?1:v<=2050?2:3)}),
 rampLayer({id:"emissions",group:"Emissions",label:"Total GHG",licence:["edgar"],
  note:"EDGAR territorial GHG, excluding LULUCF. MtCO₂e, 2024.",
  caveat:"territorial accounting, excluding LULUCF",
  unit:"MtCO₂e",
  colors:["#f2edba","#e4cb7a","#d5a053","#c86e3d","#b63a2f","#8f1024"],ticks:["<1","10","100","1k","10k",">10k"],
  scaleName:"decade bins (1/10/100/1000/10k)",edges:[1,10,100,1000,10000],
  value:code=>{const r=DATA.layers.emissions[code];return r&&r.emissions_mtco2e!==""?Number(r.emissions_mtco2e):null},
  bucket:v=>v<1?0:v<10?1:v<100?2:v<1000?3:v<10000?4:5}),
 rampLayer({id:"emissions_per_capita",group:"Emissions",label:"GHG per capita",licence:["edgar","owid"],
  note:"EDGAR 2024 total divided by OWID 2024 population; recomputable derived view. Tonnes per capita.",
  caveat:"a derived ratio of two separately sourced series",
  unit:"t CO₂e/person",
  scaleName:"fixed cuts (1/3/7/15)",edges:[1,3,7,15],
  colors:["#f2edba","#e0c26a","#cd8a44","#c04432","#8f1024"],ticks:["<1","3","7","15",">15"],
  value:code=>{const r=DATA.per_capita[code];return r?Number(r.tonnes_per_capita):null},
  bucket:v=>v<1?0:v<3?1:v<7?2:v<15?3:4}),
 rampLayer({id:"electricity",group:"Energy",label:"Clean electricity",licence:["ember"],
  note:"Clean electricity share · latest available through 2024. Observation year is shown per country; Australia is explicitly flagged as 2006.",
  caveat:"latest available year differs by country",
  unit:"%",
  scaleName:"fixed 20-point bins",edges:[20,40,60,80],
  colors:["#5a331e","#79542c","#8d7638","#6d9d43","#2fc464"],ticks:["0","20","40","60","80","100%"],
  value:code=>{const r=DATA.layers.electricity[code];return r&&r.clean_share_pct!==""?Number(r.clean_share_pct):null},
  bucket:v=>v<=20?0:v<=40?1:v<=60?2:v<=80?3:4})
];

const C23_FACETS = ["normalisation", "time_basis", "scope", "accounting"];

const C23_FACET_INDEX = {normalisation: 0, time_basis: 1, scope: 2, accounting: 3};

const C23_STATE = {};

function c23Quantity(id) {
  return C23.registry.find(q => q.id === id) || null;
}

function c23Cell(quantity, seriesId) {
  return quantity.cells.find(c => c.series === seriesId) || null;
}

function c23Active(quantity) {
  return c23Cell(quantity, C23_STATE[quantity.id] || quantity.canonical) || c23Cell(quantity, quantity.canonical);
}

function c23FacetValues(quantity, facet) {
  const seen = [];
  for (const cell of quantity.cells) {
    const value = cell.facets[C23_FACET_INDEX[facet]];
    if (!seen.includes(value)) seen.push(value);
  }
  return seen;
}

function c23Producers(quantity) {
  const seen = [];
  for (const cell of quantity.cells) {
    if (cell.offered && !seen.includes(cell.producer)) seen.push(cell.producer);
  }
  return seen;
}

function c23Choose(quantity, facet, value) {
  const active = c23Active(quantity);
  const wanted = active.facets.slice();
  if (facet === "producer") {
    const exact = quantity.cells.find(c => c.producer === value &&
      c.facets.join("|") === wanted.join("|"));
    const fallback = quantity.cells.find(c => c.producer === value);
    return exact || fallback;
  }
  wanted[C23_FACET_INDEX[facet]] = value;
  const exact = quantity.cells.find(c => c.producer === active.producer &&
    c.facets.join("|") === wanted.join("|"));
  if (exact) return exact;
  const anyProducer = quantity.cells.find(c => c.facets.join("|") === wanted.join("|"));
  if (anyProducer) return anyProducer;
  return quantity.cells.find(c => c.facets[C23_FACET_INDEX[facet]] === value) || active;
}

  const legacy = LAYER_LIST.slice();
  const LAYERS = {}; legacy.forEach(l => LAYERS[l.id] = l);
  const _COL_BY_VAL = {"c08_cov_ship": {"International Shipping Not Included, International Aviation Included": "#a9d4f5", "International Shipping and Aviation Included": "#4d8ce0", "International Shipping and Aviation Not Included": "#f2c879", "Unclear or Undecided": "#8b939c"}, "c08_cov_ghg": {"All GHGs Covered": "#4d8ce0", "Partial GHG Coverage": "#a9d4f5", "Unclear or Undecided": "#8b939c"}, "c08_cov_sec": {"All Sectors": "#4d8ce0", "All sectors": "#4d8ce0", "Electricity production sector only": "#a9d4f5", "Unclear or Undecided": "#8b939c"}, "c08_cov_offset": {"International Offsets Included": "#4d8ce0", "International Offsets Not Included": "#f2c879", "Not stated, although Japan will “lead international rule making and creating appropriate framework for using market based mechanisms”": "#c8ccd4", "Unclear or Undecided": "#8b939c"}, "c08_cov_separate_net_gross": {"Net Target Only": "#4d8ce0", "Separate Net and Gross Targets": "#a9d4f5", "Unclear or Undecided": "#8b939c"}, "c08_achieved": {"reported achieved": "#4d8ce0", "not reported achieved": "#f2c879"}, "c08_combined": {"target-only": "#4d8ce0", "unknown": "#8b939c"}};
  const _COL_SUB = {"target_net_zero": {"#2e9d5e": "#1f8a4c", "#7cc487": "#5fb878", "#c3d391": "#a7d99a", "#ecd9a1": "#e3f2bf", "#b0524a": "#6b747e", "#9aae9f": "#a7b0ba"}};
  const _NOTES = {"c08_combined": "Whether a country has a recorded net-zero target with a year, a target without a stated year, or no record in Climate Watch.", "c08_target_year": "Recorded net-zero target year in Climate Watch. Targets without a stated year are shown in grey.", "c08_legal": "Legal form of the net-zero target as recorded in Climate Watch (law, policy document, or political pledge).", "c08_achieved": "Whether Climate Watch records the country's target as already achieved (self-reported).", "c08_coverage": "Whether Climate Watch publishes scope details for the country's net-zero target.", "c08_cov_ghg": "Greenhouse gases covered by the country's net-zero target (Climate Watch).", "c08_cov_sec": "Economic sectors covered by the country's net-zero target (Climate Watch).", "c08_cov_ship": "Whether international shipping and aviation are included in the net-zero target (Climate Watch).", "c08_cov_offset": "Whether international carbon offsets are included in the net-zero target (Climate Watch).", "c08_cov_separate_net_gross": "Whether the net-zero target sets separate net and gross reduction targets (Climate Watch).", "c08_interim": "Interim pledge records are not included in this atlas because no licence-cleared source is available.", "c08_recency": "Whether Climate Watch records a date for the country's net-zero instrument.", "target_net_zero": "Target year for net-zero, carbon-neutral, climate-neutral, or net-negative declarations (Climate Watch).", "target_reduction": "Reduction-only pledges are not included in this extract."};
  const _VOCAB = {"c08_cov_ship": {"International Shipping Not Included, International Aviation Included": "Aviation in, shipping out", "International Shipping and Aviation Included": "Shipping and aviation in", "International Shipping and Aviation Not Included": "Neither in", "Unclear or Undecided": "Unclear or undecided"}};
  for (const id in _COL_BY_VAL) { const sp = LAYERS[id]; if (sp && sp.colors) Object.assign(sp.colors, _COL_BY_VAL[id]); }
  for (const id in _NOTES) { const sp = LAYERS[id]; if (sp) { sp.note = _NOTES[id]; sp.caveat = ""; } }
  for (const id in _VOCAB) { const sp = LAYERS[id]; if (sp) sp.vocabLabels = _VOCAB[id]; }
  for (const id in _COL_SUB) { const sp = LAYERS[id]; if (sp) sp.colorSub = _COL_SUB[id]; }
  const ORDER = legacy.map(l => l.id).concat(C23.registry.map(q => q.id));
  return { LAYERS, ORDER, LICENCE, UNSPECIFIED, ALL_CODES, N_COUNTRIES, C23_STATE, C23_FACETS, C23_FACET_INDEX,
    c23Quantity, c23Cell, c23Active, c23FacetValues, c23Producers, c23Choose };
})();
