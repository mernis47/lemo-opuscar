// Renderer: HDR scene, sun shadows in two rings, mirror pass for water, one grading pass, then a sharp enlargement to the phone's own pixels.
import * as THREE from '../lib/three.module.js';
import { COMMON, FS_VERT } from './glsl.js';

export const LAYER = { MAIN: 0, SHADOW: 2, NOMIRROR: 3, INSIDE: 5, NONE: 6 }; // INSIDE: what the picture of a wound shows; NONE: seen by nobody

export const QUALITY = {
  low: { px: 1.05e6, msaa: 4, sh: [1024, 1024], mirror: 0, grass: 0.6, trees: 0.75, view: 6500, bloom: false },
  mid: { px: 1.55e6, msaa: 4, sh: [1024, 1024], mirror: 0.35, grass: 0.8, trees: 1, view: 8000, bloom: true },
  high: { px: 2.3e6, msaa: 4, sh: [2048, 1536], mirror: 0.5, grass: 1, trees: 1.15, view: 9500, bloom: true }
};
export const LEAST = 0.9e6; // the picture never has fewer points than this: a slow phone gets fewer frames, not a blurred view

const DOWN = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uTx; uniform float uTh;
void main(){
  vec3 c = texture(tSrc, vUv + uTx * vec2(-1.0, -1.0)).rgb + texture(tSrc, vUv + uTx * vec2(1.0, -1.0)).rgb + texture(tSrc, vUv + uTx * vec2(-1.0, 1.0)).rgb + texture(tSrc, vUv + uTx * vec2(1.0, 1.0)).rgb;
  c *= 0.25; c = min(c, vec3(60.0));
  if (uTh > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uTh * 0.55, uTh * 2.2, l); }
  o = vec4(c, (texture(tSrc, vUv + uTx * vec2(-1.0, -1.0)).a + texture(tSrc, vUv + uTx * vec2(1.0, 1.0)).a) * 0.5); // alpha: 0 where the open sky is seen
}`;
// light that falls through gaps: every point looks along the line to the sun and counts how much open sky lies on it
const SHAFT = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uAt; uniform vec3 uK; // sun on the screen; length of the way, first pass, width of the picture
void main(){
  vec2 q = (uAt - vUv) * uK.x; float s = 0.0, w = 0.0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < 12; i++) {
    vec2 p = vUv + q * (float(i) + j) / 12.0; float k = 1.0 - 0.45 * float(i) / 12.0, a;
    if (uK.y > 0.5) { vec2 e = (p - uAt) * vec2(uK.z, 1.0); vec2 b = smoothstep(vec2(-0.02), vec2(0.04), p) * smoothstep(vec2(1.02), vec2(0.96), p); a = clamp(1.0 - texture(tSrc, p).a, 0.0, 1.0) * exp(-dot(e, e) * 2.6) * mix(0.55, 1.0, b.x * b.y); } else a = texture(tSrc, p).r;
    s += a * k; w += k;
  }
  o = vec4(s / w, 0.0, 0.0, 1.0);
}`;
const BLUR = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uTx;
void main(){
  vec3 c = texture(tSrc, vUv).rgb * 0.227; vec2 a = uTx * 1.3846, b = uTx * 3.2308;
  c += (texture(tSrc, vUv + a).rgb + texture(tSrc, vUv - a).rgb) * 0.3162; c += (texture(tSrc, vUv + b).rgb + texture(tSrc, vUv - b).rgb) * 0.0703;
  o = vec4(c, 1.0);
}`;
const COMP = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D tScene; uniform sampler2D tBloom;
uniform float uExp; uniform float uBloom; uniform vec4 uScope; uniform vec4 uScopeOff; uniform vec3 uHurt; uniform float uSat; uniform vec3 uGrade; uniform float uTherm; uniform float uFade; uniform float uAspect; uniform vec4 uRush; uniform float uWhite; uniform float uPhase; uniform sampler2D tShaft; uniform vec3 uShaft; uniform vec3 uCool; uniform vec3 uWarm; uniform float uPunch; uniform float uEmber;
float warm = 0.0; // 1: light of a fire
vec3 agx(vec3 v){ // filmic curve close to AgX "medium high contrast"
  const mat3 M = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 I = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  v = M * max(v, vec3(1e-6)); v = clamp(log2(v), -12.47393, 4.026069); v = (v + 12.47393) / 16.5;
  vec3 x2 = v * v, x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  float l = dot(v, vec3(0.2126, 0.7152, 0.0722)); v = l + (pow(max(v, 0.0), vec3(1.10)) * 1.03 - l) * mix(uSat, max(uSat, 1.12), warm);
  v = I * v; return pow(max(v, vec3(0.0)), vec3(2.2));
}
void main(){
  vec2 uv = vUv; float mask = 1.0, edge = 0.0; float inside = 1.0;
  if (uScope.w > 0.001) {
    vec2 q = (uv - 0.5 - uScope.xy) * vec2(uAspect, 1.0); float r = length(q) / uScope.z;
    inside = smoothstep(1.0, 0.985, r);
    vec2 q2 = q - uScopeOff.xy * uScope.z; float r2 = length(q2) / uScope.z; // eye not centred: a dark crescent creeps in
    edge = smoothstep(0.80, 1.02, r2);
    uv = uv + (uv - 0.5 - uScope.xy) * 0.035 * r * r * inside * uScope.w; // slight barrel of the glass
  }
  vec3 c;
  if (uScope.w > 0.001 && inside > 0.0) { // colour fringe toward the rim
    vec2 q = (uv - 0.5 - uScope.xy); float r = length(q * vec2(uAspect, 1.0)) / uScope.z; vec2 f = q * 0.004 * r * r * uScope.w;
    c = vec3(texture(tScene, uv + f).r, texture(tScene, uv).g, texture(tScene, uv - f).b);
  } else if (uRush.z > 0.001) { // riding with the bullet: the edges rush by, the air trembles
    vec2 q = uv - uRush.xy; float r = length(q * vec2(uAspect, 1.0)); uv += q / max(r, 1e-3) * sin(r * 46.0 - uPhase) * 0.0012 * uRush.w * smoothstep(0.12, 0.6, r); float k = uRush.z * smoothstep(0.10, 0.85, r); c = vec3(0.0); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 0; i < 9; i++) c += texture(tScene, uv - q * k * (float(i) + j) / 9.0).rgb; c /= 9.0;
  } else c = texture(tScene, uv).rgb;
  c += texture(tBloom, uv).rgb * uBloom;
  if (uShaft.r > 0.0) { float s = texture(tShaft, uv).r; c += uShaft * s * s * (1.6 - 0.6 * s); }
  c *= uExp;
  if (uTherm > 0.5) { float l = clamp(dot(c, vec3(0.333)), 0.0, 1.0); c = vec3(l) * vec3(0.93, 1.0, 0.97); c = pow(c, vec3(1.7)); }
  else if (uTherm < -0.5) { vec3 s = max(c - 0.70, 0.0); c = min(c, vec3(0.70)) + s / (1.0 + s / 0.30); } // indoors: the room is a photograph and has its film curve already
  else { // film: cool shade, warm light, a little more depth in the middle tones
    if (uEmber > 0.0) warm = uEmber * smoothstep(0.16, 0.85, (c.r - c.b) / (dot(c, vec3(0.2126, 0.7152, 0.0722)) + 1e-4));
    c = agx(c) * mix(uGrade, max(uGrade, vec3(1.0, 0.98, 0.92)), warm); float y = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(uCool, uWarm, smoothstep(0.02, 0.42, y));
    vec3 g = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)); g = min(g, vec3(1.0)); g = mix(g, g * g * (3.0 - 2.0 * g), uPunch); c = pow(g, vec3(2.2)); }
  c = mix(vec3(0.0), c, mask);
  vec2 v = vUv - 0.5; float vig = 1.0 - dot(v, v) * 0.42 * (1.0 - uScope.w); c *= vig;
  if (uScope.w > 0.001) {
    vec3 sc = c * (1.0 - edge * 0.97);
    vec3 out_ = c * 0.018; // around the tube: almost black, a hint of the world
    c = mix(c, mix(out_, sc, inside), uScope.w);
  }
  c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.0, 0.35, 0.3), uHurt.x * smoothstep(0.1, 0.75, length(v)));
  c = mix(c, vec3(1.0), uWhite); o = vec4(pow(max(c * uFade, vec3(0.0)), vec3(1.0 / 2.2)), 1.0);
}`;

// Last pass, at the full size of the screen: a small Lanczos filter that follows edges and never goes beyond its neighbours, so lines stay crisp without halos
const LAST = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uSize; uniform float uEdge; uniform float uTime; uniform float uGrain;
vec2 tap(vec2 d, float v, float k){ float x = dot(d, d) * 0.55 + min(abs(v) * k, 1.0), a = x - 4.0, b = x * a - a; float w = b * a * a; return vec2(w, w * v); }
void main(){
  vec3 c = texture(tSrc, vUv).rgb; vec2 p = vUv * uSize - 0.5, q = floor(p), f = p - q; ivec2 i = ivec2(q), M = ivec2(uSize) - 1;
#define T(x, y) dot(texelFetch(tSrc, clamp(i + ivec2(x, y), ivec2(0), M), 0).rgb, vec3(0.28, 0.62, 0.10))
  float l = dot(c, vec3(0.28, 0.62, 0.10)), a = T(0, 0), b = T(1, 0), d = T(0, 1), e = T(1, 1);
  if (abs(a - e) + abs(b - d) + abs(l - a) + abs(l - e) > 0.012) {
    float m = (a + b + d + e) * 0.25, a1 = T(-1, 0) - m, a2 = T(2, 0) - m, d1 = T(-1, 1) - m, d2 = T(2, 1) - m, u1 = T(0, -1) - m, u2 = T(1, -1) - m, v1 = T(0, 2) - m, v2 = T(1, 2) - m; a -= m; b -= m; d -= m; e -= m;
    float k = 2.18 / max(abs(a) + abs(b) + abs(d) + abs(e) + abs(a1) + abs(a2) + abs(d1) + abs(d2) + abs(u1) + abs(u2) + abs(v1) + abs(v2), 1e-3);
    vec2 w = tap(f, a, k) + tap(f - vec2(1.0, 0.0), b, k) + tap(f - vec2(0.0, 1.0), d, k) + tap(f - vec2(1.0, 1.0), e, k) + tap(f - vec2(-1.0, 0.0), a1, k) + tap(f - vec2(2.0, 0.0), a2, k) + tap(f - vec2(-1.0, 1.0), d1, k) + tap(f - vec2(2.0, 1.0), d2, k) + tap(f - vec2(0.0, -1.0), u1, k) + tap(f - vec2(1.0, -1.0), u2, k) + tap(f - vec2(0.0, 2.0), v1, k) + tap(f - vec2(1.0, 2.0), v2, k);
    float y = clamp(uEdge * w.y / w.x, min(min(a, b), min(d, e)), max(max(a, b), max(d, e))); c += clamp(y - (l - m), -0.10, 0.10);
  }
  vec3 h = fract(vec3(gl_FragCoord.xyx) * 0.1031 + uTime * 0.37); h += dot(h, h.yzx + 33.33); c += (fract((h.x + h.y) * h.z) - 0.5) * uGrain; // only enough to hide steps in the sky
  o = vec4(c, 1.0);
}`;

export class Engine {
  constructor(canvas, quality) {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.setPixelRatio(1);
    r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = true;
    this.view = new THREE.Scene();       // rifle and hands, drawn over the world
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.4, 14000);
    this.cam.layers.enable(LAYER.NOMIRROR);
    this.viewCam = new THREE.PerspectiveCamera(48, 1, 0.01, 10);
    this.mirCam = new THREE.PerspectiveCamera(60, 1, 0.4, 14000);
    const I = () => new THREE.Matrix4();
    this.U = {
      uSun: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() }, uSunCol: { value: new THREE.Vector3(10, 9, 8) },
      uAmbUp: { value: new THREE.Vector3(1, 1.3, 2) }, uAmbSide: { value: new THREE.Vector3(1, 1.1, 1.2) }, uAmbDown: { value: new THREE.Vector3(0.4, 0.4, 0.3) },
      uCam: { value: new THREE.Vector3() }, uOrg: { value: new THREE.Vector2() }, uSkyLut: { value: null }, uNoise: { value: null },
      uFog: { value: new THREE.Vector4(6e-5, 1, 0, 18) }, uTime: { value: 0 }, uWind: { value: new THREE.Vector4(1, 0, 0.4, 0) }, uThermal: { value: 0 }, uCalm: { value: 0 }, uExposure: { value: 1 }, uCs: { value: new THREE.Vector4(0, 0, 0, 0.5) }, uRoof: { value: new THREE.Vector3(0.6, 0.68, 0.5) }, uFire: { value: new THREE.Vector4(0, -500, 0, 0) }, uFireC: { value: new THREE.Vector3() }, uFireA: { value: new THREE.Vector3() },
      uSh0: { value: null }, uSh1: { value: null }, uShM0: { value: I() }, uShM1: { value: I() }, uShP: { value: new THREE.Vector4(1 / 1024, 1 / 1024, 1, 0) }
    };
    this.fsCam = new THREE.Camera(); this.fsScene = new THREE.Scene();
    this.fsMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fsMesh.frustumCulled = false; this.fsScene.add(this.fsMesh);
    const mk = (f, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.mDown = mk(DOWN, { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uTh: { value: 0 } });
    this.mShaft = mk(SHAFT, { tSrc: { value: null }, uAt: { value: new THREE.Vector2() }, uK: { value: new THREE.Vector3() } });
    this.mBlur = mk(BLUR, { tSrc: { value: null }, uTx: { value: new THREE.Vector2() } });
    this.C = {
      tScene: { value: null }, tBloom: { value: null }, uExp: { value: 1 }, uBloom: { value: 0.05 },
      uScope: { value: new THREE.Vector4(0, 0, 0.5, 0) }, uScopeOff: { value: new THREE.Vector4() }, uHurt: { value: new THREE.Vector3() }, uSat: { value: 1.12 }, uEmber: { value: 0 }, uGrade: { value: new THREE.Vector3(1, 1, 1) },
      uTherm: { value: 0 }, uFade: { value: 1 }, uAspect: { value: 1 }, uRush: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uWhite: { value: 0 }, uPhase: { value: 0 }, tShaft: { value: null }, uShaft: { value: new THREE.Vector3() }, uCool: { value: new THREE.Vector3(1, 1, 1) }, uWarm: { value: new THREE.Vector3(1, 1, 1) }, uPunch: { value: 0.2 }
    };
    this.mComp = mk(COMP, this.C);
    this.L = { tSrc: { value: null }, uSize: { value: new THREE.Vector2() }, uEdge: { value: 1.5 }, uTime: this.U.uTime, uGrain: { value: 0.007 } }; this.mLast = mk(LAST, this.L);
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.C.tShaft.value = this.black; this.rays = 0; this.cut = new THREE.Plane(); this.cutV = new THREE.Vector4(); this.cutQ = new THREE.Vector4(); this.at = new THREE.Vector4();
    this.shCam = [0, 1].map(() => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900); c.layers.set(LAYER.SHADOW); return c; });
    this.shFocus = null;
    this.scale = 1; this.lean = 0; /* 1: a phone that is slow for other reasons than the size of the picture */ this.fresh = []; this.frame = 0; this.msaaOk = this.probe();
    this.setQuality(quality);
  }

  // some phones cannot resolve a multisampled half-float picture: find out before relying on it
  probe() {
    const r = this.r, near = THREE.NearestFilter, o = { minFilter: near, magFilter: near }, a = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, ...o }), b = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false, ...o }), px = new Uint8Array(4);
    const m = (f, u = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: 'precision highp float; out vec4 o; uniform sampler2D t; ' + f, uniforms: u, depthTest: false, depthWrite: false }), m1 = m('void main(){ o = vec4(2.0, 0.25, 0.5, 1.0); }'), m2 = m('void main(){ o = vec4(texelFetch(t, ivec2(3), 0).rgb * 0.25, 1.0); }', { t: { value: a.texture } });
    let ok = false; try { this.pass(m1, a); this.pass(m2, b); r.readRenderTargetPixels(b, 4, 4, 1, 1, px); ok = Math.abs(px[0] - 128) < 8 && Math.abs(px[1] - 16) < 8 && Math.abs(px[2] - 32) < 8; } catch (e) { ok = false; }
    r.setRenderTarget(null); a.dispose(); b.dispose(); m1.dispose(); m2.dispose(); return ok;
  }

  setQuality(q) {
    this.qName = q; this.q = { ...QUALITY[q] }; if (!this.msaaOk) this.q.msaa = 0;
    for (const t of this.sh || []) t.dispose();
    this.sh = this.q.sh.map((n) => {
      const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
      d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
      return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, depthBuffer: true, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    });
    this.U.uSh0.value = this.sh[0].depthTexture; this.U.uSh1.value = this.sh[1].depthTexture;
    for (const t of this.sh) { this.r.setRenderTarget(t); this.r.clear(true, true, false); } this.r.setRenderTarget(null); this.shNew = true; // an empty shadow picture must exist before anything reads it
    this.U.uShP.value.x = 1 / this.q.sh[0]; this.U.uShP.value.y = 1 / this.q.sh[1];
    if (this.w) this.resize(this.w, this.h, this.dpr);
  }

  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr;
    const full = w * h * dpr * dpr;
    let cap = Math.min(1, Math.sqrt(Math.max(this.q.px * this.scale, LEAST) / full)); if (cap > 0.96) cap = 1;
    const outScale = Math.min(1, Math.sqrt(4.2e6 / full)); // the phone's own pixels: nothing is stretched a second time
    const W = Math.max(2, Math.round(w * dpr * outScale)), H = Math.max(2, Math.round(h * dpr * outScale));
    if (this.canvas.width !== W || this.canvas.height !== H) this.r.setSize(W, H, false); // setting the same size again would wipe the picture
    const rw = Math.max(2, Math.round(w * dpr * cap)), rh = Math.max(2, Math.round(h * dpr * cap));
    if (this.rt && this.rt.width === rw && this.rt.height === rh) return;
    this.rt?.dispose(); this.ldr?.dispose(); this.b1?.dispose(); this.b2?.dispose(); this.b3?.dispose(); this.s1?.dispose(); this.s2?.dispose(); this.mir?.dispose();
    this.rt = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, samples: this.q.msaa, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, resolveDepthBuffer: false });
    this.ldr = new THREE.WebGLRenderTarget(rw, rh, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const bw = Math.max(2, rw >> 2), bh = Math.max(2, rh >> 2), o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.b1 = new THREE.WebGLRenderTarget(bw, bh, o); this.b2 = new THREE.WebGLRenderTarget(bw >> 1, bh >> 1, o); this.b3 = new THREE.WebGLRenderTarget(bw >> 1, bh >> 1, o);
    this.s1 = new THREE.WebGLRenderTarget(bw >> 1, bh >> 1, o); this.s2 = new THREE.WebGLRenderTarget(bw >> 1, bh >> 1, o);
    this.mir = this.q.mirror ? new THREE.WebGLRenderTarget(Math.max(2, Math.round(rw * this.q.mirror)), Math.max(2, Math.round(rh * this.q.mirror)), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }) : null;
    this.L.uSize.value.set(rw, rh); this.C.uAspect.value = w / h;
    this.cam.aspect = this.viewCam.aspect = this.mirCam.aspect = w / h;
  }

  pass(mat, target) {
    this.fsMesh.material = mat;
    this.r.setRenderTarget(target); this.r.render(this.fsScene, this.fsCam);
  }

  shadows(center, r0, r1, updateFar) {
    const s = this.U.uSun.value, n = [r0, r1];
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    for (let i = 0; i < 2; i++) {
      if (i === 1 && !updateFar && !this.shNew) continue;
      const c = this.shCam[i], R = n[i];
      c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 700; c.updateProjectionMatrix();
      const up = Math.abs(s.y) > 0.98 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      const q = new THREE.Matrix4().lookAt(s, new THREE.Vector3(), up);
      const inv = q.clone().invert(), p = center.clone().applyMatrix4(inv);
      const tx = (2 * R) / this.q.sh[i];
      p.x = Math.round(p.x / tx) * tx; p.y = Math.round(p.y / tx) * tx;
      p.applyMatrix4(q);
      c.position.copy(p).addScaledVector(s, 350); c.quaternion.setFromRotationMatrix(q); c.updateMatrixWorld();
      const m = this.U['uShM' + i].value.multiplyMatrices(bias, c.projectionMatrix).multiply(c.matrixWorldInverse);
      m.elements[14] -= i ? 0.0012 : 0.00035;
      this.r.setRenderTarget(this.sh[i]); this.r.clear(false, true, false);
      this.r.render(this.scene, c);
    }
    this.shNew = false;
  }

  // one picture with all there is, also what is hidden or behind the hunter. Drawn under the loading cover: after it nothing here is new to the graphics chip any more, and the first turn is as smooth as the second
  prime(draw) {
    const back = []; for (const S of [this.scene, this.view]) S.traverse((o) => { if (o === S) return; const g = o.isMesh && o.geometry, n = g && g.isInstancedBufferGeometry ? g.instanceCount : null; back.push([o, o.visible, o.frustumCulled, n]); o.visible = true; o.frustumCulled = false; if (n !== null && !(n > 0)) g.instanceCount = 1; });
    this.all = true; try { draw(); } finally { this.all = false; for (const [o, v, f, n] of back) { o.visible = v; o.frustumCulled = f; if (n !== null) o.geometry.instanceCount = n; } this.fresh.length = 0; }
  }
  // what arrives during the hunt is handed over piece by piece, one for each picture, and not all together when the hunter turns to it
  serve() {
    let m = null; while (this.fresh.length && !m) { m = this.fresh.shift(); if (!m.parent) m = null; } if (!m) return; const T = this.tiny || (this.tiny = { s: new THREE.Scene(), t: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.q.msaa, depthBuffer: true, resolveDepthBuffer: false }) });
    const v = m.visible, f = m.frustumCulled, g = m.geometry, n = g.instanceCount; m.visible = true; m.frustumCulled = false; if (g.isInstancedBufferGeometry && !(n > 0)) g.instanceCount = 1; T.s.children.length = 0; T.s.children.push(m); T.s.matrixWorldAutoUpdate = false;
    try { this.r.setRenderTarget(T.t); this.r.render(T.s, this.cam); } finally { T.s.children.length = 0; m.visible = v; m.frustumCulled = f; g.instanceCount = n; }
  }

  mirror(waterY) {
    if (!this.mir || (this.mirVP && this.mirAt > this.frame - 2 - this.lean)) return; // every other frame is enough: ripples hide the rest
    this.mirAt = this.frame;
    const c = this.cam, m = this.mirCam;
    m.fov = c.fov; m.near = c.near; m.far = c.far; m.updateProjectionMatrix();
    m.position.set(c.position.x, 2 * waterY - c.position.y, c.position.z);
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
    f.y *= -1; u.y *= -1;
    // left and right stay as they are, top and bottom change places: the water looks each of its points up where this camera sees it
    const mm = new THREE.Matrix4().lookAt(new THREE.Vector3(), f, u.negate());
    m.quaternion.setFromRotationMatrix(mm); m.updateMatrixWorld();
    m.layers.set(LAYER.MAIN);
    // the near plane is tilted onto the water: what lies under it is cut off without any shader having to ask, so hidden points cost nothing
    const p = m.projectionMatrix.elements, v = this.cutV, q = this.cutQ, pl = this.cut.setComponents(0, 1, 0, 0.05 - waterY).applyMatrix4(m.matrixWorldInverse); v.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    q.set((Math.sign(v.x) + p[8]) / p[0], (Math.sign(v.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); v.multiplyScalar(2 / v.dot(q)); p[2] = v.x; p[6] = v.y; p[10] = v.z + 1; p[14] = v.w;
    this.r.setRenderTarget(this.mir); this.r.clear(true, true, false); this.r.render(this.scene, m);
    this.mirVP = this.mirVP || new THREE.Matrix4();
    this.mirVP.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
  }

  render(opts) {
    const r = this.r; this.frame++;
    r.info.reset(); if (this.fresh.length) this.serve();
    this.U.uCam.value.copy(opts.lod || this.cam.position);
    this.U.uExposure.value = this.C.uExp.value;
    if (opts.shadow) this.shadows(opts.shadow.center, opts.shadow.near, opts.shadow.far, opts.shadow.updateFar);
    if (opts.water) this.mirror(0);
    r.setRenderTarget(this.rt); r.clear(true, true, false);
    if (opts.beforeMain) opts.beforeMain();
    // the rifle goes over the world in the same go: the smoothed picture is put together once, after it, and not twice
    const gun = opts.viewModel, n = this.rt.samples; if (gun) this.rt.samples = 0;
    try { r.render(this.scene, this.cam); } finally { this.rt.samples = n; }
    if (gun) { r.clear(false, true, false); r.render(this.view, this.viewCam); }
    if (this.q.bloom) { this.glow(); this.shafts(); } else { this.C.tBloom.value = this.black; this.C.uShaft.value.set(0, 0, 0); }
    this.show();
  }

  // the soft shine around what is very bright
  glow() {
      const e = this.C.uExp.value;
      this.mDown.uniforms.tSrc.value = this.rt.texture; this.mDown.uniforms.uTx.value.set(1 / this.rt.width, 1 / this.rt.height); this.mDown.uniforms.uTh.value = 0.9 / e; this.pass(this.mDown, this.b1);
      this.mDown.uniforms.tSrc.value = this.b1.texture; this.mDown.uniforms.uTx.value.set(1 / this.b1.width, 1 / this.b1.height); this.mDown.uniforms.uTh.value = 0; this.pass(this.mDown, this.b2);
      for (let i = 0; i < 2; i++) {
        this.mBlur.uniforms.tSrc.value = this.b2.texture; this.mBlur.uniforms.uTx.value.set((1 + i) / this.b2.width, 0); this.pass(this.mBlur, this.b3);
        this.mBlur.uniforms.tSrc.value = this.b3.texture; this.mBlur.uniforms.uTx.value.set(0, (1 + i) / this.b2.height); this.pass(this.mBlur, this.b2);
      }
      this.C.tBloom.value = this.b2.texture;
  }

  // rays of the sun, while it stands in front of the hunter. rays: how much the air shows them (world.js)
  shafts() {
    const s = this.U.uSun.value, a = this.at.set(s.x, s.y, s.z, 0).applyMatrix4(this.cam.matrixWorldInverse), f = -a.z, C = this.C.uShaft.value; if (this.all) { this.mShaft.uniforms.tSrc.value = this.b1.texture; for (const t of [this.s1, this.s2]) this.pass(this.mShaft, t); } if (!(this.rays > 0) || f < 0.12) { C.set(0, 0, 0); return; }
    const e = this.cam.projectionMatrix.elements, x = 0.5 + 0.5 * (a.x * e[0]) / f, y = 0.5 + 0.5 * (a.y * e[5]) / f, off = Math.max(0, -x, x - 1, -y, y - 1), k = this.rays * Math.min(1, (f - 0.12) / 0.4) * Math.max(0, 1 - off / 0.6); if (k <= 0.002) { C.set(0, 0, 0); return; }
    const u = this.mShaft.uniforms; u.uAt.value.set(x, y); u.tSrc.value = this.b1.texture; u.uK.value.set(0.92, 1, this.C.uAspect.value); this.pass(this.mShaft, this.s1); u.tSrc.value = this.s1.texture; u.uK.value.set(0.92 / 12, 0, 1); this.pass(this.mShaft, this.s2);
    this.C.tShaft.value = this.s2.texture; C.copy(this.U.uSunCol.value).multiplyScalar(k);
  }

  // grade the finished picture and put it on the screen
  show() { this.C.tScene.value = this.rt.texture; this.pass(this.mComp, this.ldr); this.L.tSrc.value = this.ldr.texture; this.pass(this.mLast, null); }
}

export { COMMON };
