// Real blades of grass around the player, and around whatever a scope is looking at.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { mulberry, hash2 } from './noise.js';
import { LAYER } from './engine.js';
import { noiseAt } from './assets.js';
import { snowAt } from './snow.js';

const B = 8; // block size in metres

const VERT = /* glsl */ `
in vec4 aB;  // offset x z in the tuft, facing, height
in vec4 aC;  // along the blade 0..1, side -1..1, bend, flower part
in vec4 iA;  // x y z size
in vec4 iB;  // turn, tint, ground slope x z
in vec2 iC;  // dryness, height left by bare soil
${COMMON}
${SHADOW}
uniform vec4 uGr;       // fade start, fade end, height, amount of flowers
uniform float uEff; uniform float uNearCut; uniform vec4 uBlk; uniform float uLitter; uniform float uSnowG;
centroid out vec3 vP; centroid out vec4 vC; centroid out vec4 vL; centroid out vec2 vF;
void main(){
  vec3 b = iA.xyz + vec3(uBlk.x, 0.0, uBlk.y);
  float c = cos(iB.x), s = sin(iB.x);
  vec2 o = vec2(c * aB.x - s * aB.y, s * aB.x + c * aB.y) * iA.w;
  vec2 W = b.xz + uOrg;
  float d = distance(b, uCam) * uEff;
  float fade = 1.0 - smoothstep(uGr.x, uGr.y, d + 5.0 * (iB.y - 0.5));
  float dry = iC.x, soil = 1.0 - iC.y;
  float h = aB.w * uGr.z * iA.w * fade * iC.y * (1.0 + dry * 0.25);
  h *= smoothstep(uNearCut * 0.45, uNearCut, distance(b.xz + o, uCam.xz) + step(1.2, uCam.y - b.y) * 9.0);
  float t = aC.x, ang = aB.z + iB.x;
  vec2 fd = vec2(cos(ang), sin(ang)), sd = vec2(-fd.y, fd.x);
  float ph = W.x * 0.31 + W.y * 0.23;
  float gust = 0.5 + 0.28 * sin(dot(W, uWind.xy) * 0.19 - uTime * 1.5) + 0.22 * sin(dot(W, vec2(0.083, 0.113)) - uTime * 0.9);
  float w = uWind.z * (0.18 + 1.15 * gust * gust) + 0.035 * sin(uTime * 2.6 + ph * 3.0 + aB.x * 9.0) * (0.3 + uWind.z);
  vec2 lean = fd * aC.z + uWind.xy * w * 0.95; float ll = min(length(lean), 1.05); lean = lean / max(length(lean), 1e-3) * ll;
  vec3 p = b + vec3(o.x, -(iB.z * o.x + iB.w * o.y), o.y);
  float wd = (0.0050 + 0.00042 * min(d, 90.0)) * iA.w * (0.75 + 0.5 * fract(aB.z * 3.7));
  float fl = 0.0;
  if (aC.w > 0.5) { // a flower head on a stem, only in some tufts
    fl = step(1.0 - uGr.w * 0.42, fract(iB.y * 17.3)) * (1.0 - soil) * step(0.02, fade);
    vec2 q = vec2(floor(aC.w * 0.5 - 0.5) * 2.0 - 1.0, mod(aC.w - 1.0, 2.0) * 2.0 - 1.0); float r = 0.0135 * fl * (0.8 + iB.y);
    float hh = h * 1.12; p.y += hh * (1.0 - ll * ll * 0.4); p.xz += lean * hh * 0.8;
    vec3 vr = normalize(vec3(uCam.z - p.z, 0.0, p.x - uCam.x)); p += vr * q.x * r + vec3(0.0, 0.75, 0.0) * q.y * r; vF = q;
  } else {
    p.xz += sd * aC.y * wd * (1.0 - t * t) + lean * h * t * t; p.y += h * t * (1.0 - 0.42 * ll * ll * t); vF = vec2(0.0);
  }
  vP = p;
  vec3 N = normalize(vec3(iB.z, 1.0, iB.w) + vec3(fd.x, 0.0, fd.y) * 0.38 * (1.0 - dry * 0.3));
  vC = vec4(t, dry, iB.y, fl);
  float sh = sunShadow(b + vec3(o.x, h * t + 0.05, o.y), vec3(0.0, 1.0, 0.0));
  vL = vec4(N, sh);
  gl_Position = h < 0.012 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAG = /* glsl */ `
precision highp float;
centroid in vec3 vP; centroid in vec4 vC; centroid in vec4 vL; centroid in vec2 vF; out vec4 outColor;
${COMMON}
uniform vec3 uBase; uniform vec3 uTip; uniform vec3 uTintDry; uniform float uSnowG;
void main(){
  if (vP.y < uClip) discard;
  float t = clamp(vC.x, 0.0, 1.0); vec3 alb; // blades thinner than a pixel can carry values from outside their ends
  if (vC.w > 0.5 && dot(vF, vF) > 0.0001) {
    float r = length(vF), a = atan(vF.y, vF.x); if (r > 0.62 + 0.34 * cos(a * 5.0 + vC.z * 6.0)) discard;
    float k = fract(vC.z * 41.0); vec3 pc = k < 0.35 ? vec3(0.75, 0.76, 0.72) : k < 0.62 ? vec3(0.80, 0.55, 0.04) : k < 0.82 ? vec3(0.30, 0.16, 0.55) : vec3(0.62, 0.08, 0.07);
    alb = mix(vec3(0.55, 0.38, 0.03), pc, smoothstep(0.22, 0.34, r));
  } else {
    vec3 g = mix(uBase, uTip, t * t * 0.8 + 0.2 * t);
    vec3 dr = mix(vec3(0.115, 0.092, 0.036), vec3(0.34, 0.265, 0.125), t) * uTintDry;
    alb = mix(g, dr, clamp(vC.y * 0.75 + (fract(vC.z * 23.7) - 0.72) * 0.9, 0.0, 1.0)) * (0.78 + 0.44 * vC.z);
    alb = mix(alb, vec3(0.8, 0.84, 0.9), uSnowG * smoothstep(0.35, 0.0, t) * 0.9);
  }
  vec3 N = normalize(vL.xyz), v = normalize(uCam - vP);
  float nl = clamp(dot(N, uSun) * 0.75 + 0.25, 0.0, 1.0);
  float ao = mix(0.34, 1.0, smoothstep(0.0, 0.75, t));
  float tr = pow(clamp(dot(-v, uSun), 0.0, 1.0), 4.0);
  vec3 col = alb * (uSunCol * vL.w * (nl * (0.45 + 0.55 * t) + tr * t * 1.1) + ambient(vec3(0.0, 1.0, 0.0)) * ao) / PI;
  col += uSunCol * vL.w * pow(max(0.0, dot(normalize(v + uSun), N)), 24.0) * 0.012 * t;
  if (uThermal > 0.5) { outColor = vec4(thermal(alb * 0.8, 0.0), 1.0); return; }
  outColor = vec4(haze(col, vP), 1.0);
}`;

function tuft(n, segs, spread, seed, flower) {
  const r = mulberry(seed), a = [], c = [], ix = [];
  for (let k = 0; k < n; k++) {
    const an = r() * 6.283, rr = Math.sqrt(r()) * spread, ox = Math.cos(an) * rr, oz = Math.sin(an) * rr, f = r() * 6.283, h = 0.13 + 0.26 * r() * r() + (r() < 0.16 ? 0.14 + 0.2 * r() : 0), bend = 0.12 + r() * 0.62;
    const b0 = a.length / 4;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      if (s < segs) { a.push(ox, oz, f, h, ox, oz, f, h); c.push(t, -1, bend, 0, t, 1, bend, 0); } else { a.push(ox, oz, f, h); c.push(1, 0, bend, 0); }
    }
    for (let s = 0; s < segs - 1; s++) { const q = b0 + s * 2; ix.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    const q = b0 + (segs - 1) * 2; ix.push(q, q + 1, q + 2);
  }
  if (flower) for (let k = 0; k < flower; k++) {
    const an = r() * 6.283, rr = r() * spread, ox = Math.cos(an) * rr, oz = Math.sin(an) * rr, h = 0.34 + r() * 0.2, b0 = a.length / 4, fa = r() * 6;
    for (let q = 1; q <= 4; q++) { a.push(ox, oz, fa, h); c.push(1, 0, 0.2, q); }
    ix.push(b0, b0 + 1, b0 + 3, b0, b0 + 3, b0 + 2);
    a.push(ox, oz, fa, h * 1.12, ox, oz, fa, h * 1.12, ox, oz, fa, h * 1.12); c.push(0, -1, 0.2, 0, 0, 1, 0.2, 0, 1, 0, 0.2, 0); ix.push(b0 + 4, b0 + 5, b0 + 6); // its stem
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('aB', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(ix);
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(a.length / 4 * 3), 3));
  return g;
}

export class Grass {
  constructor(engine, terrain, land, season) {
    this.E = engine; this.T = terrain; this.land = land; this.S = season;
    this.group = new THREE.Group(); engine.scene.add(this.group);
    const q = engine.q.grass, w = season.snow > 0;
    this.den = w ? 0.28 : 1; this.white = w; // in snow only a few stalks stand out, in patches and close by, so that nothing hides on the white land
    this.gu = {
      uGr: { value: new THREE.Vector4(w ? 14 : q > 0.6 ? 58 : 30, w ? 31 : q > 0.6 ? 86 : 46, season.bladeH, season.flowers) }, uEff: { value: 1 }, uNearCut: { value: 0.9 }, uLitter: { value: season.litter }, uSnowG: { value: w ? 1 : 0 },
      uBase: { value: new THREE.Vector3().fromArray(season.blade) }, uTip: { value: new THREE.Vector3().fromArray(season.bladeTip) }, uTintDry: { value: new THREE.Vector3().fromArray(season.dry) }
    };
    this.geo = [tuft(Math.round(26 + 30 * q), 2, 0.36, 3, season.flowers > 0 ? 3 : 0), tuft(Math.round(22 + 22 * q), 1, 0.66, 9, season.flowers > 0 ? 1 : 0), tuft(Math.round(15 + 7 * q), 1, 1.05, 21, 0)];
    this.n = [Math.round(8 / 0.42), Math.round(8 / 0.76), Math.round(8 / 1.12)];
    this.far = w ? 31 : q > 0.6 ? 86 : 46; this.mid = 44; this.near = 15;
    this.pool = [[], [], []]; this.live = new Map();
  }

  make(l) {
    const cap = this.n[l] * this.n[l], g = new THREE.InstancedBufferGeometry(), s = this.geo[l];
    for (const k of ['position', 'aB', 'aC']) g.setAttribute(k, s.attributes[k]); g.setIndex(s.index);
    const A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), D = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    g.setAttribute('iA', A); g.setAttribute('iB', C); g.setAttribute('iC', D); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 7);
    const blk = new THREE.Vector4();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...this.E.U, ...this.gu, uBlk: { value: blk } } }));
    m.matrixAutoUpdate = false; m.renderOrder = 8; m.layers.set(LAYER.NOMIRROR); this.group.add(m);
    return { g, A, C, D, m, blk, l };
  }

  fill(b, i, j) {
    const n = this.n[b.l], st = B / n, x0 = i * B, z0 = j * B, T = this.T, A = b.A.array, C = b.C.array, D = b.D.array, lit = this.S.litter * 0.22;
    const H = (x, z) => T.heightAt(x, z);
    const f = [0, 0, 0, 0]; let q = 0;
    for (let c = 0; c < 4; c++) { const x = x0 + (c & 1) * B, z = z0 + (c >> 1) * B, h = H(x, z); f[c] = this.land.forest(x, z, h, 0.2); }
    let y0 = 1e9, y1 = -1e9;
    for (let b2 = 0; b2 < n; b2++) for (let a = 0; a < n; a++) {
      const gx = i * n + a, gz = j * n + b2, r1 = hash2(gx, gz, 11 + b.l), r2 = hash2(gx, gz, 23), r3 = hash2(gx, gz, 37), r4 = hash2(gx, gz, 41);
      if (r4 > this.den) continue;
      const x = x0 + (a + r1) * st, z = z0 + (b2 + r2) * st; if (this.white && r4 > this.den * (0.05 + 0.95 * Math.min(1, Math.max(0, (noiseAt(x * 0.031 + 0.2, z * 0.031 + 0.6, 1) - 0.585) * 7)))) continue; const h = H(x, z);
      if (h < 0.35) continue;
      const sx = H(x + 0.6, z) - h, sz = H(x, z + 0.6) - h, nx = -sx / 0.6, nz = -sz / 0.6, sl = Math.hypot(nx, nz);
      if (sl > 0.85) continue;
      const u = (a + r1) / n, v = (b2 + r2) / n, fo = (f[0] * (1 - u) + f[1] * u) * (1 - v) + (f[2] * (1 - u) + f[3] * u) * v;
      if (r3 < fo * 1.15 - 0.12) continue;
      if (!this.white && h > this.S.snowLine - 235 && snowAt(this.S, x, z, h, nx, nz) > 0.35) continue;
      const k = q++ * 4;
      A[k] = x - x0; A[k + 1] = h - 0.02; A[k + 2] = z - z0; A[k + 3] = (0.8 + 0.5 * r4 / this.den) * (1 - fo * 0.35) * Math.min(1, 0.4 + h * 0.5) * (1 - sl * 0.4) * (h > 430 ? Math.max(0, 1 - (h - 430) / 160) : 1);
      C[k] = r3 * 6.283; C[k + 1] = hash2(gx, gz, 53); C[k + 2] = nx; C[k + 3] = nz;
      const n1r = noiseAt(x * 0.0137 + 0.31, z * 0.0137 + 0.31, 0), n2g = noiseAt(x * 0.093 + 0.7, z * 0.093 + 0.7, 1), jit = (n1r - 0.5) * 0.5 + (n2g - 0.5) * 0.35;
      const dv = (noiseAt(x * 0.0021, z * 0.0021, 1) * 0.55 + noiseAt(x * 0.0137 + 0.31, z * 0.0137 + 0.31, 2) * 0.45 + jit * 0.3 + lit - 0.36) / 0.36, sv = (noiseAt(x * 0.0137 + 0.31, z * 0.0137 + 0.31, 1) + jit * 0.55 - 0.66) / 0.26;
      D[k / 2] = Math.min(1, Math.max(0, dv)); D[k / 2 + 1] = (1 - 0.8 * Math.min(1, Math.max(0, sv))) * (0.62 + 0.75 * noiseAt(x * 0.093 + 0.7, z * 0.093 + 0.7, 0));
      if (h < y0) y0 = h; if (h > y1) y1 = h;
    }
    b.g.instanceCount = q; b.m.visible = q > 0; b.i = i; b.j = j; b.y = q ? (y0 + y1) / 2 : 0;
    b.g.boundingSphere.radius = 6.5 + (q ? (y1 - y0) / 2 : 0);
    b.A.needsUpdate = b.C.needsUpdate = b.D.needsUpdate = true;
    this.place(b);
  }

  place(b) { const o = this.T.origin; b.blk.set(b.i * B - o.x, b.j * B - o.z, 0, 0); b.g.boundingSphere.center.set(b.blk.x + B / 2, b.y + 0.3, b.blk.y + B / 2); }
  setOrigin() { for (const b of this.live.values()) this.place(b); }
  refresh() { this.stale = true; }

  update(eye, camera, zoom, budget = 5) {
    this.gu.uEff.value = 1 / zoom; this.gu.uNearCut.value = zoom > 1.3 ? 2.2 * Math.sqrt(zoom) : 0.9;
    const dir = this.dir || (this.dir = new THREE.Vector3()); camera.getWorldDirection(dir);
    const want = [], half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect)), R = this.far * zoom;
    const add = (i, j, eff, l) => want.push([i, j, eff, l]);
    if (zoom < 1.3) {
      const c = Math.ceil(this.far / B), ci = Math.floor(eye.x / B), cj = Math.floor(eye.z / B);
      for (let j = cj - c; j <= cj + c; j++) for (let i = ci - c; i <= ci + c; i++) {
        const d = Math.hypot((i + 0.5) * B - eye.x, (j + 0.5) * B - eye.z); if (d < this.far + 3) add(i, j, d, d < this.near ? 0 : d < this.mid ? 1 : 2);
      }
    } else { // the strip of ground inside the scope
      const l = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / l, dz = dir.z / l, tan = Math.tan(half) * 1.15, seen = new Set();
      for (let t = 6; t < R; t += B * 0.8) for (let s = -tan * t - B; s <= tan * t + B; s += B * 0.8) {
        const x = eye.x + dx * t - dz * s, z = eye.z + dz * t + dx * s, i = Math.floor(x / B), j = Math.floor(z / B), k = i + ':' + j; if (seen.has(k)) continue; seen.add(k);
        { const e = Math.hypot((i + 0.5) * B - eye.x, (j + 0.5) * B - eye.z) / zoom; add(i, j, e, e < 34 ? 1 : 2); }
      }
      want.sort((a, b) => a[2] - b[2]); if (want.length > 150) want.length = 150;
    }
    const keep = new Set();
    for (const w of want) keep.add(w[3] + ':' + w[0] + ':' + w[1]);
    for (const [k, b] of this.live) if (!keep.has(k) || this.stale) { this.live.delete(k); b.m.visible = false; this.pool[b.l].push(b); }
    this.stale = false;
    want.sort((a, b) => a[2] - b[2]);
    let left = 0;
    for (const w of want) {
      const k = w[3] + ':' + w[0] + ':' + w[1]; if (this.live.has(k)) continue;
      if (budget-- <= 0) { left++; continue; }
      const b = this.pool[w[3]].pop() || this.make(w[3]); this.fill(b, w[0], w[1]); this.live.set(k, b);
    }
    this.left = left;
  }

  dispose() { this.E.scene.remove(this.group); for (const b of [...this.live.values(), ...this.pool[0], ...this.pool[1], ...this.pool[2]]) { b.g.dispose(); b.m.material.dispose(); } }
}
