const IDS = {}; for (const [code, id] of Object.entries(ATL.renderer.codebook)) IDS[code] = id;
const CODE_OF = []; for (const [code, id] of Object.entries(IDS)) CODE_OF[id] = code;
const MARKER_LIST = C14.markers.filter(m => IDS[m.code] !== undefined);

function decodeSurface(dataUrl, w, h) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, w, h).data, ids = new Uint16Array(w * h);
      for (let i = 0, j = 0; i < d.length; i += 4, j++) ids[j] = d[i] + 256 * d[i + 1];
      res({ ids, w, h });
    };
    img.onerror = rej; img.src = dataUrl;
  });
}
function sampleSurf(s, lon, lat) {
  const x = Math.floor((((lon + Math.PI) / (2 * Math.PI)) % 1 + 1) % 1 * s.w);
  const y = Math.max(0, Math.min(s.h - 1, Math.floor((Math.PI / 2 - lat) / Math.PI * s.h)));
  return s.ids[y * s.w + x];
}

const GLOBE_VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const GLOBE_FS = `#version 300 es
precision highp float;precision highp int;
uniform sampler2D uIds;uniform sampler2D uPal;
uniform vec2 uTex;uniform vec3 uDisc;uniform vec2 uRot;uniform float uDpr;
uniform int uSel;uniform int uHover;uniform float uSheen;
uniform vec3 uOceanA;uniform vec3 uOceanB;uniform vec3 uHatchA;uniform vec3 uHatchB;uniform vec3 uNoLayer;
uniform vec3 uSheenCol;uniform vec4 uSheenGeom;uniform vec3 uSelCol;uniform float uBorder;uniform float uDim;
uniform float uFlip;uniform float uFlat;uniform sampler2D uFlatIds;uniform vec2 uFlatSize;uniform float uLon0;
uniform sampler2D uImg;uniform float uImgOcean;uniform float uImgReveal;
out vec4 o;
const float PI=3.141592653589793;
vec2 geo(vec2 l){float q=dot(l,l);float z=sqrt(max(0.,1.-q));
 float sinLat=l.y*cos(uRot.y)+z*sin(uRot.y);float lat=asin(clamp(sinLat,-1.,1.));
 float dl=atan(l.x,z*cos(uRot.y)-l.y*sin(uRot.y));return vec2(uRot.x+dl,lat);}
int idAt(vec2 l){if(dot(l,l)>1.)return 0;vec2 g=geo(l);
 int tx=clamp(int(floor(fract((g.x+PI)/(2.*PI))*uTex.x)),0,int(uTex.x)-1);
 int ty=clamp(int(floor((PI*.5-g.y)/PI*uTex.y)),0,int(uTex.y)-1);
 vec4 t=texelFetch(uIds,ivec2(tx,ty),0);return int(t.r*255.+.5)+256*int(t.g*255.+.5);}
vec3 ink(int id,vec2 frag){vec4 c=texelFetch(uPal,ivec2(id,0),0);
 if(c.a<.2)return uNoLayer;
 if(c.a<.7){float m=mod(floor((frag.x+frag.y)/(3.*uDpr)),2.);return m<1.?uHatchA:uHatchB;}
 return c.rgb;}

vec3 imageryLL(float lon,float lat){return texture(uImg,vec2((lon+PI)/(2.*PI),(PI*.5-lat)/PI)).rgb;}
bool isHatch(int id){float a=texelFetch(uPal,ivec2(id,0),0).a;return a>=.2&&a<.7;}

int flatId(vec2 uv){if(uv.x<0.||uv.y<0.||uv.x>=uFlatSize.x||uv.y>=uFlatSize.y)return 0;
 vec4 t=texelFetch(uFlatIds,ivec2(floor(uv)),0);return int(t.r*255.+.5)+256*int(t.g*255.+.5);}
vec3 eeInverse(vec2 uv){
 float Y=1.31737*(1.-2.*uv.y/uFlatSize.y),X=2.70663*(2.*uv.x/uFlatSize.x-1.),th=Y/1.340264;
 for(int k=0;k<6;k++){float t2=th*th,t6=t2*t2*t2;
  th-=(th*(1.340264-.081106*t2+t6*(.000893+.003796*t2))-Y)/(1.340264-3.*.081106*t2+7.*.000893*t6+9.*.003796*t6*t2);}
 float sl=sin(th)/.8660254037844386;if(abs(sl)>1.)return vec3(0.);
 float t2=th*th,t6=t2*t2*t2,lon=X*.8660254037844386*(1.340264-3.*.081106*t2+t6*(7.*.000893+9.*.003796*t2))/cos(th);
 if(abs(lon)>PI)return vec3(0.);
 return vec3(lon,asin(sl),1.);}
void flatMain(vec2 frag){
 vec2 s=(frag-uDisc.xy)/uDisc.z*uFlip;                       // raster px from the map centre, y up
 vec2 uv=vec2(s.x+uFlatSize.x*.5,uFlatSize.y*.5-s.y);        // raster coordinates, y down
 vec3 ll=eeInverse(uv);if(ll.z<.5){o=vec4(0.);return;}
 int id=flatId(uv);vec3 c;
 if(id==0)c=uImgOcean>.5?imageryLL(ll.x+uLon0,ll.y)*.62:mix(uOceanB,uOceanA,.72);
 else{
  c=ink(id,frag);
  if(uImgReveal>.5&&isHatch(id))c=imageryLL(ll.x+uLon0,ll.y);
  float px=uDpr/uDisc.z;
  int ix=flatId(uv+vec2(px,0.)),iy=flatId(uv+vec2(0.,px));
  bool edge=(ix!=id)||(iy!=id);
  if(id==uHover)c=mix(c,vec3(1.),.18);
  if(uSel>0&&id!=uSel)c=mix(c,c*.55+uOceanB*.25,uDim);
  if(edge)c*=uBorder;
  if(uSel>0&&(id==uSel||ix==uSel||iy==uSel)&&edge)c=uSelCol;
 }
 o=vec4(c,1.);}
void main(){
 vec2 frag=gl_FragCoord.xy;float R=uDisc.z;
 if(uFlat>.5){flatMain(frag);return;}
 vec2 l=(frag-uDisc.xy)/R*uFlip;float d=length(l);
 if(d>1.){
  // outside the disc: only a very thin falloff of the sheen colour (a few px)
  float w=uSheenGeom.w*uDpr/R;float a=uSheen*uSheenGeom.z*(1.-smoothstep(1.,1.+w,d));
  o=vec4(uSheenCol*a,a);return;}
 float z=sqrt(max(0.,1.-d*d));
 int id=idAt(l);
 vec3 c;
 if(id==0){c=uImgOcean>.5?imageryLL(geo(l).x,geo(l).y)*.62*(.80+.20*z):mix(uOceanB,uOceanA,pow(z,.6));}
 else{
  c=ink(id,frag);
  if(uImgReveal>.5&&isHatch(id)){vec2 gg=geo(l);c=imageryLL(gg.x,gg.y);}
  float px=1./R*uDpr;
  int ix=idAt(l+vec2(px,0.)),iy=idAt(l+vec2(0.,px));
  bool edge=(ix!=id)||(iy!=id);
  if(id==uHover)c=mix(c,vec3(1.),.18);
  if(uSel>0&&id!=uSel)c=mix(c,c*.55+uOceanB*.25,uDim);
  if(edge)c*=uBorder;
  if(uSel>0&&(id==uSel||ix==uSel||iy==uSel)&&edge)c=uSelCol;
  c*=.80+.20*z;  // gentle limb darkening on land
 }
 // rim sheen: a fresnel-shaped brightening confined to the outer band of the disc
 float f=pow(1.-z,uSheenGeom.x)*uSheenGeom.y;
 float band=smoothstep(1.-uSheenGeom.w*2.5*uDpr/R,1.,d);
 c+=uSheen*uSheenCol*(f*.65+band*f*.9);
 // anti-aliased disc edge
 float aa=1.-smoothstep(1.-1.2*uDpr/R,1.,d);
 o=vec4(c*aa,aa);
}`;

function Globe(canvas, overlay, opts) {
  const g = this;
  g.canvas = canvas; g.overlay = overlay; g.opts = opts;
  g.lon = (opts.lon0 || 10) * Math.PI / 180; g.lat = (opts.lat0 || 18) * Math.PI / 180; g.zoom = 1;
  g.sel = null; g.hover = null; g.colors = {}; g.sheen = opts.sheen !== false; g.dim = opts.dim || 0;
  g.onPick = null; g.onHover = null; g.spin = !!opts.spin; g.frames = 0; g.path = null;

  g.flat = false; g.flip = 1; g.center = "greenwich"; g.pan = [0, 0]; g.imgOcean = false; g.imgReveal = false; g.imgState = "idle"; g._flatS = {};
  g.fit = opts.fit || (() => { const w = canvas.clientWidth, h = canvas.clientHeight; return { cx: w / 2, cy: h / 2, r: Math.min(w, h) * 0.44 }; });
  g.ready = Promise.all([
    decodeSurface(ATL.renderer.surfaces.visible_land_equirect, ...ATL.renderer.dimensions.equirect),
    decodeSurface(ATL.renderer.surfaces.ownership_equirect, ...ATL.renderer.dimensions.equirect),
  ]).then(([vis, own]) => { g.vis = vis; g.own = own; g._init(); g._bind(); g.draw(); return g; });
}
Globe.prototype._init = function () {
  const g = this, force2d = /[?&]force2d=1/.test(location.search);
  const gl = force2d ? null : g.canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true });
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, GLOBE_VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, GLOBE_FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = (unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const idt = tex(0), rgba = new Uint8Array(g.vis.w * g.vis.h * 4);
    for (let i = 0; i < g.vis.ids.length; i++) { rgba[i * 4] = g.vis.ids[i] & 255; rgba[i * 4 + 1] = g.vis.ids[i] >> 8; rgba[i * 4 + 3] = 255; }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, g.vis.w, g.vis.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    g.palTex = tex(1);
    const u = {}; for (const n of ["uIds", "uPal", "uTex", "uDisc", "uRot", "uDpr", "uSel", "uHover", "uSheen", "uOceanA", "uOceanB", "uHatchA", "uHatchB", "uNoLayer", "uSheenCol", "uSheenGeom", "uSelCol", "uBorder", "uDim",
      "uFlip", "uFlat", "uFlatIds", "uFlatSize", "uLon0", "uImg", "uImgOcean", "uImgReveal"]) u[n] = gl.getUniformLocation(p, n);
    gl.uniform1i(u.uIds, 0); gl.uniform1i(u.uPal, 1); gl.uniform2f(u.uTex, g.vis.w, g.vis.h);
    gl.uniform1i(u.uImg, 3); gl.uniform1i(u.uFlatIds, 4);   // units 2 (point digits), 3 (imagery), 4 (flat ids)
    g.tex = tex;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    g.gl = gl; g.u = u; g.prog = p; g.path = "webgl2";
  } else { g.ctx2d = g.canvas.getContext("2d"); g.path = "canvas2d"; }
};
Globe.prototype.geom = function () {
  const f = this.fit();
  if (this.flat) { const s = this.flatScale0() * this.zoom; return { cx: f.cx + this.pan[0], cy: f.cy + this.pan[1], r: s, flat: true }; }
  return { cx: f.cx, cy: f.cy, r: f.r * this.zoom };
};
Globe.prototype.setColors = function (colors) { this.colors = colors; this._palDirty = true; this.draw(); };
Globe.prototype.setSelected = function (iso) { this.sel = iso; this.draw(); };
Globe.prototype._palette = function () {
  const pal = new Uint8Array(1024 * 4), o = this.opts;
  for (let id = 1; id < 1024; id++) {
    const code = CODE_OF[id]; if (!code) continue;
    const c = this.colors[code];
    if (c === undefined) { pal.set([0, 0, 0, 0], id * 4); continue; }           // not in this layer's universe
    if (c === "absent") { pal.set([0, 0, 0, 128], id * 4); continue; }          // no record → hatch
    pal.set([c[0], c[1], c[2], 255], id * 4);
  }
  return pal;
};
Globe.prototype.resize = function () {
  const dpr = Math.min(2, window.devicePixelRatio || 1), c = this.canvas;
  const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  if (this.overlay && (this.overlay.width !== w || this.overlay.height !== h)) { this.overlay.width = w; this.overlay.height = h; }
  this.dpr = dpr;
};
Globe.prototype.draw = function () {
  if (!this.vis) return; if (this._raf) return;
  this._raf = requestAnimationFrame(() => { this._raf = null; this._render(); });
};
const rgbF = h => hex2rgb(h).map(x => x / 255);
Globe.prototype._render = function () {
  const g = this, o = g.opts; g.resize();
  // keep the rotation in (-pi, pi]: it reaches the shaders as a 32-bit float
  if (Math.abs(g.lon) > Math.PI) g.lon = Math.atan2(Math.sin(g.lon), Math.cos(g.lon));
  const G = g.geom(), dpr = g.dpr;
  if (g.path === "webgl2") {
    const gl = g.gl, u = g.u; gl.useProgram(g.prog);
    if (g._palDirty !== false) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, g.palTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, g._palette()); g._palDirty = false; }
    gl.viewport(0, 0, g.canvas.width, g.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3f(u.uDisc, G.cx * dpr, g.canvas.height - G.cy * dpr, G.r * dpr);
    gl.uniform2f(u.uRot, g.lon, g.lat); gl.uniform1f(u.uDpr, dpr);
    gl.uniform1i(u.uSel, g.sel ? (IDS[g.sel] || 0) : 0); gl.uniform1i(u.uHover, g.hover ? (IDS[g.hover] || 0) : 0);
    gl.uniform1f(u.uSheen, g.sheen ? 1 : 0); gl.uniform1f(u.uDim, g.dim);
    gl.uniform3fv(u.uOceanA, rgbF(o.oceanA)); gl.uniform3fv(u.uOceanB, rgbF(o.oceanB));
    gl.uniform3fv(u.uHatchA, rgbF(o.hatchA)); gl.uniform3fv(u.uHatchB, rgbF(o.hatchB)); gl.uniform3fv(u.uNoLayer, rgbF(o.noLayer || o.hatchB));
    gl.uniform3fv(u.uSheenCol, rgbF(o.sheenCol)); gl.uniform4f(u.uSheenGeom, o.sheenPow || 3, o.sheenGain || .35, o.haloGain || .10, o.haloPx || 3);
    gl.uniform3fv(u.uSelCol, rgbF(o.selCol)); gl.uniform1f(u.uBorder, o.border || .55);
    const fs = g.flat ? g._flatS[g.center] : null, flatOn = !!(fs && fs.tex);
    gl.uniform1f(u.uFlip, g.flip); gl.uniform1f(u.uFlat, flatOn ? 1 : 0); gl.uniform1f(u.uLon0, CENTER_LON[g.center] * Math.PI / 180);
    gl.uniform2f(u.uFlatSize, FLAT_W, FLAT_H);
    if (flatOn) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, fs.tex); }
    const img = g.imgState === "ready";
    gl.uniform1f(u.uImgOcean, img && g.imgOcean ? 1 : 0); gl.uniform1f(u.uImgReveal, img && g.imgReveal ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    if (!g.flat || flatOn) gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (g.points) g.points.draw(G, dpr);
  } else g._render2d(G, dpr);
  g._markers(G, dpr);
  if (g.points && g.path !== "webgl2") g.points.draw2d(G, dpr);
  g.frames++;
  if (g.spin && !g.flat && !g.sel && !g._drag && !g._over && !g.hold) { g.lon += 0.0016; g.draw(); }
};
/* Canvas2D path: the same image, computed per pixel at half resolution. */
Globe.prototype._render2d = function (G, dpr) {
  const g = this, o = g.opts, x = g.ctx2d, W = g.canvas.width, H = g.canvas.height, R = G.r * dpr, cx = G.cx * dpr, cy = G.cy * dpr;
  x.clearRect(0, 0, W, H);
  const s = 2, size = Math.ceil((2 * R + 16) / s), img = x.createImageData(size, size), d = img.data;
  const oA = hex2rgb(o.oceanA), oB = hex2rgb(o.oceanB), hA = hex2rgb(o.hatchA), hB = hex2rgb(o.hatchB), sc = hex2rgb(o.sheenCol), selC = hex2rgb(o.selCol), nl = hex2rgb(o.noLayer || o.hatchB);
  const cl = Math.cos(g.lat), sl = Math.sin(g.lat), sel = g.sel, F = g.flip;
  if (g.flat) return g._render2dFlat(G, dpr, x, W, H, { oA, oB, hA, hB, selC, nl });
  const idAt = (lx, ly) => { lx *= F; ly *= F; const q = lx * lx + ly * ly; if (q > 1) return 0; const z = Math.sqrt(1 - q); const lat = Math.asin(Math.max(-1, Math.min(1, ly * cl + z * sl))); const lon = g.lon + Math.atan2(lx, z * cl - ly * sl); return sampleSurf(g.vis, lon, lat); };
  const x0 = cx - R - 8, y0 = cy - R - 8;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const sx = x0 + px * s + s / 2, sy = y0 + py * s + s / 2, lx = (sx - cx) / R, ly = -(sy - cy) / R, dd = Math.hypot(lx, ly), j = (py * size + px) * 4;
    if (dd > 1) { const w = (o.haloPx || 3) * dpr / R, a = g.sheen ? (o.haloGain || .1) * (1 - Math.min(1, Math.max(0, (dd - 1) / w))) : 0; d[j] = sc[0] * a; d[j + 1] = sc[1] * a; d[j + 2] = sc[2] * a; d[j + 3] = 255 * a; continue; }
    const z = Math.sqrt(1 - dd * dd), id = idAt(lx, ly); let c;
    if (!id) { const t = Math.pow(z, .6); c = [oB[0] + (oA[0] - oB[0]) * t, oB[1] + (oA[1] - oB[1]) * t, oB[2] + (oA[2] - oB[2]) * t]; }
    else {
      const code = CODE_OF[id], v = g.colors[code];
      c = v === undefined ? nl.slice() : v === "absent" ? ((Math.floor((sx + sy) / (3 * dpr)) % 2) ? hB.slice() : hA.slice()) : v.slice();
      const ix = idAt(lx + s / R, ly), iy = idAt(lx, ly + s / R), edge = ix !== id || iy !== id;
      if (sel && code !== sel) c = c.map((k, i) => k + ((k * .55 + oB[i] * .25) - k) * g.dim);
      if (edge) c = c.map(k => k * (o.border || .55));
      if (sel && edge && (code === sel || CODE_OF[ix] === sel || CODE_OF[iy] === sel)) c = selC.slice();
      c = c.map(k => k * (.8 + .2 * z));
    }
    if (g.sheen) { const f = Math.pow(1 - z, o.sheenPow || 3) * (o.sheenGain || .35), band = Math.min(1, Math.max(0, (dd - (1 - (o.haloPx || 3) * 2.5 * dpr / R)) / ((o.haloPx || 3) * 2.5 * dpr / R))); c = c.map((k, i) => k + sc[i] * (f * .65 + band * f * .9)); }
    d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255;
  }
  const t = document.createElement("canvas"); t.width = size; t.height = size; t.getContext("2d").putImageData(img, 0, 0);
  x.imageSmoothingEnabled = true; x.save(); x.beginPath(); x.arc(cx, cy, R + 8 * dpr, 0, Math.PI * 2); x.clip(); x.drawImage(t, x0, y0, size * s, size * s); x.restore();
};
/* Canvas2D flat map (no WebGL2): the same raster lookup at half resolution. */
Globe.prototype._render2dFlat = function (G, dpr, x, W, H, c0) {
  const g = this, o = g.opts, fs = g._flatS[g.center]; x.clearRect(0, 0, W, H); if (!fs || !fs.vis) return;
  const s = 2, R = G.r * dpr, cx = G.cx * dpr, cy = G.cy * dpr, F = g.flip, w = Math.ceil(W / s), h = Math.ceil(H / s), img = x.createImageData(w, h), d = img.data;
  const at = (u, v) => (u < 0 || v < 0 || u >= FLAT_W || v >= FLAT_H) ? 0 : fs.vis.ids[Math.floor(v) * FLAT_W + Math.floor(u)];
  const ocean = c0.oB.map((k, i) => k + (c0.oA[i] - k) * .72), step = s / R;
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const sx = px * s + s / 2, sy = py * s + s / 2, u = (sx - cx) / R * F + FLAT_W / 2, v = (sy - cy) / R * F + FLAT_H / 2;
    if (!eeInverse(u, v)) continue;
    const id = at(u, v), j = (py * w + px) * 4; let c;
    if (!id) c = ocean;
    else {
      const code = CODE_OF[id], val = g.colors[code];
      c = val === undefined ? c0.nl.slice() : val === "absent" ? ((Math.floor((sx + sy) / (3 * dpr)) % 2) ? c0.hB.slice() : c0.hA.slice()) : val.slice();
      const ix = at(u + step, v), iy = at(u, v + step), edge = ix !== id || iy !== id;
      if (g.sel && code !== g.sel) c = c.map((k, i) => k + ((k * .55 + c0.oB[i] * .25) - k) * g.dim);
      if (edge) c = c.map(k => k * (o.border || .55));
      if (g.sel && edge && (code === g.sel || CODE_OF[ix] === g.sel || CODE_OF[iy] === g.sel)) c = c0.selC.slice();
    }
    d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255;
  }
  const t = document.createElement("canvas"); t.width = w; t.height = h; t.getContext("2d").putImageData(img, 0, 0);
  x.imageSmoothingEnabled = false; x.drawImage(t, 0, 0, w * s, h * s);
};
Globe.prototype.project = function (lonDeg, latDeg) {
  if (this.flat) { const G = this.geom(), q = eeForward(lonDeg * D2R_G, latDeg * D2R_G, CENTER_LON[this.center] * D2R_G); return { x: G.cx + (q[0] - FLAT_W / 2) * G.r * this.flip, y: G.cy + (q[1] - FLAT_H / 2) * G.r * this.flip, vis: true }; }
  const G = this.geom(), lon = lonDeg * Math.PI / 180, lat = latDeg * Math.PI / 180, dl = lon - this.lon;
  const cosc = Math.sin(this.lat) * Math.sin(lat) + Math.cos(this.lat) * Math.cos(lat) * Math.cos(dl);
  const x = Math.cos(lat) * Math.sin(dl), y = Math.cos(this.lat) * Math.sin(lat) - Math.sin(this.lat) * Math.cos(lat) * Math.cos(dl);
  return { x: G.cx + x * G.r * this.flip, y: G.cy - y * G.r * this.flip, vis: cosc > 0.05 };
};

Globe.prototype._markers = function (G, dpr) {
  const ov = this.overlay; if (!ov) return; const x = ov.getContext("2d"), o = this.opts;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, ov.width, ov.height); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  this._mk = [];

  const G2 = this.flat ? this.geom() : null;
  for (const m of MARKER_LIST) {
    let p;
    if (G2) { const fp = m.flat_px && m.flat_px[this.center]; if (!fp) continue; p = { x: G2.cx + (fp[0] - FLAT_W / 2) * G2.r * this.flip, y: G2.cy + (fp[1] - FLAT_H / 2) * G2.r * this.flip, vis: true }; }
    else p = this.project(m.centroid_lon_deg, m.centroid_lat_deg);
    if (!p.vis) continue;
    const c = this.colors[m.code]; if (c === undefined) continue;
    const isSel = this.sel === m.code, r = isSel ? 6.5 : 4.2;
    x.beginPath(); x.arc(p.x, p.y, r + 1.6, 0, Math.PI * 2); x.fillStyle = o.markerShell || "rgba(0,0,0,.6)"; x.fill();
    x.beginPath(); x.arc(p.x, p.y, r, 0, Math.PI * 2);
    if (c === "absent") { x.strokeStyle = o.hatchA; x.lineWidth = 1.4; x.stroke(); }
    else { x.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; x.fill(); }
    if (isSel) { x.beginPath(); x.arc(p.x, p.y, r + 3.5, 0, Math.PI * 2); x.strokeStyle = o.selCol; x.lineWidth = 1.6; x.stroke(); }
    this._mk.push({ code: m.code, x: p.x, y: p.y });
  }
};
/* Screen point (CSS px in the canvas) -> {lon, lat} in radians, or null outside the disc. */
Globe.prototype.invert = function (sx, sy) {
  if (this.flat) { const G = this.geom(), u = (sx - G.cx) / G.r * this.flip + FLAT_W / 2, v = (sy - G.cy) / G.r * this.flip + FLAT_H / 2, ll = eeInverse(u, v); return ll ? { lon: ll[0] + CENTER_LON[this.center] * D2R_G, lat: ll[1] } : null; }
  const G = this.geom(), lx = (sx - G.cx) / G.r * this.flip, ly = -(sy - G.cy) / G.r * this.flip, q = lx * lx + ly * ly; if (q > 1) return null;
  const z = Math.sqrt(1 - q), cl = Math.cos(this.lat), sl = Math.sin(this.lat);
  return { lat: Math.asin(Math.max(-1, Math.min(1, ly * cl + z * sl))), lon: this.lon + Math.atan2(lx, z * cl - ly * sl) };
};
Globe.prototype.pick = function (sx, sy) {
  for (const m of (this._mk || [])) if (Math.hypot(m.x - sx, m.y - sy) <= 8) return m.code;
  if (this.flat) {

    const fs = this._flatS[this.center], G = this.geom(); if (!fs || !fs.own) return null;
    const u = Math.floor((sx - G.cx) / G.r * this.flip + FLAT_W / 2), v = Math.floor((sy - G.cy) / G.r * this.flip + FLAT_H / 2);
    if (u < 0 || v < 0 || u >= FLAT_W || v >= FLAT_H) return null;
    const id = fs.own.ids[v * FLAT_W + u]; return id ? (CODE_OF[id] || null) : null;
  }
  const p = this.invert(sx, sy); if (!p) return null;
  const id = sampleSurf(this.own, p.lon, p.lat); return id ? (CODE_OF[id] || null) : null;
};
/* Zoom, optionally keeping the place under (sx, sy) under the pointer. */
Globe.prototype.zoomTo = function (z, sx, sy) {
  if (this.flat) {
    // flat: the map point under the pivot stays under it (pivot = pointer, or the map area's centre)
    const f = this.fit(), G0 = this.geom(), px = sx !== undefined ? sx : f.cx, py = sy !== undefined ? sy : f.cy;
    const u = (px - G0.cx) / G0.r, v = (py - G0.cy) / G0.r;
    this.zoom = Math.max(.7, Math.min(this.opts.maxZoom || 6, z));
    const r = this.flatScale0() * this.zoom; this.pan = [px - u * r - f.cx, py - v * r - f.cy]; this._clampPan();
    if (this.onView) this.onView(); this.draw(); return;
  }
  const before = (sx !== undefined && this.opts.zoomToCursor) ? this.invert(sx, sy) : null;
  this.zoom = Math.max(.7, Math.min(this.opts.maxZoom || 6, z));
  if (before) for (let k = 0; k < 4; k++) {
    const after = this.invert(sx, sy); if (!after) break;
    this.lon += before.lon - after.lon; this.lat = Math.max(-1.3, Math.min(1.3, this.lat + before.lat - after.lat));
  }
  if (this.onView) this.onView();
  this.draw();
};
Globe.prototype.flyTo = function (iso, instant) {
  const c = ATL.countries[iso]; if (!c) return;
  if (this.flat) { if (this.zoom > 1.05) this.flyToLL(c.centroid[0], c.centroid[1], instant); return; }
  const tl = c.centroid[0] * Math.PI / 180, tt = Math.max(-1.2, Math.min(1.2, c.centroid[1] * Math.PI / 180));
  let dl = tl - this.lon; dl = Math.atan2(Math.sin(dl), Math.cos(dl));
  if (instant || matchMedia("(prefers-reduced-motion: reduce)").matches) { this.lon = tl; this.lat = tt; this.draw(); return; }
  const l0 = this.lon, a0 = this.lat, t0 = performance.now(), dur = 650;
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; this.lon = l0 + dl * e; this.lat = a0 + (tt - a0) * e; this.draw(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
};
Globe.prototype._bind = function () {
  const g = this, c = g.overlay || g.canvas;

  // and two-finger pinch zooms smoothly around the midpoint (extra fingers ignored).
  const ptrs = new Map();
  let drag = null, pinch = null;
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  // a point layer, when present and switched on, is asked first; it answers
  // only within its own small screen radius, so country picking is otherwise unchanged
  const pointAt = (sx, sy, e) => (g.points && g.points.on) ? g.points.pick(sx, sy, e.pointerType) : null;
  c.addEventListener("pointerdown", e => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { c.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointer */ }
    if (ptrs.size === 1) {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lon: g.lon, lat: g.lat, pan: g.pan.slice(), moved: 0 };
      pinch = null; g._drag = true;
    } else if (ptrs.size === 2) {
      const ids = [...ptrs.keys()], a = ptrs.get(ids[0]), b = ptrs.get(ids[1]);
      pinch = { ids, d0: dist(a, b), zoom0: g.zoom };
      drag = null; g._drag = true;
      if (g.points) g.points.setHover(null);
    }
  });
  c.addEventListener("pointermove", e => {
    const r = c.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) {
      const a = ptrs.get(pinch.ids[0]), b = ptrs.get(pinch.ids[1]);
      if (a && b) {
        const d = dist(a, b);
        if (pinch.d0 > 4 && d > 0) g.zoomTo(pinch.zoom0 * (d / pinch.d0), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      }
      return;
    }
    if (drag && e.pointerId === drag.id) {
      const G = g.geom(), dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      if (g.flat) { g.pan = [drag.pan[0] + dx, drag.pan[1] + dy]; g._clampPan(); }
      else { g.lon = drag.lon - g.flip * dx / G.r; g.lat = Math.max(-1.3, Math.min(1.3, drag.lat + g.flip * dy / G.r)); }
      if (drag.moved >= 5 && g.points) g.points.setHover(null);
      if (g.onView) g.onView(); g.draw(); return;
    }
    if (ptrs.size > 0) return;
    g._over = !!g.opts.holdOnHover;
    const pt = pointAt(sx, sy, e); if (g.points) g.points.setHover(pt);
    const iso = pt ? null : g.pick(sx, sy); if (iso !== g.hover) { g.hover = iso; g.draw(); }
    c.style.cursor = (iso || pt) ? "pointer" : "grab"; if (g.onHover) g.onHover(iso, e.clientX, e.clientY, pt);
  });
  const endPtr = (e, allowPick) => {
    const r = c.getBoundingClientRect();
    ptrs.delete(e.pointerId);
    if (pinch) {
      if (ptrs.size < 2) {
        pinch = null;
        if (ptrs.size === 1) {
          const [id, p] = [...ptrs.entries()][0];
          drag = { id, x: p.x, y: p.y, lon: g.lon, lat: g.lat, pan: g.pan.slice(), moved: 99 };
        } else { drag = null; g._drag = false; }
      }
      g.draw(); return;
    }
    if (drag && e.pointerId === drag.id) {
      g._drag = false;
      if (allowPick && drag.moved < 5) {
        const sx = e.clientX - r.left, sy = e.clientY - r.top, pt = pointAt(sx, sy, e);
        if (pt && g.onPointPick) g.onPointPick(pt, e);
        else { const iso = g.pick(sx, sy); if (g.onPick) g.onPick(iso); }
      }
      drag = null; g.draw();
    } else if (ptrs.size === 0) { drag = null; g._drag = false; g.draw(); }
  };
  c.addEventListener("pointerup", e => endPtr(e, true));
  c.addEventListener("pointercancel", e => endPtr(e, false));
  c.addEventListener("pointerleave", () => { g._over = false; if (g.points) g.points.setHover(null); if (g.hover) { g.hover = null; } g.draw(); if (g.onHover) g.onHover(null); });
  c.addEventListener("wheel", e => { e.preventDefault(); const r = c.getBoundingClientRect(); g.zoomTo(g.zoom * Math.exp(-e.deltaY * (g.opts.zoomRate || .0012)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  addEventListener("resize", () => g.draw());
  // container size can change without a window resize (a panel opening); a
  // stale backing store would stretch the disc into an ellipse
  if (window.ResizeObserver) new ResizeObserver(() => g.draw()).observe(g.canvas);
};

const FLAT_W = ATL.renderer.dimensions.flat[0], FLAT_H = ATL.renderer.dimensions.flat[1], D2R_G = Math.PI / 180;
const CENTER_LON = {}; for (const [k, v] of Object.entries(ATL.renderer06.conventions.centers)) CENTER_LON[k] = v.lon0_deg;
const EE = { a1: 1.340264, a2: -0.081106, a3: 0.000893, a4: 0.003796, m: Math.sqrt(3) / 2, xmax: 2.70663, ymax: 1.31737 };
const FLAT_SURF = {
  greenwich: ["visible_land_equal_earth", "ownership_equal_earth", ATL.renderer.surfaces],
  human: ["visible_land_equal_earth_74e", "ownership_equal_earth_74e", ATL.renderer06.surfaces],
  pacific: ["visible_land_equal_earth_180", "ownership_equal_earth_180", ATL.renderer06.surfaces],
};
/* lon, lat, central meridian (radians) -> continuous raster [u, v] (y down) */
function eeForward(lon, lat, lon0) {
  const e = EE; let l = lon - lon0; l = Math.atan2(Math.sin(l), Math.cos(l));
  const th = Math.asin(e.m * Math.sin(lat)), t2 = th * th, t6 = t2 * t2 * t2;
  const X = l * Math.cos(th) / (e.m * (e.a1 + 3 * e.a2 * t2 + t6 * (7 * e.a3 + 9 * e.a4 * t2))), Y = th * (e.a1 + e.a2 * t2 + t6 * (e.a3 + e.a4 * t2));
  return [(X / e.xmax + 1) / 2 * FLAT_W, (1 - Y / e.ymax) / 2 * FLAT_H];
}
/* continuous raster [u, v] -> [lon relative to the central meridian, lat] (radians), or null outside the outline */
function eeInverse(u, v) {
  const e = EE, Y = e.ymax * (1 - 2 * v / FLAT_H), X = e.xmax * (2 * u / FLAT_W - 1); let th = Y / e.a1;
  for (let k = 0; k < 6; k++) { const t2 = th * th, t6 = t2 * t2 * t2; th -= (th * (e.a1 + e.a2 * t2 + t6 * (e.a3 + e.a4 * t2)) - Y) / (e.a1 + 3 * e.a2 * t2 + 7 * e.a3 * t6 + 9 * e.a4 * t6 * t2); }
  const sl = Math.sin(th) / e.m; if (Math.abs(sl) > 1) return null;
  const t2 = th * th, t6 = t2 * t2 * t2, lon = X * e.m * (e.a1 + 3 * e.a2 * t2 + t6 * (7 * e.a3 + 9 * e.a4 * t2)) / Math.cos(th);
  return Math.abs(lon) > Math.PI ? null : [lon, Math.asin(sl)];
}
/* flat-map scale at zoom 1 (CSS px per raster px): the whole map fits where the globe sits */
Globe.prototype.flatScale0 = function () {
  const w = this.canvas.clientWidth, f = this.fit();
  return Math.min((w - 48) / FLAT_W, (2 * f.r) / FLAT_H * 1.02);
};
Globe.prototype._clampPan = function () {
  const r = this.flatScale0() * this.zoom, mx = FLAT_W * r / 2, my = FLAT_H * r / 2;
  this.pan = [Math.max(-mx, Math.min(mx, this.pan[0])), Math.max(-my, Math.min(my, this.pan[1]))];
};
/* screen px per radian at the centre of the view (on the flat map: along the equator) */
Globe.prototype.pxPerRad = function () {
  const G = this.geom(); return this.flat ? G.r * FLAT_W / (2 * EE.xmax) / (EE.m * EE.a1) : G.r;
};
/* Decode (once) the visible and ownership rasters of one central meridian;
   the visible one becomes a texture, the ownership one answers picking. */
Globe.prototype._flatSurface = function (center) {
  const g = this; if (g._flatS[center]) return g._flatS[center].ready;
  const [vk, ok, S] = FLAT_SURF[center], e = g._flatS[center] = {};
  e.ready = Promise.all([decodeSurface(S[vk], FLAT_W, FLAT_H), decodeSurface(S[ok], FLAT_W, FLAT_H)]).then(([vis, own]) => {
    e.vis = vis; e.own = own;
    if (g.gl) {
      const gl = g.gl, rgba = new Uint8Array(FLAT_W * FLAT_H * 4);
      for (let i = 0; i < vis.ids.length; i++) { rgba[i * 4] = vis.ids[i] & 255; rgba[i * 4 + 1] = vis.ids[i] >> 8; rgba[i * 4 + 3] = 255; }
      e.tex = g.tex(4); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, FLAT_W, FLAT_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba); gl.activeTexture(gl.TEXTURE0);
    }
    return e;
  });
  return e.ready;
};
Globe.prototype.setFlat = function (on) {
  const g = this; on = !!on;
  const apply = () => {
    if (g.flat !== on) { g.flat = on; g.pan = [0, 0]; g.zoom = 1; }
    if (g.points && g.points.setProjection) g.points.setProjection(on ? "ee" : "ortho");
    if (g.onView) g.onView(); g.draw(); return g;
  };
  return on ? g._flatSurface(g.center).then(apply) : Promise.resolve(apply());
};
Globe.prototype.setCenter = function (center, instant) {
  const g = this; if (!FLAT_SURF[center]) return Promise.resolve(g);
  g.center = center;
  if (g.points) g.points.g.draw();
  if (g.flat) return g._flatSurface(center).then(() => { g.draw(); return g; });

  g.flyToLL(CENTER_LON[center], g.lat / D2R_G, instant);
  return Promise.resolve(g);
};
Globe.prototype.setSouthUp = function (on) { this.flip = on ? -1 : 1; if (this.onView) this.onView(); this.draw(); };

Globe.prototype.loadImagery = function () {
  const g = this; if (g._imgLoad) return g._imgLoad;
  if (!g.gl) { g.imgState = "unavailable"; g.imgReason = "imagery needs WebGL2, and this browser is drawing without it"; return (g._imgLoad = Promise.resolve(false)); }
  g.imgState = "loading";
  const man = J("data-imagery");
  g._imgLoad = new Promise(resolve => {
    const fromUrl = src => {
      const im = new Image();
      im.onload = () => {
        const gl = g.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.activeTexture(gl.TEXTURE0); g.imgTex = t; g.imgState = "ready"; g.imgSize = [im.naturalWidth, im.naturalHeight]; g.draw(); resolve(true);
      };
      im.onerror = () => { g.imgState = "unavailable"; g.imgReason = "the snapshot " + man.asset_href + " is not beside this page"; resolve(false); };
      im.src = src;
    };
    if (typeof window.__CLIMATE10_IMAGERY_B64__ === "string") return fromUrl(window.__CLIMATE10_IMAGERY_B64__);

    const sc = document.createElement("script"); sc.src = "imagery/" + man.sidecar;
    sc.onload = () => fromUrl(typeof window.__CLIMATE10_IMAGERY_B64__ === "string" ? window.__CLIMATE10_IMAGERY_B64__ : man.asset_href);
    sc.onerror = () => fromUrl(man.asset_href);
    document.head.append(sc);
  });
  return g._imgLoad;
};
Globe.prototype.setImagery = function (ocean, reveal) {
  const g = this; g.imgOcean = !!ocean; g.imgReveal = !!reveal;
  if ((ocean || reveal) && g.imgState === "idle") return g.loadImagery().then(() => { g.draw(); return g; });
  g.draw(); return Promise.resolve(g);
};
