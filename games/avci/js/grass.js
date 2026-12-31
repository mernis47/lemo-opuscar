// Blades of grass around the player, and around whatever a scope is looking at.
// Few and broad: no blade is ever thinner than the picture can show, so nothing flickers while the hunter walks,
// and each tuft grows and sinks at its own distance, so no patch ever jumps.
import * as THREE from '../lib/three.module.js';
import { wear } from './share.js';
import { COMMON, SHADOW } from './glsl.js';
import { mulberry, hash2 } from './noise.js';
import { LAYER } from './engine.js';
import { noiseAt } from './assets.js';
import { snowAt } from './snow.js';

const B = 10, BLADES = 12, BEASTS = 6; // block size in metres, blades in a tuft, animals that stand in trodden grass

const VERT = /* glsl */ `
in vec4 aB;  // offset x z in the tuft, facing, height
in vec4 aC;  // along the blade 0..1, side -1..1, bend, flower part
in vec4 iA;  // x y z in the block, rank * 4096 + size / 2
in vec4 iB;  // turn / pi, ground slope x z
in vec4 iC;  // tint, dryness, height left by poor soil
${COMMON}
${SHADOW}
uniform float uStalk;   // how many tufts carry a dry stalk
uniform vec4 uGr;       // fade start, fade end, height, amount of flowers
uniform vec4 uGs;       // all tufts stand up to here, half width, half width per metre that still fills a pixel, blades are straight from here
uniform float uEff; uniform float uNearCut; uniform vec4 uBlk; uniform float uSnowG; uniform vec4 uBeast[${BEASTS}];
uniform vec4 uMow; uniform float uMown; // the lane of the shooting range: where it begins, which way it runs; how short it is cut
uniform vec3 uBase; uniform vec3 uTip; uniform vec3 uTintDry;
centroid out vec3 vC;
void main(){
  float rk = floor(iA.w) / 4096.0, sz = fract(iA.w) * 2.0;
  vec3 b = vec3(iA.x + uBlk.x, iA.y, iA.z + uBlk.y);
  float d3 = distance(b, uCam), d = d3 * uEff, own = uGs.x / sqrt(max(rk, 1e-5));
  float fade = (1.0 - smoothstep(own * 0.72, own, d)) * (1.0 - smoothstep(uGr.x, uGr.y, d));
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vC = vec3(0.0);
  if (fade < 0.02) return;
  float turn = iB.x * PI, c = cos(turn), s = sin(turn), dry = iC.y;
  float wide = sqrt(clamp(d / uGs.x, 1.0, 7.0)); vec2 o = vec2(c * aB.x - s * aB.y, s * aB.x + c * aB.y) * sz * wide; // further off fewer tufts are drawn, but they spread wider: the meadow stays full
  float h = aB.w * uGr.z * sz * fade * iC.z * (1.0 + dry * 0.25);
  h *= smoothstep(uNearCut * 0.45, uNearCut, distance(b.xz + o, uCam.xz) + step(1.2, uCam.y - b.y) * 9.0);
  for (int i = 0; i < ${BEASTS}; i++) h *= 1.0 - uBeast[i].w * smoothstep(uBeast[i].z, uBeast[i].z * 0.55, distance(b.xz, uBeast[i].xy)); // trodden down around an animal
  if (uMown > 0.0) { vec2 q = b.xz - uMow.xy; float al = dot(q, uMow.zw); h *= 1.0 - uMown * smoothstep(-5.0, -3.0, al) * (1.0 - smoothstep(0.44, 0.52, abs(dot(q, vec2(-uMow.w, uMow.z))) / (al + 11.0))); }
  if (h < 0.015) return;
  vec2 W = b.xz + uOrg;
  float t = aC.x, ang = aB.z + turn, far = smoothstep(7.0, 36.0, d), soft = uCalm * 0.62;
  vec2 fd = vec2(cos(ang), sin(ang)), sd = vec2(-fd.y, fd.x);
  vec2 vr = normalize(vec2(uCam.z - b.z, b.x - uCam.x) + 1e-4); vr *= dot(sd, vr) < 0.0 ? -1.0 : 1.0; sd = normalize(mix(sd, vr, 0.40 + 0.60 * smoothstep(2.0, 9.0, d))); // never seen edge-on
  float gust = 0.5 + 0.28 * sin(dot(W, vec2(0.127863, 0.0961327)) - uTime * 1.05) + 0.22 * sin(dot(W, vec2(0.082938, 0.1130973)) - uTime * 0.65); // fixed directions that fit 20 km: W is large, and with the turning wind in here the whole meadow flickered
  float w = uWind.z * (0.18 + 0.62 * gust * gust) + 0.014 * sin(uTime * 1.3 + W.x * 0.9000663 + aB.x * 9.0) * (0.3 + uWind.z) * (1.0 - far); // slow waves, no quivering
  vec2 lean = fd * aC.z + uWind.xy * w * 0.95; float ll = min(length(lean), 1.05); lean = lean / max(length(lean), 1e-3) * ll;
  vec3 p = b + vec3(o.x, -(iB.y * o.x + iB.z * o.y), o.y);
  float dv = max(0.0, -(viewMatrix * vec4(b, 1.0)).z), wd = max(uGs.y * (0.78 + 0.44 * fract(aB.z * 3.7)) * (0.6 + 0.4 * sz) * sqrt(wide), dv * uGs.z), fl = 0.0; vec4 pt = vec4(textureLod(uNoise, W * 0.0137 + 0.31, 0.0).g, textureLod(uNoise, W * 0.0205, 0.0).gb, 0.0); // patches: tone of the green, where flowers grow, and which ones
  float kd = 0.0, code = aC.w; // depth from the camera itself: the bullet's view stands far from the hunter's eye
  if (code > 39.5) { // a dry stalk with its seed head
    float near = 1.0 - smoothstep(9.0, 21.0, d); if (step(1.0 - uStalk, fract(iC.x * 53.7 + 0.13)) * smoothstep(0.25, 0.5, iC.z) * near < 0.02) return;
    float H = h * 1.75; p.xz += lean * H * 0.42 * t * t + vr * aC.y * max(code > 40.5 ? 0.0052 : 0.0018, dv * uGs.z * (code > 40.5 ? 1.2 : 0.62)) * near; p.y += H * t * near; fl = 2.0;
  } else if (code > 0.5) { // a flower, only on some tufts: it looks up and a little toward the light
    fl = step(1.0 - uGr.w * 1.05 * smoothstep(0.44, 0.66, pt.y), fract(iC.x * 17.3)) * smoothstep(0.35, 0.6, iC.z); float near = 1.0 - smoothstep(19.0, 36.0, d); if (fl < 0.5 || near < 0.02) return;
    kd = pt.z + (fract(iC.x * 41.0) - 0.5) * 0.16; float hh = h * 1.12, disc = step(19.5, code), a = (disc > 0.5 ? (code - 20.0) * 1.0471976 : (code - 2.0) * (uGs.w > d ? 0.5235988 : 0.6283185)), lobe = kd > 0.60 ? 0.78 : 0.84;
    float r = code < 1.5 ? 0.0 : max(0.0125 * (0.75 + 0.9 * iC.x), dv * uGs.z * 1.25) * near * (disc > 0.5 ? 0.36 : mod(code, 2.0) < 0.5 ? 1.0 : lobe);
    p.y += hh * (1.0 - ll * ll * 0.4); p.xz += lean * hh * 0.8; vec2 q = vec2(cos(a), sin(a)) * r, vh = normalize(uCam.xz - b.xz + 1e-4);
    p += vec3(vr.x, 0.0, vr.y) * q.x + normalize(vec3(-vh.x, 0.95, -vh.y)) * q.y + normalize(vec3(vh.x * 0.95, 1.0, vh.y * 0.95)) * (disc > 0.5 || code < 1.5 ? 0.0035 : r * 0.22);
  } else { // bent near by, straight from where the simpler shape takes over
    float m = smoothstep(uGs.w * 0.70, uGs.w * 0.96, d);
    p.xz += sd * aC.y * wd * mix(1.0 - t * t, 1.0 - t, m) + lean * h * mix(t * t, t, m); p.y += h * t * (1.0 - 0.42 * ll * ll * mix(t, 1.0, m));
  }
  vec3 N = normalize(vec3(iB.y, 1.0, iB.z) + vec3(fd.x, 0.0, fd.y) * 0.34 * (1.0 - dry * 0.3) * (1.0 - far));
  float sh = sunShadow(b + vec3(o.x, h * t + 0.05, o.y), vec3(0.0, 1.0, 0.0)) * cloudSun(b);
  vec3 alb;
  if (fl > 1.5) alb = mix(vec3(0.20, 0.165, 0.075), code > 40.5 ? vec3(0.27, 0.195, 0.100) : vec3(0.29, 0.235, 0.125), t) * (0.80 + 0.3 * iC.x) * uTintDry;
  else if (fl > 0.5) { // daisies, buttercups, bellflowers, clover: each in its own patches, darker toward the middle
    bool eye = code < 1.5 || code > 19.5; vec3 petal = kd < 0.42 ? vec3(0.74, 0.74, 0.70) : kd < 0.52 ? vec3(0.80, 0.56, 0.03) : kd < 0.60 ? vec3(0.27, 0.17, 0.56) : vec3(0.50, 0.17, 0.34);
    alb = eye ? (kd < 0.42 ? vec3(0.62, 0.40, 0.03) : petal * vec3(0.55, 0.45, 0.40)) : petal * (0.80 + 0.35 * iC.x);
  }
  else {
    vec3 g = mix(uBase, uTip, t * t * 0.8 + 0.2 * t), dr = mix(vec3(0.115, 0.092, 0.036), vec3(0.34, 0.265, 0.125), t) * uTintDry;
    float dk = clamp(dry * 0.75 + (fract(iC.x * 23.7) - 0.72) * 0.9, 0.0, 1.0);
    vec3 tone = mix(vec3(0.88, 1.03, 1.12), vec3(1.12, 1.0, 0.84), smoothstep(0.30, 0.70, pt.x)); g *= tone; alb = mix(g, dr, dk) * (0.85 + 0.30 * iC.x);
    vec3 av = mix(mix(uBase, uTip, 0.52), vec3(0.241, 0.189, 0.086) * uTintDry, clamp(dry * 0.80 + 0.05, 0.0, 1.0)) * tone * 0.90; // the colour the ground takes beyond the blades
    alb = mix(alb, av * (0.80 + 0.36 * t), max(far * 0.80, soft));
    alb = mix(alb, vec3(0.8, 0.84, 0.9), uSnowG * smoothstep(0.35, 0.0, t) * 0.9);
  }
  vec3 v = normalize(uCam - p);
  float nl = clamp(dot(N, uSun) * 0.75 + 0.25, 0.0, 1.0), ao = mix(mix(0.52, 0.82, max(far, soft)), 1.0, smoothstep(0.0, 0.75, t)), tr = pow(clamp(dot(-v, uSun), 0.0, 1.0), 4.0), tl = mix(t, 0.55, soft);
  vec3 col = alb * (uSunCol * sh * (nl * (0.60 + 0.40 * tl) + tr * tl * 0.8) + ambient(vec3(0.0, 1.0, 0.0)) * ao * 1.15) / PI;
  vC = uThermal > 0.5 ? thermal(alb * 0.8, 0.0) : haze(col, p);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
// everything is worked out at the corners: thousands of small blades cost next to nothing to fill, and hidden ones nothing at all
const FRAG = /* glsl */ `
precision highp float; centroid in vec3 vC; out vec4 outColor;
void main(){ outColor = vec4(vC, 1.0); }`;

function tuft(segs, spread, seed, flower, stalk) {
  const r = mulberry(seed), a = [], c = [], ix = [];
  for (let k = 0; k < BLADES; k++) {
    const an = r() * 6.283, rr = Math.sqrt(r()) * spread, ox = Math.cos(an) * rr, oz = Math.sin(an) * rr, f = r() * 6.283, h = 0.15 + 0.26 * r() * r() + (r() < 0.2 ? 0.12 + 0.2 * r() : 0), bend = 0.12 + r() * 0.58;
    const b0 = a.length / 4;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      if (s < segs) { a.push(ox, oz, f, h, ox, oz, f, h); c.push(t, -1, bend, 0, t, 1, bend, 0); } else { a.push(ox, oz, f, h); c.push(1, 0, bend, 0); }
    }
    for (let s = 0; s < segs - 1; s++) { const q = b0 + s * 2; ix.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    const q = b0 + (segs - 1) * 2; ix.push(q, q + 1, q + 2);
  }
  if (flower) {
    const an = r() * 6.283, rr = r() * spread, ox = Math.cos(an) * rr, oz = Math.sin(an) * rr, h = 0.36 + r() * 0.12, fa = r() * 6, b0 = a.length / 4;
    // a scalloped ring of petals with a disc in the middle nearby, a small lozenge further off
    const ring = segs > 1 ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] : [2, 4.5, 7, 9.5]; a.push(ox, oz, fa, h); c.push(1, 0, 0.2, 1);
    for (const q of ring) { a.push(ox, oz, fa, h); c.push(1, 0, 0.2, q); } ring.forEach((_, i) => ix.push(b0, b0 + 1 + i, b0 + 1 + ((i + 1) % ring.length)));
    if (segs > 1) { const m = a.length / 4; a.push(ox, oz, fa, h); c.push(1, 0, 0.2, 1); for (let q = 0; q < 6; q++) { a.push(ox, oz, fa, h); c.push(1, 0, 0.2, 20 + q); ix.push(m, m + 1 + q, m + 1 + ((q + 1) % 6)); } }
    if (segs > 1) { const e = a.length / 4; a.push(ox, oz, fa, h * 1.12, ox, oz, fa, h * 1.12, ox, oz, fa, h * 1.12); c.push(0, -1, 0.2, 0, 0, 1, 0.2, 0, 1, 0, 0.2, 0); ix.push(e, e + 1, e + 2); }
  }
  if (stalk && segs > 1) {
    const an = r() * 6.283, rr = r() * spread, ox = Math.cos(an) * rr, oz = Math.sin(an) * rr, h = 0.40 + r() * 0.1, fa = r() * 6, e = a.length / 4;
    for (const [t, s, w] of [[0, -1, 40], [0, 1, 40], [0.88, 0, 40], [0.80, 0, 41], [0.87, 1, 41], [1.02, 0, 41], [0.87, -1, 41]]) { a.push(ox, oz, fa, h); c.push(t, s, 0.3, w); } ix.push(e, e + 1, e + 2, e + 3, e + 4, e + 5, e + 3, e + 5, e + 6);
  }
  return { aB: new THREE.Float32BufferAttribute(a, 4), aC: new THREE.Float32BufferAttribute(c, 4), position: new THREE.Float32BufferAttribute(new Float32Array(a.length / 4 * 3), 3), ix: new THREE.BufferAttribute(new Uint16Array(ix), 1) };
}

export class Grass {
  constructor(engine, terrain, land, season) {
    this.E = engine; this.T = terrain; this.land = land; this.S = season;
    this.group = new THREE.Group(); engine.scene.add(this.group);
    const q = engine.q.grass, w = season.snow > 0; this.white = w; // in snow only a few stalks stand out, in patches and close by, so that nothing hides on the white land
    this.N = Math.round((w ? 330 : 1250) * q); this.d0 = 6.2; this.far = w ? 32 : 58 + 18 * q; this.near = 15;
    this.gu = {
      uGr: { value: new THREE.Vector4(w ? 15 : this.far * 0.70, this.far, season.bladeH, season.flowers) }, uGs: { value: new THREE.Vector4(this.d0, 0.0072 / Math.sqrt(q), 0.0015, this.near) },
      uStalk: { value: season.stalks }, uEff: { value: 1 }, uNearCut: { value: 0.9 }, uSnowG: { value: w ? 1 : 0 }, uBeast: { value: Array.from({ length: BEASTS }, () => new THREE.Vector4(0, 0, 1, 0)) },
      uMow: { value: new THREE.Vector4(0, 0, 0, 1) }, uMown: { value: 0 },
      uBase: { value: new THREE.Vector3().fromArray(season.blade) }, uTip: { value: new THREE.Vector3().fromArray(season.bladeTip) }, uTintDry: { value: new THREE.Vector3().fromArray(season.dry) }
    };
    const fl = season.flowers > 0; this.geo = [tuft(2, 0.34, 3, fl, true), tuft(1, 0.34, 3, fl)];
    this.pool = []; this.live = new Map(); this.turn = 0;
  }

  make() {
    const n = this.N, A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), C = new THREE.InstancedBufferAttribute(new Int8Array(n * 4), 4, true), D = new THREE.InstancedBufferAttribute(new Uint8Array(n * 4), 4, true);
    const blk = new THREE.Vector4(), ball = new THREE.Sphere(new THREE.Vector3(), 9), mat = this.mat || (this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...this.E.U, ...this.gu, uBlk: { value: blk } } }));
    const m = this.geo.map((s) => {
      const g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'aB', 'aC']) g.setAttribute(k, s[k]); g.setIndex(s.ix); g.setAttribute('iA', A); g.setAttribute('iB', C); g.setAttribute('iC', D); g.boundingSphere = ball; g.instanceCount = 0;
      const o = wear(new THREE.Mesh(g), mat, { uBlk: { value: blk } }); o.matrixAutoUpdate = false; o.renderOrder = 8; o.layers.set(LAYER.NOMIRROR); o.visible = false; this.group.add(o); return o;
    });
    return { A, C, D, m, blk, ball, cum: new Uint16Array(n + 1), done: 0, q: 0, y0: 1e9, y1: -1e9, at: null };
  }

  // the finest ground now drawn at a place
  tile(x, z) { const T = this.T; for (let l = 0; l < 3; l++) { const S = 64 << l, t = T.tiles.get(T.key(l, Math.floor(x / S), Math.floor(z / S))); if (t && t.h && t.next) return t; } return null; }

  start(b, i, j) {
    b.i = i; b.j = j; b.done = b.q = 0; b.y0 = 1e9; b.y1 = -1e9; b.at = this.tile((i + 0.5) * B, (j + 0.5) * B);
    b.f = [0, 0, 0, 0]; for (let c = 0; c < 4; c++) { const x = (i + (c & 1)) * B, z = (j + (c >> 1)) * B; b.f[c] = this.land.forest(x, z, this.T.heightAt(x, z), 0.2); }
    b.s1 = hash2(i, j, 71); b.s2 = hash2(i, j, 72); this.place(b);
  }

  // tufts are laid out in order of rank: the first few are spread over the whole block, the next ones fill the gaps
  fill(b, to) {
    const { i, j, f } = b, T = this.T, A = b.A.array, C = b.C.array, D = b.D.array, lit = this.S.litter * 0.22, x0 = i * B, z0 = j * B, from = b.q, cl = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
    let t = null, tx = 1e9, tz = 1e9; const H = (x, z) => { const a = Math.floor(x / 64), c = Math.floor(z / 64); if (a !== tx || c !== tz) { tx = a; tz = c; t = this.tile(x, z); } return t ? T.sample(t, x, z) : this.land.height(x, z); };
    let q = b.q;
    for (let k = b.done; k < to; k++) {
      b.cum[k + 1] = q; const r1 = hash2(k, i, 11 + j), r2 = hash2(k, j, 23 + i), r3 = hash2(k, i * 7 + j, 37);
      const u = (b.s1 + k * 0.7548776662466927 + (r1 - 0.5) * 0.05) % 1, v = (b.s2 + k * 0.5698402909980532 + (r2 - 0.5) * 0.05) % 1, x = x0 + (u + 1) % 1 * B, z = z0 + (v + 1) % 1 * B;
      if (this.white && r2 > 0.05 + 0.95 * cl((noiseAt(x * 0.031 + 0.2, z * 0.031 + 0.6, 1) - 0.585) * 7)) continue;
      const h = H(x, z); if (h < 0.35) continue;
      const nx = (h - H(x + 0.6, z)) / 0.6, nz = (h - H(x, z + 0.6)) / 0.6, sl = Math.hypot(nx, nz); if (sl > 0.85) continue;
      const fo = (f[0] * (1 - u) + f[1] * u) * (1 - v) + (f[2] * (1 - u) + f[3] * u) * v; if (r3 < Math.min(0.78, fo * 1.15 - 0.12)) continue; // thin and low, but not gone, under the trees
      if (!this.white && h > this.S.snowLine - 235 && snowAt(this.S, x, z, h, nx, nz) > 0.35) continue;
      const n1r = noiseAt(x * 0.0137 + 0.31, z * 0.0137 + 0.31, 0), n2g = noiseAt(x * 0.093 + 0.7, z * 0.093 + 0.7, 1), jit = (n1r - 0.5) * 0.5 + (n2g - 0.5) * 0.35;
      const dv = (noiseAt(x * 0.0021, z * 0.0021, 1) * 0.55 + noiseAt(x * 0.0137 + 0.31, z * 0.0137 + 0.31, 2) * 0.45 + jit * 0.3 + lit - 0.36) / 0.36, sv = (noiseAt(x * 0.0137 + 0.31, z * 0.0137 + 0.31, 1) + jit * 0.55 - 0.77) / 0.25;
      const size = (0.82 + 0.45 * r1) * (1 - fo * 0.42) * Math.min(1, 0.4 + h * 0.5) * (1 - sl * 0.4) * (h > 430 ? Math.max(0, 1 - (h - 430) / 160) : 1); if (size < 0.1) continue;
      const e = q++ * 4; A[e] = x - x0; A[e + 1] = h - 0.02; A[e + 2] = z - z0; A[e + 3] = Math.min(4095, Math.floor((k + 0.5) / this.N * 4096)) + Math.min(0.998, size / 2);
      C[e] = (r3 * 2 - 1) * 127; C[e + 1] = Math.max(-1, Math.min(1, nx)) * 127; C[e + 2] = Math.max(-1, Math.min(1, nz)) * 127; D[e] = hash2(k, i, 53 + j) * 255; D[e + 1] = cl(dv - fo * 0.7) * 255; D[e + 2] = cl((1 - 0.62 * cl(sv)) * (0.62 + 0.75 * noiseAt(x * 0.093 + 0.7, z * 0.093 + 0.7, 0))) * 255;
      b.cum[k + 1] = q; if (h < b.y0) b.y0 = h; if (h > b.y1) b.y1 = h;
    }
    b.done = to; b.q = q; if (q > from) { for (const a of [b.A, b.C, b.D]) { a.addUpdateRange(from * 4, (q - from) * 4); a.needsUpdate = true; } this.place(b); }
  }

  place(b) { const o = this.T.origin; b.blk.set(b.i * B - o.x, b.j * B - o.z, 0, 0); const n = b.q > 0; b.ball.center.set(b.blk.x + B / 2, n ? (b.y0 + b.y1) / 2 + 0.3 : 0, b.blk.y + B / 2); b.ball.radius = 7.8 + (n ? (b.y1 - b.y0) / 2 : 0); }
  setOrigin() { for (const b of this.live.values()) this.place(b); }
  refresh() { this.stale = true; }
  // the animals in view: [x, z, radius] in world coordinates
  around(list) { const o = this.T.origin; this.gu.uBeast.value.forEach((v, i) => { const a = list[i]; if (a) v.set(a[0] - o.x, a[1] - o.z, a[2], a[3] ?? 0.62); else v.w = 0; }); }

  update(eye, camera, zoom, budget = 5) {
    const E = this.E, gs = this.gu.uGs.value, scoped = zoom >= 1.3; this.gu.uEff.value = 1 / zoom; this.gu.uNearCut.value = scoped ? 2.2 * Math.sqrt(zoom) : 0.9; gs.z = 1.3 * 2 * Math.tan(camera.fov * Math.PI / 360) / (E.rt ? E.rt.height : 700);
    // through a scope the ground is seen almost flat and blades hide each other: a third of them looks the same
    const thin = (scoped ? 0.66 : 1) * (E.lean ? 0.7 : 1), far = this.far * thin, d0 = this.d0 * (scoped ? zoom ** -0.25 : 1), gr = this.gu.uGr.value, near = scoped ? 9 : this.near; gs.x = d0; gs.w = near; gr.x = this.far * (this.white ? 0.47 : 0.70) * thin; gr.y = far;
    const want = [], seen = new Set(), gap = (i, j) => Math.hypot(Math.max(i * B - eye.x, 0, eye.x - (i + 1) * B), Math.max(j * B - eye.z, 0, eye.z - (j + 1) * B));
    const add = (i, j) => { const k = i + ':' + j; if (seen.has(k)) return; seen.add(k); const d = gap(i, j) / zoom; if (d < far) want.push([k, i, j, d]); };
    if (!scoped) { const c = Math.ceil(far / B), ci = Math.floor(eye.x / B), cj = Math.floor(eye.z / B); for (let j = cj - c; j <= cj + c; j++) for (let i = ci - c; i <= ci + c; i++) add(i, j); }
    else { // the strip of ground inside the scope
      const dir = this.dir || (this.dir = new THREE.Vector3()), ball = this.ball || (this.ball = new THREE.Sphere(new THREE.Vector3(), 12)), o = this.T.origin; camera.getWorldDirection(dir);
      const l = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / l, dz = dir.z / l, tan = Math.tan(Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.hypot(1, camera.aspect))) * 1.15, R = far * zoom;
      for (let t = 5; t < R && want.length < 150; t += B * 0.8) for (let s = -tan * t - B; s <= tan * t + B; s += B * 0.8) { const x = eye.x + dx * t - dz * s, z = eye.z + dz * t + dx * s, i = Math.floor(x / B), j = Math.floor(z / B); if (seen.has(i + ':' + j)) continue; ball.center.set((i + 0.5) * B - o.x, this.T.heightAt((i + 0.5) * B, (j + 0.5) * B), (j + 0.5) * B - o.z); if (this.T.frustum.intersectsSphere(ball)) add(i, j); }
    }
    want.sort((a, b) => a[3] - b[3]); const keep = new Set(want.map((w) => w[0]));
    for (const [k, b] of this.live) if (!keep.has(k) || this.stale) { this.live.delete(k); b.m[0].visible = b.m[1].visible = false; this.pool.push(b); } this.stale = false;
    const box = this.box || (this.box = new THREE.Box3()); let room = budget * 260, left = 0; const N = this.N, need = (d) => d <= d0 ? N : Math.min(N, Math.ceil(N * (d0 / d) ** 2) + 1);
    for (const [k, i, j, d] of want) {
      let b = this.live.get(k); if (!b) { if (room <= 0) { left++; continue; } b = this.pool.pop() || this.make(); this.start(b, i, j); this.live.set(k, b); room -= 12; }
      const to = need(Math.max(0, d - 2.5 / zoom)); if (b.done < to) { if (room > 0) { const n = Math.min(to, b.done + Math.max(room, 40)); room -= n - b.done; this.fill(b, n); } if (b.done < need(d)) left++; }
      // a snug box: through a scope the full blocks at one's feet lie just below the picture
      box.min.set(b.blk.x - 0.3, b.y0 - 0.2, b.blk.y - 0.3); box.max.set(b.blk.x + B + 0.3, b.y1 + 0.7, b.blk.y + B + 0.3);
      const n = b.q > 0 && this.T.frustum.intersectsBox(box) ? b.cum[Math.min(b.done, need(d))] : 0, close = d < near; b.m[0].geometry.instanceCount = b.m[1].geometry.instanceCount = n; b.m[0].visible = n > 0 && close; b.m[1].visible = n > 0 && !close;
    }
    // finer ground may have arrived under a block that was filled earlier
    if (want.length) for (let r = 0; r < 6; r++) { const b = this.live.get(want[this.turn++ % want.length][0]); if (b && b.done && b.at !== this.tile((b.i + 0.5) * B, (b.j + 0.5) * B)) { const n = b.done; this.start(b, b.i, b.j); this.fill(b, n); } }
    this.left = left;
  }

  dispose() { this.E.scene.remove(this.group); for (const b of [...this.live.values(), ...this.pool]) { for (const m of b.m) m.geometry.dispose(); } this.mat?.dispose(); }
}
