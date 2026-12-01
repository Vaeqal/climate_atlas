const D2R = Math.PI / 180;
function unitVec(lonDeg, latDeg) {
  const lo = lonDeg * D2R, la = latDeg * D2R, c = Math.cos(la);
  return [c * Math.sin(lo), Math.sin(la), c * Math.cos(lo)];
}
const PROJ_ORTHO = {
  name: "orthographic",
  /* unit-sphere vector -> (x right, y up, z toward the viewer) on the unit disc */
  glsl: `uniform vec4 uRotCS;
vec3 project(vec3 p){
 float x=p.x*uRotCS.x-p.z*uRotCS.y;float z1=p.x*uRotCS.y+p.z*uRotCS.x;
 return vec3(x,p.y*uRotCS.z-z1*uRotCS.w,p.y*uRotCS.w+z1*uRotCS.z);}`,
  setUniforms(gl, u, g) { gl.uniform4f(u.uRotCS, Math.cos(g.lon), Math.sin(g.lon), Math.cos(g.lat), Math.sin(g.lat)); },
  forward(g, x, y, z) {
    const cl = Math.cos(g.lon), sl = Math.sin(g.lon), ca = Math.cos(g.lat), sa = Math.sin(g.lat);
    const x1 = x * cl - z * sl, z1 = x * sl + z * cl;
    return [x1, y * ca - z1 * sa, y * sa + z1 * ca];
  },
  /* unit-disc point -> [lonDeg, latDeg]; points outside the disc are pulled to the limb */
  inverse(g, px, py) {
    let q = px * px + py * py; if (q > .998) { const k = Math.sqrt(.998 / q); px *= k; py *= k; q = .998; }
    const z = Math.sqrt(1 - q), ca = Math.cos(g.lat), sa = Math.sin(g.lat);
    const lat = Math.asin(Math.max(-1, Math.min(1, py * ca + z * sa))), lon = g.lon + Math.atan2(px, z * ca - py * sa);
    return [Math.atan2(Math.sin(lon), Math.cos(lon)) / D2R, lat / D2R, z];
  },
};

const PROJ_EE = {
  name: "equal-earth",
  glsl: `uniform float uLon0;uniform vec2 uFlatSize;
vec3 project(vec3 p){
 float lat=asin(clamp(p.y,-1.,1.));float l=atan(p.x,p.z)-uLon0;l=atan(sin(l),cos(l));
 float th=asin(.8660254037844386*sin(lat));float t2=th*th,t6=t2*t2*t2;
 float X=l*cos(th)/(.8660254037844386*(1.340264-3.*.081106*t2+t6*(7.*.000893+9.*.003796*t2)));
 float Y=th*(1.340264-.081106*t2+t6*(.000893+.003796*t2));
 return vec3(X/2.70663*uFlatSize.x*.5,Y/1.31737*uFlatSize.y*.5,1.);}`,
  setUniforms(gl, u, g) { gl.uniform1f(u.uLon0, CENTER_LON[g.center] * D2R); gl.uniform2f(u.uFlatSize, FLAT_W, FLAT_H); },
  forward(g, x, y, z) {
    const q = eeForward(Math.atan2(x, z), Math.asin(Math.max(-1, Math.min(1, y))), CENTER_LON[g.center] * D2R);
    return [q[0] - FLAT_W / 2, FLAT_H / 2 - q[1], 1];
  },
  /* raster px from the centre (y up) -> [lonDeg, latDeg, k]; k = a lower bound of
     raster px per radian, so a screen radius converts to a safe degree radius */
  inverse(g, px, py) {
    const ll = eeInverse(Math.max(0, Math.min(FLAT_W - 1e-6, px + FLAT_W / 2)), Math.max(0, Math.min(FLAT_H - 1e-6, FLAT_H / 2 - py)));
    if (!ll) return null;
    const lon = ll[0] + CENTER_LON[g.center] * D2R;
    return [Math.atan2(Math.sin(lon), Math.cos(lon)) / D2R, ll[1] / D2R, FLAT_W / (2 * EE.xmax) * .5];
  },
};

/* A static set of points: positions, per-point kind/count, optional member
   lists (for clusters) and a 1-degree longitude/latitude grid index (CSR). */
function PointSet(lon, lat, kind, count, members) {
  const n = lon.length; this.n = n; this.lon = lon; this.lat = lat; this.kind = kind; this.count = count; this.members = members || null;
  this.xyz = new Float64Array(n * 3);
  const cellOf = new Int32Array(n), start = new Int32Array(360 * 180 + 1);
  for (let i = 0; i < n; i++) {
    const v = unitVec(lon[i], lat[i]); this.xyz[i * 3] = v[0]; this.xyz[i * 3 + 1] = v[1]; this.xyz[i * 3 + 2] = v[2];
    const cx = ((Math.floor(lon[i] + 180) % 360) + 360) % 360, cy = Math.max(0, Math.min(179, Math.floor(lat[i] + 90)));
    cellOf[i] = cy * 360 + cx; start[cellOf[i] + 1]++;
  }
  for (let c = 0; c < 360 * 180; c++) start[c + 1] += start[c];
  const fill = start.slice(0, 360 * 180), items = new Int32Array(n);
  for (let i = 0; i < n; i++) items[fill[cellOf[i]]++] = i;
  this.start = start; this.items = items; this.vao = null; this.buf = null;
}
/* Visit every point whose grid cell lies within radDeg of (lonDeg, latDeg). */
PointSet.prototype.query = function (lonDeg, latDeg, radDeg, fn) {
  const la0 = Math.max(-90, latDeg - radDeg), la1 = Math.min(90, latDeg + radDeg);
  const r0 = Math.max(0, Math.floor(la0 + 90)), r1 = Math.min(179, Math.floor(la1 + 90));
  const cosm = Math.cos(Math.max(Math.abs(la0), Math.abs(la1)) * D2R);
  let c0 = 0, nc = 360;
  if (cosm > 1e-3 && radDeg / cosm < 179) { const hw = radDeg / cosm; c0 = Math.floor(lonDeg - hw + 180); nc = Math.min(360, Math.floor(lonDeg + hw + 180) - c0 + 1); }
  for (let r = r0; r <= r1; r++) for (let k = 0; k < nc; k++) {
    const c = r * 360 + (((c0 + k) % 360) + 360) % 360;
    for (let j = this.start[c]; j < this.start[c + 1]; j++) fn(this.items[j]);
  }
};

const PT_VS = `#version 300 es
precision highp float;
in vec3 aPos;in vec2 aInfo;
uniform vec3 uDisc;uniform vec2 uView;uniform float uDpr;uniform vec4 uSize;uniform float uState;uniform float uProbe;
flat out vec2 vInfo;flat out float vSize;flat out float vId;
PROJECT_GLSL
float digits(float n){return n<9.5?1.:n<99.5?2.:n<999.5?3.:n<9999.5?4.:5.;}
void main(){
 vec3 q=project(aPos);
 vec2 px=uDisc.xy+q.xy*uDisc.z;
 gl_Position=q.z>0.?vec4(px/uView*2.-1.,0.,1.):vec4(2.,2.,2.,1.);
 float r=aInfo.y>1.5?uSize.z+1.6*digits(aInfo.y)+1.2:(aInfo.x>.5?uSize.y+1.6:uSize.x+1.1);
 if(uState>.5)r+=8.5;
 vSize=uProbe>.5?1.:ceil(2.*r+2.)*uDpr;
 gl_PointSize=vSize;vInfo=aInfo;vId=float(gl_VertexID);
}`;
const PT_FS = `#version 300 es
precision highp float;precision highp int;
flat in vec2 vInfo;flat in float vSize;flat in float vId;
uniform float uDpr;uniform vec4 uSize;uniform float uState;uniform float uProbe;
uniform vec3 uInk;uniform vec3 uShade;uniform vec3 uAccent;uniform sampler2D uDigits;
out vec4 o;
float disc(float d,float r){return 1.-smoothstep(r-.5,r+.5,d);}
float ring(float d,float r,float w){return disc(d,r+w*.5)*(1.-disc(d,r-w*.5));}
void over(inout vec4 acc,vec3 col,float a){acc=vec4(col*a,a)+acc*(1.-a);}
float digits(float n){return n<9.5?1.:n<99.5?2.:n<999.5?3.:n<9999.5?4.:5.;}
void main(){
 if(uProbe>.5){int id=int(vId)+1;o=vec4(float(id&255)/255.,float((id>>8)&255)/255.,float((id>>16)&255)/255.,1.);return;}
 vec2 c=(gl_PointCoord-.5)*vSize/uDpr;float d=length(c);
 vec4 acc=vec4(0.);vec3 ink=uState>1.5?uAccent:uInk;float rMark;
 if(vInfo.y>1.5){
  float nd=digits(vInfo.y),rb=uSize.z+1.6*nd;
  over(acc,uShade,disc(d,rb+1.2)*.8);over(acc,ink,disc(d,rb));
  float cw=5.6,ch=8.4,tw=nd*cw;vec2 t=vec2((c.x+tw*.5)/cw,(c.y+ch*.5)/ch);
  if(t.x>=0.&&t.x<nd&&t.y>=0.&&t.y<1.){float k=floor(t.x);float dg=mod(floor(vInfo.y/pow(10.,nd-1.-k)+1e-3),10.);
   over(acc,uShade,texture(uDigits,vec2((dg+fract(t.x))/10.,t.y)).r);}
  rMark=rb;
 }else{
  rMark=uSize.x;
  if(vInfo.x>.5){over(acc,uShade,ring(d,uSize.y,3.)*.7);over(acc,ink,ring(d,uSize.y,1.15));rMark=uSize.y;}
  over(acc,uShade,disc(d,uSize.x+1.1)*.8);over(acc,ink,disc(d,uSize.x));
 }
 if(uState>.5){float rr=rMark+(uState>1.5?5.5:6.5),w=uState>1.5?1.9:1.3;
  over(acc,uShade,ring(d,rr,w+2.)*.75);over(acc,ink,ring(d,rr,w));}
 if(acc.a<.004)discard;
 o=acc;
}`;

function PointLayer(globe, records, opts) {
  const L = this; L.g = globe; L.on = true; L.arm = "A"; L.hover = null; L.selected = null; L.lastDraws = 0; L.proj = PROJ_ORTHO; L.progs = {};
  L.o = Object.assign({ dot: 1.3, ring: 4.2, badge: 5.6, pickMouse: 6, pickTouch: 14, coincide: 3, clusterPx: 17, ink: "#f6f2ea", shade: "#070a0f", accent: "#ffd27a", maxZoom: 64 }, opts || {});
  L.setRecords(records);
  if (globe.path === "webgl2") L._initGL();
}
PointLayer.prototype.setRecords = function (records) {
  const L = this, n = records.length, lon = new Float64Array(n), lat = new Float64Array(n), kind = new Uint8Array(n), count = new Uint32Array(n);
  for (let i = 0; i < n; i++) { lon[i] = records[i].lon; lat[i] = records[i].lat; kind[i] = records[i].kind === "headline_initiative" ? 1 : 0; count[i] = 1; }
  L._free(L.base); if (L.levels) L.levels.forEach(s => L._free(s));
  L.base = new PointSet(lon, lat, kind, count, null); L.levels = null; L.hover = null; L.selected = null;
};
PointLayer.prototype._free = function (s) { if (s && s.vao && this.gl) { this.gl.deleteVertexArray(s.vao); this.gl.deleteBuffer(s.buf); s.vao = s.buf = null; } };
PointLayer.prototype._initGL = function () {
  const L = this, gl = L.g.gl; L.gl = gl;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  for (const proj of [PROJ_ORTHO, PROJ_EE]) {
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, PT_VS.replace("PROJECT_GLSL", proj.glsl))); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, PT_FS));
    gl.bindAttribLocation(p, 0, "aPos"); gl.bindAttribLocation(p, 1, "aInfo");
    gl.transformFeedbackVaryings(p, ["gl_Position"], gl.INTERLEAVED_ATTRIBS);   // read back by the position probe only
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (const n of ["uRotCS", "uLon0", "uFlatSize", "uDisc", "uView", "uDpr", "uSize", "uState", "uProbe", "uInk", "uShade", "uAccent", "uDigits"]) u[n] = gl.getUniformLocation(p, n);
    L.progs[proj.name] = { prog: p, u };
  }
  L.prog = L.progs[L.proj.name].prog; L.u = L.progs[L.proj.name].u;
  // digit strip for the count badges: drawn once, sampled in the fragment shader
  const c = document.createElement("canvas"); c.width = 240; c.height = 36; const x = c.getContext("2d");
  x.fillStyle = "#000"; x.fillRect(0, 0, 240, 36); x.fillStyle = "#fff"; x.font = "700 33px 'Segoe UI',system-ui,Arial,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  for (let d = 0; d < 10; d++) x.fillText(String(d), d * 24 + 12, 19.5);
  L.digits = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, L.digits);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  L.pointSizeRange = Array.from(gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE));
  L._static();
};
PointLayer.prototype._static = function () {
  const L = this, gl = L.gl, o = L.o;
  for (const { prog, u } of Object.values(L.progs)) {
    gl.useProgram(prog);
    gl.uniform4f(u.uSize, o.dot, o.ring, o.badge, 0); gl.uniform1i(u.uDigits, 2); gl.uniform1f(u.uProbe, 0);
    gl.uniform3fv(u.uInk, rgbF(o.ink)); gl.uniform3fv(u.uShade, rgbF(o.shade)); gl.uniform3fv(u.uAccent, rgbF(o.accent));
  }
  gl.useProgram(L.g.prog);
};

PointLayer.prototype.setProjection = function (name) {
  const L = this; L.proj = name === "ee" ? PROJ_EE : PROJ_ORTHO;
  if (L.progs[L.proj.name]) { L.prog = L.progs[L.proj.name].prog; L.u = L.progs[L.proj.name].u; }
  L.hover = null; L.g.draw();
};
/* One static buffer per point set, created the first time the set is drawn. */
PointLayer.prototype._gpu = function (s) {
  if (s.vao) return s.vao;
  const gl = this.gl, a = new Float32Array(s.n * 5);
  for (let i = 0; i < s.n; i++) { a[i * 5] = s.xyz[i * 3]; a[i * 5 + 1] = s.xyz[i * 3 + 1]; a[i * 5 + 2] = s.xyz[i * 3 + 2]; a[i * 5 + 3] = s.kind[i]; a[i * 5 + 4] = s.count[i]; }
  s.vao = gl.createVertexArray(); gl.bindVertexArray(s.vao);
  s.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, s.buf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  return s.vao;
};
/* The set being shown: every record (arm A), or the cluster level for the
   current zoom (arm B). */
PointLayer.prototype.set = function () {
  if (this.arm !== "B") return this.base;
  if (!this.levels || Math.abs(this.g.fit().r / this._lvR - 1) > .12) this._buildLevels();
  // the level whose cluster radius matches the screen scale (on the flat map: its equatorial scale)
  return this.levels[this.levelFor(this.g.pxPerRad ? this.g.pxPerRad() / this.g.fit().r : this.g.zoom)];
};
PointLayer.prototype.levelFor = function (zoom) { return Math.max(0, Math.min(this.levels.length - 1, Math.floor(2 * Math.log2(zoom / .7) + 1e-9))); };
PointLayer.prototype.levelZoom = function (k) { return .7 * Math.pow(2, k / 2); };
PointLayer.prototype._view = function (G, dpr) {
  const L = this, gl = L.gl, u = L.u, c = L.g.canvas;

  L.proj.setUniforms(gl, u, L.g);
  gl.uniform3f(u.uDisc, G.cx * dpr, c.height - G.cy * dpr, G.r * dpr * (L.g.flip || 1)); gl.uniform2f(u.uView, c.width, c.height); gl.uniform1f(u.uDpr, dpr);
};

PointLayer.prototype.draw = function (G, dpr) {
  const L = this; L.lastDraws = 0; if (!L.base.n || (!L.on && L.selected === null)) return;
  const gl = L.gl, u = L.u, s = L.set();
  gl.useProgram(L.prog); L._view(G, dpr); gl.uniform1f(u.uState, 0);
  if (!L.on) { gl.bindVertexArray(L._gpu(L.base)); gl.uniform1f(u.uState, 2); gl.drawArrays(gl.POINTS, L.selected, 1); L.lastDraws = 1; gl.bindVertexArray(null); return; }
  gl.bindVertexArray(L._gpu(s)); gl.drawArrays(gl.POINTS, 0, s.n); L.lastDraws = 1;
  if (L.selected !== null) { gl.bindVertexArray(L._gpu(L.base)); gl.uniform1f(u.uState, 2); gl.drawArrays(gl.POINTS, L.selected, 1); L.lastDraws++; }
  if (L.hover) { gl.bindVertexArray(L._gpu(L.hover.set)); gl.uniform1f(u.uState, 1); gl.drawArrays(gl.POINTS, L.hover.idx, 1); L.lastDraws++; }
  gl.bindVertexArray(null);
};
/* Canvas2D path (no WebGL2): the same marks, drawn on the overlay. This one
   does loop over the set; it only runs where the globe itself is already the
   slow per-pixel fallback, and only when the view changes. */
PointLayer.prototype.draw2d = function (G, dpr) {
  const L = this, ov = L.g.overlay; if (!ov || (!L.on && L.selected === null)) return; const x = ov.getContext("2d"), o = L.o, s = L.set();
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const mark = (set, i, state) => {
    const q = L.proj.forward(L.g, set.xyz[i * 3], set.xyz[i * 3 + 1], set.xyz[i * 3 + 2]); if (q[2] <= 0) return;
    const F = L.g.flip || 1, X = G.cx + q[0] * G.r * F, Y = G.cy - q[1] * G.r * F, ink = state === 2 ? o.accent : o.ink; let r = o.dot;
    if (set.count[i] > 1) { r = o.badge + 1.6 * String(set.count[i]).length; x.beginPath(); x.arc(X, Y, r + 1.2, 0, 7); x.fillStyle = o.shade; x.fill(); x.beginPath(); x.arc(X, Y, r, 0, 7); x.fillStyle = ink; x.fill(); x.fillStyle = o.shade; x.font = "700 9px 'Segoe UI',system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(set.count[i]), X, Y + .5); }
    else { if (set.kind[i]) { r = o.ring; x.beginPath(); x.arc(X, Y, r, 0, 7); x.lineWidth = 3; x.strokeStyle = o.shade; x.stroke(); x.lineWidth = 1.15; x.strokeStyle = ink; x.stroke(); } x.beginPath(); x.arc(X, Y, o.dot + 1.1, 0, 7); x.fillStyle = o.shade; x.fill(); x.beginPath(); x.arc(X, Y, o.dot, 0, 7); x.fillStyle = ink; x.fill(); }
    if (state) { x.beginPath(); x.arc(X, Y, r + (state === 2 ? 5.5 : 6.5), 0, 7); x.lineWidth = 3.2; x.strokeStyle = o.shade; x.stroke(); x.lineWidth = state === 2 ? 1.9 : 1.3; x.strokeStyle = ink; x.stroke(); }
  };
  if (!L.on) { mark(L.base, L.selected, 2); return; }
  for (let i = 0; i < s.n; i++) mark(s, i, 0);
  if (L.selected !== null) mark(L.base, L.selected, 2);
  if (L.hover) mark(L.hover.set, L.hover.idx, 1);
};
/* Screen position (CSS px in the canvas) of one point of a set; vis = on the near side. */
PointLayer.prototype.screen = function (set, i) {
  const G = this.g.geom(), F = this.g.flip || 1, q = this.proj.forward(this.g, set.xyz[i * 3], set.xyz[i * 3 + 1], set.xyz[i * 3 + 2]);
  return { x: G.cx + q[0] * G.r * F, y: G.cy - q[1] * G.r * F, vis: q[2] > 0 };
};
/* Every near-side point of `set` within `rad` CSS px of (sx, sy), nearest first.
   The index narrows the search to a few grid cells; only those candidates are
   projected. */
PointLayer.prototype.within = function (set, sx, sy, rad) {
  const L = this, g = L.g, G = g.geom(), F = g.flip || 1, px = (sx - G.cx) / G.r * F, py = -(sy - G.cy) / G.r * F;
  if (L.proj === PROJ_ORTHO && Math.hypot(px, py) > 1 + rad / G.r) return [];
  const c = L.proj.inverse(g, px, py); if (!c) return [];
  const radDeg = Math.min(180, 1.5 * rad / (G.r * Math.max(.1, c[2])) / D2R + 1e-6), out = [];
  set.query(c[0], c[1], radDeg, i => {
    const q = L.proj.forward(g, set.xyz[i * 3], set.xyz[i * 3 + 1], set.xyz[i * 3 + 2]); if (q[2] <= 0) return;
    const X = G.cx + q[0] * G.r * F, Y = G.cy - q[1] * G.r * F, d = Math.hypot(X - sx, Y - sy);
    if (d <= rad) out.push({ i, d, x: X, y: Y });
  });
  out.sort((a, b) => a.d - b.d || a.i - b.i);
  return out;
};
PointLayer.prototype.pick = function (sx, sy, pointerType) {
  const L = this, rad = (pointerType === "touch" || pointerType === "pen") ? L.o.pickTouch : L.o.pickMouse, set = L.set();
  const hits = L.within(set, sx, sy, rad); if (!hits.length) return null;
  const h = hits[0];
  // records that cannot be told apart from the nearest one at this view
  const same = hits.filter(k => Math.hypot(k.x - h.x, k.y - h.y) <= L.o.coincide).map(k => k.i);
  return { set, idx: h.i, d: h.d, x: h.x, y: h.y, inReach: hits.map(k => k.i), same };
};
PointLayer.prototype.membersOf = function (set, idx) { return set.members ? set.members[idx] : [idx]; };
PointLayer.prototype.setHover = function (pt) {
  const L = this, a = L.hover;
  if ((!a && !pt) || (a && pt && a.set === pt.set && a.idx === pt.idx)) return;
  L.hover = pt ? { set: pt.set, idx: pt.idx } : null; L.g.draw();
};
PointLayer.prototype.setHoverRecord = function (i) { this.setHover(i === null || i === undefined ? null : { set: this.base, idx: i }); };
PointLayer.prototype.setSelected = function (i) { this.selected = (i === null || i === undefined) ? null : i; this.g.draw(); };
PointLayer.prototype.setArm = function (arm) { this.arm = arm === "B" ? "B" : "A"; this.hover = null; this.g.draw(); };
/* Records within `km` of record i (great-circle), nearest first. */
PointLayer.prototype.near = function (i, km) {
  const b = this.base, out = [], x = b.xyz[i * 3], y = b.xyz[i * 3 + 1], z = b.xyz[i * 3 + 2];
  b.query(b.lon[i], b.lat[i], km / 111.19 * 1.01, j => {
    if (j === i) return;
    const dot = Math.max(-1, Math.min(1, x * b.xyz[j * 3] + y * b.xyz[j * 3 + 1] + z * b.xyz[j * 3 + 2])), d = Math.acos(dot) * 6371.0088;
    if (d <= km) out.push({ i: j, km: d });
  });
  out.sort((a, c) => a.km - c.km || a.i - c.i); return out;
};

/* ---------------------------------------------------------------- arm B
   Count badges. Clusters are computed ONCE (not per frame) for a fixed ladder
   of zoom levels, deepest first, each level merging the one below it: points
   closer than `clusterPx` on screen at that level's zoom share a badge. A
   frame then draws the ready-made buffer of the level that matches the zoom. */
PointLayer.prototype._buildLevels = function () {
  const L = this, b = L.base, R0 = L.g.fit().r, K = Math.floor(2 * Math.log2(L.o.maxZoom / .7) + 1e-9);
  if (L.levels) L.levels.forEach(s => L._free(s));
  let cur = []; for (let i = 0; i < b.n; i++) cur.push({ x: b.xyz[i * 3], y: b.xyz[i * 3 + 1], z: b.xyz[i * 3 + 2], n: 1, kind: b.kind[i], m: [i] });
  const levels = new Array(K + 1);
  for (let k = K; k >= 0; k--) {
    const th = L.o.clusterPx / (R0 * L.levelZoom(k)), M = Math.ceil(2 / th) + 2, grid = new Map(), key = (ix, iy, iz) => ix + M * (iy + M * iz);
    const cell = c => [Math.floor((c.x + 1) / th), Math.floor((c.y + 1) / th), Math.floor((c.z + 1) / th)];
    cur.forEach((c, j) => { const q = cell(c), kk = key(q[0], q[1], q[2]); let a = grid.get(kk); if (!a) grid.set(kk, a = []); a.push(j); });
    const used = new Uint8Array(cur.length), next = [];
    for (let j = 0; j < cur.length; j++) {
      if (used[j]) continue; used[j] = 1; const c = cur[j], q = cell(c), grp = [c];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const a = grid.get(key(q[0] + dx, q[1] + dy, q[2] + dz)); if (!a) continue;
        for (const t of a) { if (used[t]) continue; const e = cur[t]; if (Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z) <= th) { used[t] = 1; grp.push(e); } }
      }
      if (grp.length === 1) { next.push(c); continue; }
      let X = 0, Y = 0, Z = 0, n = 0, m = []; for (const e of grp) { X += e.x * e.n; Y += e.y * e.n; Z += e.z * e.n; n += e.n; m = m.concat(e.m); }
      const len = Math.hypot(X, Y, Z) || 1; m.sort((p, r) => p - r);
      next.push({ x: X / len, y: Y / len, z: Z / len, n, kind: 0, m });
    }
    cur = next;
    const lon = new Float64Array(cur.length), lat = new Float64Array(cur.length), kind = new Uint8Array(cur.length), count = new Uint32Array(cur.length), owner = new Int32Array(b.n);
    cur.forEach((c, j) => { lon[j] = Math.atan2(c.x, c.z) / D2R; lat[j] = Math.asin(Math.max(-1, Math.min(1, c.y))) / D2R; kind[j] = c.n === 1 ? c.kind : 0; count[j] = c.n; for (const r of c.m) owner[r] = j; });
    const s = new PointSet(lon, lat, kind, count, cur.map(c => c.m)); s.owner = owner; s.level = k; levels[k] = s;
  }
  L.levels = levels; L._lvR = R0; L.hover = null;
};
/* The zoom at which a badge first breaks apart, or null if its records never
   separate (then the column lists them). */
PointLayer.prototype.splitZoom = function (set, idx) {
  const m = set.members[idx];
  for (let k = set.level + 1; k < this.levels.length; k++) { const s = this.levels[k]; if (s.count[s.owner[m[0]]] < m.length) return Math.min(this.o.maxZoom, this.levelZoom(k) * 1.02); }
  return null;
};

/* The vertex shader's own output for every record (transform feedback):
   [clipX, clipY, clipZ, clipW] per record; a far-side record reports clipX = 2. */
PointLayer.prototype.probeClip = function () {
  const L = this, gl = L.gl, b = L.base, G = L.g.geom(), dpr = L.g.dpr, out = new Float32Array(b.n * 4);
  gl.useProgram(L.prog); L._view(G, dpr); gl.uniform1f(L.u.uState, 0);
  const tf = gl.createTransformFeedback(), buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, out.byteLength, gl.STREAM_READ); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  gl.bindVertexArray(L._gpu(b));
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buf);
  gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, b.n); gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.getBufferSubData(gl.ARRAY_BUFFER, 0, out); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  gl.deleteBuffer(buf); gl.deleteTransformFeedback(tf); gl.useProgram(L.g.prog);
  return out;
};
/* Draw every record as ONE pixel carrying its index, read the frame back, and
   list the lit pixels as [x, yFromTop, recordIndex] in device pixels. */
PointLayer.prototype.probePixels = function () {
  const L = this, gl = L.gl, b = L.base, c = L.g.canvas, G = L.g.geom(), dpr = L.g.dpr, W = c.width, H = c.height, px = new Uint8Array(W * H * 4), out = [];
  gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(L.prog); L._view(G, dpr); gl.uniform1f(L.u.uState, 0); gl.uniform1f(L.u.uProbe, 1);
  gl.bindVertexArray(L._gpu(b)); gl.drawArrays(gl.POINTS, 0, b.n); gl.bindVertexArray(null);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.uniform1f(L.u.uProbe, 0); gl.enable(gl.BLEND); gl.useProgram(L.g.prog);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (y * W + x) * 4; if (px[j + 3]) out.push(x, H - 1 - y, px[j] + 256 * px[j + 1] + 65536 * px[j + 2] - 1); }
  L.g._render();
  return out;
};

/* Turn and zoom to a longitude/latitude (degrees). */
Globe.prototype.flyToLL = function (lonDeg, latDeg, instant, zoom) {
  if (this.flat) return this._panToLL(lonDeg, latDeg, instant, zoom);
  const g = this, tl = lonDeg * D2R, tt = Math.max(-1.3, Math.min(1.3, latDeg * D2R)), z1 = zoom ? Math.max(.7, Math.min(g.opts.maxZoom || 6, zoom)) : g.zoom;
  let dl = tl - g.lon; dl = Math.atan2(Math.sin(dl), Math.cos(dl));
  const done = () => { if (g.onView) g.onView(); };
  if (instant || matchMedia("(prefers-reduced-motion: reduce)").matches) { g.lon = tl; g.lat = tt; g.zoom = z1; done(); g.draw(); return; }
  const l0 = g.lon, a0 = g.lat, z0 = g.zoom, t0 = performance.now(), dur = 600;
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; g.lon = l0 + dl * e; g.lat = a0 + (tt - a0) * e; g.zoom = z0 * Math.pow(z1 / z0, e); done(); g.draw(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
};

Globe.prototype._panToLL = function (lonDeg, latDeg, instant, zoom) {
  const g = this, f = g.fit(), z1 = zoom ? Math.max(.7, Math.min(g.opts.maxZoom || 6, zoom)) : g.zoom;
  const q = eeForward(lonDeg * D2R, latDeg * D2R, CENTER_LON[g.center] * D2R);
  const target = z => { const r = g.flatScale0() * z; return [-(q[0] - FLAT_W / 2) * r * g.flip, -(q[1] - FLAT_H / 2) * r * g.flip]; };
  const done = () => { g._clampPan(); if (g.onView) g.onView(); g.draw(); };
  if (instant || matchMedia("(prefers-reduced-motion: reduce)").matches) { g.zoom = z1; g.pan = target(z1); done(); return; }
  const p0 = g.pan.slice(), z0 = g.zoom, t0 = performance.now(), dur = 500;
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, z = z0 * Math.pow(z1 / z0, e), t = target(z1), p1 = [p0[0] * z / z0, p0[1] * z / z0];
    g.zoom = z; g.pan = [p1[0] + (t[0] * z / z1 - p1[0]) * e, p1[1] + (t[1] * z / z1 - p1[1]) * e]; done(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
};
