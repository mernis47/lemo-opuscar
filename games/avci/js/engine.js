// Renderer: HDR scene, sun shadows in two rings, mirror pass for water, then one grading pass.
import * as THREE from '../lib/three.module.js';
import { COMMON, FS_VERT } from './glsl.js';

export const LAYER = { MAIN: 0, SHADOW: 2, NOMIRROR: 3 };

export const QUALITY = {
  low: { px: 0.62e6, msaa: 0, sh: [1024, 1024], mirror: 0, grass: 0.45, trees: 0.7, view: 6500, bloom: false },
  mid: { px: 0.95e6, msaa: 4, sh: [1024, 1024], mirror: 0.35, grass: 0.75, trees: 1, view: 8000, bloom: true },
  high: { px: 1.45e6, msaa: 4, sh: [2048, 1536], mirror: 0.5, grass: 1, trees: 1.15, view: 9500, bloom: true }
};

const DOWN = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uTx; uniform float uTh;
void main(){
  vec3 c = texture(tSrc, vUv + uTx * vec2(-1.0, -1.0)).rgb + texture(tSrc, vUv + uTx * vec2(1.0, -1.0)).rgb + texture(tSrc, vUv + uTx * vec2(-1.0, 1.0)).rgb + texture(tSrc, vUv + uTx * vec2(1.0, 1.0)).rgb;
  c *= 0.25; c = min(c, vec3(60.0));
  if (uTh > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uTh * 0.55, uTh * 2.2, l); }
  o = vec4(c, 1.0);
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
uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tNoise;
uniform vec2 uRes; uniform float uExp; uniform float uBloom; uniform float uTime; uniform vec4 uScope; uniform vec4 uScopeOff; uniform vec3 uHurt; uniform float uSat; uniform vec3 uGrade; uniform float uSharp; uniform float uTherm; uniform vec2 uTx; uniform float uFade; uniform float uAspect;
vec3 agx(vec3 v){ // filmic curve close to AgX "medium high contrast"
  const mat3 M = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 I = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  v = M * max(v, vec3(1e-6)); v = clamp(log2(v), -12.47393, 4.026069); v = (v + 12.47393) / 16.5;
  vec3 x2 = v * v, x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  float l = dot(v, vec3(0.2126, 0.7152, 0.0722)); v = l + (pow(max(v, 0.0), vec3(1.10)) * 1.03 - l) * uSat;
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
  } else c = texture(tScene, uv).rgb;
  if (uSharp > 0.0) { // undo the softness of upscaling
    vec3 n = texture(tScene, uv + vec2(0.0, uTx.y)).rgb, s = texture(tScene, uv - vec2(0.0, uTx.y)).rgb, e = texture(tScene, uv + vec2(uTx.x, 0.0)).rgb, w = texture(tScene, uv - vec2(uTx.x, 0.0)).rgb;
    vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
    c = clamp(c + (c * 4.0 - n - s - e - w) * uSharp, lo * 0.92, hi * 1.08);
  }
  c += texture(tBloom, uv).rgb * uBloom;
  c *= uExp;
  if (uTherm > 0.5) { float l = clamp(dot(c, vec3(0.333)), 0.0, 1.0); c = vec3(l) * vec3(0.93, 1.0, 0.97); c = pow(c, vec3(1.7)); }
  else { c = agx(c); c *= uGrade; }
  c = mix(vec3(0.0), c, mask);
  vec2 v = vUv - 0.5; float vig = 1.0 - dot(v, v) * 0.42 * (1.0 - uScope.w); c *= vig;
  if (uScope.w > 0.001) {
    vec3 sc = c * (1.0 - edge * 0.97);
    vec3 out_ = c * 0.018; // around the tube: almost black, a hint of the world
    c = mix(c, mix(out_, sc, inside), uScope.w);
  }
  c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(1.0, 0.35, 0.3), uHurt.x * smoothstep(0.1, 0.75, length(v)));
  c = pow(max(c * uFade, vec3(0.0)), vec3(1.0 / 2.2));
  vec3 h = fract(vec3(gl_FragCoord.xyx) * 0.1031 + uTime * 0.37); h += dot(h, h.yzx + 33.33); float g = fract((h.x + h.y) * h.z) - 0.5; c += g * 0.018; // fine grain, also hides banding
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
      uFog: { value: new THREE.Vector4(6e-5, 1, 0, 18) }, uTime: { value: 0 }, uWind: { value: new THREE.Vector4(1, 0, 0.4, 0) }, uClip: { value: -1e4 }, uThermal: { value: 0 }, uExposure: { value: 1 },
      uSh0: { value: null }, uSh1: { value: null }, uShM0: { value: I() }, uShM1: { value: I() }, uShP: { value: new THREE.Vector4(1 / 1024, 1 / 1024, 1, 0) }
    };
    this.fsCam = new THREE.Camera(); this.fsScene = new THREE.Scene();
    this.fsMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fsMesh.frustumCulled = false; this.fsScene.add(this.fsMesh);
    const mk = (f, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.mDown = mk(DOWN, { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uTh: { value: 0 } });
    this.mBlur = mk(BLUR, { tSrc: { value: null }, uTx: { value: new THREE.Vector2() } });
    this.C = {
      tScene: { value: null }, tBloom: { value: null }, tNoise: { value: null }, uRes: { value: new THREE.Vector2() }, uExp: { value: 1 }, uBloom: { value: 0.05 }, uTime: { value: 0 },
      uScope: { value: new THREE.Vector4(0, 0, 0.5, 0) }, uScopeOff: { value: new THREE.Vector4() }, uHurt: { value: new THREE.Vector3() }, uSat: { value: 1.12 }, uGrade: { value: new THREE.Vector3(1, 1, 1) },
      uSharp: { value: 0.12 }, uTherm: { value: 0 }, uTx: { value: new THREE.Vector2() }, uFade: { value: 1 }, uAspect: { value: 1 }
    };
    this.mComp = mk(COMP, this.C);
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.shCam = [0, 1].map(() => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900); c.layers.set(LAYER.SHADOW); return c; });
    this.shFocus = null;
    this.scale = 1; this.frame = 0; this.msaaOk = this.probe();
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
    this.U.uShP.value.x = 1 / this.q.sh[0]; this.U.uShP.value.y = 1 / this.q.sh[1];
    if (this.w) this.resize(this.w, this.h, this.dpr);
  }

  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr;
    const full = w * h * dpr * dpr;
    const cap = Math.min(1, Math.sqrt(this.q.px * this.scale / full));
    const outScale = Math.min(1, Math.sqrt(2.1e6 / full));
    const W = Math.max(2, Math.round(w * dpr * outScale)), H = Math.max(2, Math.round(h * dpr * outScale));
    this.r.setSize(W, H, false);
    const rw = Math.max(2, Math.round(w * dpr * cap)), rh = Math.max(2, Math.round(h * dpr * cap));
    if (this.rt && this.rt.width === rw && this.rt.height === rh) return;
    this.rt?.dispose(); this.b1?.dispose(); this.b2?.dispose(); this.b3?.dispose(); this.mir?.dispose();
    this.rt = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, samples: this.q.msaa, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
    const bw = Math.max(2, rw >> 2), bh = Math.max(2, rh >> 2), o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.b1 = new THREE.WebGLRenderTarget(bw, bh, o); this.b2 = new THREE.WebGLRenderTarget(bw >> 1, bh >> 1, o); this.b3 = new THREE.WebGLRenderTarget(bw >> 1, bh >> 1, o);
    this.mir = this.q.mirror ? new THREE.WebGLRenderTarget(Math.max(2, Math.round(rw * this.q.mirror)), Math.max(2, Math.round(rh * this.q.mirror)), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }) : null;
    this.C.uRes.value.set(rw, rh); this.C.uTx.value.set(1 / rw, 1 / rh); this.C.uAspect.value = w / h;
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
      if (i === 1 && !updateFar) continue;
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
  }

  mirror(waterY) {
    if (!this.mir) return;
    const c = this.cam, m = this.mirCam;
    m.fov = c.fov; m.near = c.near; m.far = c.far; m.updateProjectionMatrix();
    m.position.set(c.position.x, 2 * waterY - c.position.y, c.position.z);
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
    f.y *= -1; u.y *= -1;
    // a mirrored view keeps its up vector; the picture is flipped back when sampled
    const mm = new THREE.Matrix4().lookAt(new THREE.Vector3(), f, u.negate());
    m.quaternion.setFromRotationMatrix(mm); m.updateMatrixWorld();
    m.layers.set(LAYER.MAIN);
    this.U.uClip.value = waterY - 0.05;
    this.r.setRenderTarget(this.mir); this.r.clear(true, true, false); this.r.render(this.scene, m);
    this.U.uClip.value = -1e4;
    this.mirVP = this.mirVP || new THREE.Matrix4();
    this.mirVP.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
  }

  render(opts) {
    const r = this.r; this.frame++;
    r.info.reset();
    this.U.uCam.value.copy(opts.lod || this.cam.position);
    this.U.uExposure.value = this.C.uExp.value;
    if (opts.shadow) this.shadows(opts.shadow.center, opts.shadow.near, opts.shadow.far, opts.shadow.updateFar);
    if (opts.water) this.mirror(0);
    r.setRenderTarget(this.rt); r.clear(true, true, false);
    if (opts.beforeMain) opts.beforeMain();
    r.render(this.scene, this.cam);
    if (opts.viewModel) { r.clear(false, true, false); r.render(this.view, this.viewCam); }
    if (this.q.bloom) {
      const e = this.C.uExp.value;
      this.mDown.uniforms.tSrc.value = this.rt.texture; this.mDown.uniforms.uTx.value.set(1 / this.rt.width, 1 / this.rt.height); this.mDown.uniforms.uTh.value = 0.9 / e; this.pass(this.mDown, this.b1);
      this.mDown.uniforms.tSrc.value = this.b1.texture; this.mDown.uniforms.uTx.value.set(1 / this.b1.width, 1 / this.b1.height); this.mDown.uniforms.uTh.value = 0; this.pass(this.mDown, this.b2);
      for (let i = 0; i < 2; i++) {
        this.mBlur.uniforms.tSrc.value = this.b2.texture; this.mBlur.uniforms.uTx.value.set((1 + i) / this.b2.width, 0); this.pass(this.mBlur, this.b3);
        this.mBlur.uniforms.tSrc.value = this.b3.texture; this.mBlur.uniforms.uTx.value.set(0, (1 + i) / this.b2.height); this.pass(this.mBlur, this.b2);
      }
      this.C.tBloom.value = this.b2.texture;
    } else this.C.tBloom.value = this.black;
    this.C.tScene.value = this.rt.texture;
    this.pass(this.mComp, null);
  }
}

export { COMMON };
