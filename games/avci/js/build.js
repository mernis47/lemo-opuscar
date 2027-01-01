// What the hunter builds in the game of staying alive: a camp fire, a lean-to, a hut of logs and a hearth. How they are put together piece by piece, how they are drawn, where their walls stand and how warm they keep.
import * as THREE from '../lib/three.module.js';
import { Build, CELL } from './treekit.js';
import { T_VERT, T_FRAG, SH_FRAG } from './plants.js';
import { Flame } from './timber.js';
import { PROP } from './tile-build.js';
import { LAYER } from './engine.js';
import { mulberry } from './noise.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2, CH = 256;
// need: what goes into it, in this order. half: half its width and depth; reach: how far away it is begun; fall: how much the ground under it may rise
export const PLANS = {
  fire: { name: 'Kamp ateşi', icon: 'flame', need: [['stone', 4], ['stick', 4]], half: [0.55, 0.55], reach: 1.7, fall: 0.42, hot: 1 },
  lean: { name: 'Çardak', icon: 'camp', need: [['log', 3], ['stick', 8], ['fibre', 6]], half: [1.6, 1.25], reach: 3.1, fall: 0.85 },
  hut: { name: 'Kulübe', icon: 'cabin', need: [['stone', 8], ['log', 20], ['sand', 6], ['stick', 10]], half: [1.8, 2.1], reach: 4.6, fall: 0.8 },
  hearth: { name: 'Ocak', icon: 'hearth', need: [['stone', 12], ['sand', 6]], half: [0.75, 0.75], reach: 1.9, fall: 0.42, hot: 1 }
};
export const total = (k) => PLANS[k].need.reduce((n, q) => n + q[1], 0);
export const next = (m) => { let n = m.n; for (const [k, q] of PLANS[m.k].need) { if (n < q) return k; n -= q; } return null; };
const MOST = { fire: 9, hearth: 14 }, PER = { log: 3, stick: 0.5 }; // hours of fuel a fire holds, and what a piece adds

// ---- boughs, laid like shingles from the eaves upward; ends: how much of the shape is there after each load
function boughs(kind) {
  const B = new Build(kind === 'hut' ? 77 : 41), V = (x, y, z) => new THREE.Vector3(x, y, z), r = B.r, ends = [], j = (a) => (r() - 0.5) * a;
  const row = (at, down, across, n, w, len) => { for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n + j(0.5 / n)); B.card(p.addScaledVector(across, j(0.10)), down.clone().addScaledVector(across, j(0.5)), across, len * (0.88 + r() * 0.3), w * (0.9 + r() * 0.3), 0.05 + r() * 0.05, 0.16, 2, CELL.SPRUCE, 0.10, 0.72 + r() * 0.28, null, r() > 0.5); } };
  if (kind === 'lean') {
    for (let i = 0; i < 11; i++) B.card(V(-1.25 + i * 0.25 + j(0.1), 0.10 + r() * 0.05, -0.85 + j(0.2)), V(j(0.5), 0.02, 1), V(1, 0, 0), 1.35 + r() * 0.2, 0.72, 0.02, 0.10, 2, CELL.SPRUCE, 0.01, 0.8, null, r() > 0.5); ends.push(B.i.length); // the bed
    const L = Math.hypot(1.97, 2.25), D = V(0, -1.97 / L, -2.25 / L); for (let k = 0; k < 5; k++) { const d = Math.min(L + 0.10, 0.56 * (k + 1) + 0.24); row((u) => V(-1.62 + 3.24 * u, 0.02 + d * 1.97 / L + 0.035 + k * 0.012, -1.24 + d * 2.25 / L), D, V(1, 0, 0), 10, 0.62, 0.92); ends.push(B.i.length); }
  } else {
    const s0 = 0.7536, L = 2.04 * Math.hypot(1, s0); for (const rows of [[0, 1], [2, 3], [4], [5, 6]]) { for (const k of rows) for (const s of [-1, 1]) { const d = Math.min(L + 0.06, 0.40 * (k + 1) + 0.16), x = 2.04 - d / Math.hypot(1, s0), c = 1 / Math.hypot(1, s0); row((u) => V(s * Math.max(0.0, x), 3.17 - Math.max(0, x) * s0 + 0.02 + k * 0.012, -2.42 + 4.84 * u), V(s * c, -s0 * c, 0), V(0, 0, 1), 14, 0.56, 0.84); } ends.push(B.i.length); }
  }
  return { g: B.geometry(), ends };
}
const COVER = {};

export class Camp {
  // L: what stands, as it is saved: { k kind, x, y, z, yaw, n pieces in place, f hours of fuel, on burning, c meat over the fire }
  constructor(H, L, tim, thin, chips) {
    this.H = H; this.E = H.E; this.W = H.world; this.L = L; this.tim = tim; this.thin = thin; this.chips = chips; this.c = new Map(); this.gone = new Map(); this.flames = [new Flame(H.E), new Flame(H.E)]; this.t = 0; this.site = null; this.now = new THREE.Vector3(); this.smT = 0;
    const P = this.W.plants, U = { ...H.E.U, ...P.TU, uFadeR: { value: new THREE.Vector2(1e5, 1e6) }, uNear: { value: new THREE.Vector3(0, 1, 0) }, uLow: { value: 0 } }, mk = (f) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: T_VERT, fragmentShader: f, side: THREE.DoubleSide, alphaToCoverage: f === T_FRAG && H.E.q.msaa > 0, uniforms: U }); this.leaf = mk(T_FRAG); this.dark = mk(SH_FRAG); this.dark.colorWrite = false;
    for (const k of ['lean', 'hut']) if (!COVER[k]) COVER[k] = boughs(k); this.roofs = []; this.warmUp(); for (const m of L) this.see(m);
  }
  // one roof that is never seen, so that the first real one does not stutter
  warmUp() { this.spare = this.roof({ k: 'lean', x: 0, y: -900, z: 0, yaw: 0 }); this.spare.g.setDrawRange(0, 3); }
  roof(m) {
    const C = COVER[m.k], g = new THREE.InstancedBufferGeometry(), A = new THREE.InstancedBufferAttribute(new Float32Array(4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array([Math.cos(m.yaw), -Math.sin(m.yaw), 0.42, 0]), 4); for (const n of ['position', 'normal', 'uv', 'aInfo']) g.setAttribute(n, C.g.attributes[n]); g.setIndex(C.g.index); g.setAttribute('iA', A); g.setAttribute('iB', B); g.instanceCount = 1;
    const M = [new THREE.Mesh(g, this.leaf), new THREE.Mesh(g, this.dark)]; M[1].layers.set(LAYER.SHADOW); for (const q of M) { q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = 11; this.E.scene.add(q); } const R = { m, g, A, M, C }; this.roofs.push(R); return R;
  }
  unroof(R) { for (const q of R.M) this.E.scene.remove(q); for (const n of ['position', 'normal', 'uv', 'aInfo']) R.g.deleteAttribute(n); R.g.index = null; R.g.dispose(); this.roofs = this.roofs.filter((q) => q !== R); }

  // from the measure of a building to the land
  at(m, x, y, z) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw); return [m.x + x * c + z * s, m.y + y, m.z - x * s + z * c]; }
  into(m, x, z) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw), dx = x - m.x, dz = z - m.z; return [dx * c - dz * s, dx * s + dz * c]; }
  under(m, x, z) { const p = this.at(m, x, 0, z); return this.W.land.height(p[0], p[2]) - m.y; }
  done(m) { return m.n >= total(m.k); }

  // everything about a building that does not change: its poles and stones
  see(m) {
    const q = { m, parts: [], stones: [], pop: new Map(), lit: m.on ? 1 : 0, r: Math.hypot(...PLANS[m.k].half) }, rnd = mulberry(Math.floor(Math.abs(m.x * 131 + m.z * 977)) + 5), G = (x, z) => this.under(m, x, z), add = (s, a, b, r0, r1, o = {}, thin = false) => q.parts.push({ s, a: this.at(m, ...a), b: this.at(m, ...b), r0, r1, thin, o: { seed: rnd(), snow: 0.5, ground: m.y + Math.min(a[1], b[1], 0), ...o } }), stone = (s, x, y, z, k, rot, kind = PROP.ROCK_B) => { const p = this.at(m, x, y, z); q.stones.push([s, p[0], p[1], p[2], k, rot, kind, rnd(), 0]); };
    this[m.k + '_'](m, q, rnd, G, add, stone); this.c.set(m, q); if (COVER[m.k]) q.roof = this.roof(m); return q;
  }
  fire_(m, q, rnd, G, add, stone) {
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + rnd() * 0.12, x = Math.sin(a) * 0.45, z = Math.cos(a) * 0.45; stone(Math.floor(i / 2.75), x, G(x, z) - 0.025, z, 0.27 + rnd() * 0.08, m.yaw + a + Math.PI / 2 + (rnd() - 0.5) * 0.4); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, b = a + 2.7; q.parts.push({ s: 4 + (i >> 1), tee: 1, thin: true, a: this.at(m, Math.sin(a) * 0.27, 0.0, Math.cos(a) * 0.27), b: this.at(m, Math.sin(b) * 0.05, 0.42 + rnd() * 0.08, Math.cos(b) * 0.05), r0: 0.020 + rnd() * 0.006, r1: 0.013, o: { layer: i & 1, seed: rnd(), snow: 0 } }); }
  }
  hearth_(m, q, rnd, G, add, stone) {
    let n = 0; for (let i = 0; i < 8; i++) { const a = (i / 7 - 0.5) * 3.5, x = Math.sin(a) * 0.52, z = Math.cos(a) * 0.52; stone(n++ >> 1, x, G(x, z) - 0.03, z, 0.32 + rnd() * 0.06, m.yaw + a + Math.PI / 2 + (rnd() - 0.5) * 0.3); }
    for (let t = 0; t < 4; t++) for (let i = 0; i < 5 - (t >> 1); i++) { const w = 5 - (t >> 1), a = Math.PI + (i / (w - 1) - 0.5) * (2.5 - t * 0.12), r = 0.56 + t * 0.012; stone(4 + Math.floor((t * 5 + i) / 2.4), Math.sin(a) * r, Math.min(0, G(Math.sin(a) * r, Math.cos(a) * r)) - 0.02 + t * 0.168, Math.cos(a) * r, 0.37 + rnd() * 0.05, m.yaw + a + Math.PI / 2 + (rnd() - 0.5) * 0.2); }
    let s = 0; for (let t = 0; t < 3; t++) for (let i = 0; i < 4; i++) { const w = (k) => Math.PI + (k / 4 - 0.5) * 2.45, r = 0.555 + t * 0.012, y = 0.135 + t * 0.168; add(12 + (s++ >> 1), [Math.sin(w(i)) * r, y, Math.cos(w(i)) * r], [Math.sin(w(i + 1)) * r, y, Math.cos(w(i + 1)) * r], 0.062, 0.062, { layer: 4 }, true); }
  }
  lean_(m, q, rnd, G, add) {
    for (const [s, x] of [[0, -1.38], [1, 1.38]]) { add(s, [x, G(x, 0.95) - 0.25, 0.95], [x * 0.995, 1.88, 0.95], 0.054, 0.042, { layer: 1 }); add(s, [x, 1.60, 0.95], [x + 0.03, 2.05, 1.08], 0.030, 0.022, { layer: 1 }, true); }
    add(2, [-1.78, 1.915, 0.95], [1.76, 1.935, 0.955], 0.052, 0.040, { layer: 0 });
    for (let i = 0; i < 8; i++) { const x = -1.40 + i * 0.4 + (rnd() - 0.5) * 0.05, g = G(x * 1.04, -1.22); add(3 + i, [x * 1.04, g - 0.08, -1.24], [x, 1.985 + rnd() * 0.02, 1.02 + rnd() * 0.05], 0.031, 0.021, { layer: i % 3 }, true); if (i & 1) { const u = 0.16 + (i >> 1) * 0.235; add(3 + i, [-1.55, 0.03 + 1.93 * u + 0.030, -1.22 + 2.25 * u], [1.55, 0.04 + 1.93 * u + 0.030, -1.22 + 2.25 * u], 0.016, 0.011, { layer: 1 }, true); } }
  }
  hut_(m, q, rnd, G, add, stone) {
    const R = 0.115, H = 0.205, X = 1.5, Z = 1.8, O = 0.24, D = 0.62; let low = 0; for (let i = 0; i <= 8; i++) { const u = i / 4 - 1; low = Math.min(low, G(u * X, Z), G(u * X, -Z), G(X, u * Z), G(-X, u * Z)); }
    [[-X, -Z], [X, -Z], [X, Z], [-X, Z], [-X, 0], [X, 0], [0, -Z], [-D - 0.1, Z]].forEach(([x, z], i) => { const g = G(x, z); stone(i, x, Math.min(g, 0) - 0.05, z, 0.42 + rnd() * 0.08, rnd() * 6, PROP.ROCK_A); });
    const W = [], log = (a, b, k, o) => { const t = 0.012 + rnd() * 0.008; W.push(k & 1 ? [b, a, R + t, R - t, o] : [a, b, R + t, R - t, o]); }, lay = Math.max(0, Math.ceil((-low - 0.03) / H)); let k = -lay;
    for (; k < 9; k++) { const y = R + k * H, e = y + H / 2; log([-X, y, -Z - O], [-X, y, Z + O], k); log([X, y, -Z - O], [X, y, Z + O], k + 1); log([-X - O, e, -Z], [X + O, e, -Z], k); if (k < 0 || k > 7) log([-X - O, e, Z], [X + O, e, Z], k + 1); else { log([-X - O, e, Z], [-D, e, Z], 0); log([D, e, Z], [X + O, e, Z], 1); } }
    for (; k < 13; k++) { const e = R + k * H + H / 2, w = (3.02 - e - R) / 0.7536 - 0.03; for (const s of [-1, 1]) log([-w, e, s * Z], [w, e, s * Z], k); }
    W.push([[0, 2.985, -2.32], [0, 2.985, 2.32], 0.076, 0.066]); for (const s of [-1, 1]) W.push([[s * 0.80, 2.36, -2.30], [s * 0.80, 2.36, 2.30], 0.058, 0.050]);
    W.forEach(([a, b, r0, r1], i) => add(8 + Math.floor(i * 20 / W.length), a, b, r0, r1, { layer: rnd() > 0.35 ? 0 : 1, ground: m.y + low }));
    for (const s of [-1, 1]) add(27, [s * (D + 0.01), Math.min(0, G(s * D, Z)) - 0.1, Z], [s * (D + 0.01), 1.80, Z], 0.062, 0.058, { hewn: 1, snow: 0 });
    const C = []; for (let i = 0; i < 8; i++) { const y = R + (i + 0.5) * H, e = y + H / 2; for (const s of [-1, 1]) C.push([[s * X, y, -Z], [s * X, y, Z]]); C.push([[-X, e, -Z], [X, e, -Z]]); if (i < 7) { C.push([[-X, e, Z], [-D - 0.05, e, Z]]); C.push([[D + 0.05, e, Z], [X, e, Z]]); } } C.forEach(([a, b], i) => add(28 + Math.floor(i * 6 / C.length), a, b, 0.086, 0.086, { layer: 4, snow: 0 }, true));
    for (let i = 0; i < 30; i++) { const z = -2.22 + i * 0.1531; for (const s of [-1, 1]) add(34 + Math.floor(i / 5), [s * 2.02, 3.10 - 2.02 * 0.7536 + (rnd() - 0.5) * 0.02, z], [s * 0.02, 3.085, z], 0.056, 0.046, { layer: (i + (s > 0)) % 3 === 0 ? 1 : 0, snow: 0.3 }, true); }
  }

  // ---- what lies on the ground: small stones and branches that are not in the lists of the wood, less what has been taken away
  // taken: Map 'x:z' in tenths of a metre
  sow(c) {
    const L = this.W.land, r = mulberry((Math.imul(c.i, 73856093) ^ Math.imul(c.j, 19349663) ^ Math.imul(this.W.seed, 83492791)) >>> 0), out = [];
    for (let g = 0; g < 54; g++) { const x0 = c.x + r() * CH, z0 = c.z + r() * CH, n = 2 + Math.floor(r() * 3), h = L.height(x0, z0), q = r(); if (h < -0.6 || h > 340 || q > (h < 4 ? 1 : 0.62)) continue; for (let k = 0; k < n; k++) { const a = r() * TAU, d = 0.25 + r() * 1.0, x = x0 + Math.sin(a) * d, z = z0 + Math.cos(a) * d, y = L.height(x, z), s = 0.23 + r() * 0.13, t = r() * TAU; if (y > 0.14 && x > c.x && x < c.x + CH && z > c.z && z < c.z + CH) out.push(x, y - 0.02, z, s, t, PROP.ROCK_B, r(), 0); } }
    for (let g = 0; g < 60; g++) { const x = c.x + r() * CH, z = c.z + r() * CH, q = r(), t = r() * TAU, h = L.height(x, z); if (h < 0.7) continue; const f = L.forest(x, z, h, 0.1); if (f > 0.22 + q * 0.3) out.push(x, h - 0.03, z, 0.72 + q * 0.4, t, PROP.BRANCH, q, 0.3); }
    const P = c.props, A = new Float32Array(P.length + out.length); A.set(P); A.set(out, P.length); if (this.gone.size) for (let k = 0; k < A.length; k += 8) if (this.gone.has(this.key(A[k], A[k + 2]))) A[k] = 1e7; return A;
  }
  key(x, z) { return Math.round(x * 10) + ':' + Math.round(z * 10); }
  lay(c) {
    if (!c.props) return; const own = c.own || (c.own = this.sow(c)), near = this.L.filter((m) => m.x > c.x - 5 && m.x < c.x + CH + 5 && m.z > c.z - 5 && m.z < c.z + CH + 5), add = [];
    for (const m of near) for (const s of this.c.get(m).stones) if (s[0] < m.n && Math.floor(s[1] / CH) === c.i && Math.floor(s[3] / CH) === c.j) add.push(...s.slice(1)); const A = new Float32Array(own.length + add.length); A.set(own); A.set(add, own.length);
    for (const m of near) { const [w, d] = PLANS[m.k].half; for (let k = 0; k < own.length; k += 8) if (Math.abs(A[k] - m.x) < 4 && Math.abs(A[k + 2] - m.z) < 4) { const [x, z] = this.into(m, A[k], A[k + 2]); if (Math.abs(x) < w + 0.25 && Math.abs(z) < d + 0.25) A[k] = 1e7; } } c.props = A; const P = this.W.plants; P.ver++; P.near_.stale = true;
  }
  relay(m) { for (const c of this.W.plants.chunks.values()) if (c.own && m.x > c.x - 5 && m.x < c.x + CH + 5 && m.z > c.z - 5 && m.z < c.z + CH + 5) this.lay(c); }
  // the squares of land around the hunter, a few times a second
  around(x, z, R = 130) { let n = 0; for (const c of this.W.plants.chunks.values()) if (c.props && !c.own && x > c.x - R && x < c.x + CH + R && z > c.z - R && z < c.z + CH + R) { this.lay(c); if (++n > 1 && !this.eager) return; } }
  // k: place in the list
  pluck(c, k) { const x = c.props[k], z = c.props[k + 2], key = this.key(x, z); c.props[k] = 1e7; if (c.own && k < c.own.length) c.own[k] = 1e7; const P = this.W.plants; P.ver++; P.near_.stale = true; return key; }

  // ---- building
  // why something cannot stand there, or nothing
  wrong(k, x, z, yaw) {
    const W = this.W, p = PLANS[k], [w, d] = p.half, m = { x, y: 0, z, yaw }; let lo = 1e9, hi = -1e9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q = this.at(m, i * w / 2, 0, j * d / 2), h = W.land.height(q[0], q[2]); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo < 0.25) return 'Burası çok ıslak'; if (hi - lo > p.fall) return 'Burası çok eğimli'; let bad = null;
    W.plants.near(x, z, Math.hypot(w, d) + 0.7, (T, i) => { const [a, b] = this.into(m, T[i], T[i + 2]); if (Math.abs(a) < w + 0.35 && Math.abs(b) < d + 0.35) bad = 'Burada bir ağaç var'; }); if (bad) return bad;
    for (const o of this.L) { const D = Math.hypot(o.x - x, o.z - z), r = Math.hypot(w, d) * 0.8 + Math.hypot(...PLANS[o.k].half) * 0.8; if (D > r) continue; if (p.hot && o.k === 'hut' && this.done(o)) { const [a, b] = this.into(o, x, z); if (Math.abs(a) < 0.85 && Math.abs(b) < 1.15) continue; } return 'Burası dolu'; }
    for (const c of W.plants.chunks.values()) if (c.props && x > c.x - 5 && x < c.x + CH + 5 && z > c.z - 5 && z < c.z + CH + 5) for (let i = 0; i < c.props.length; i += 8) if (c.props[i + 5] < 5 && c.props[i + 3] > 0.45 && Math.hypot(c.props[i] - x, c.props[i + 2] - z) < Math.hypot(w, d) * 0.8 + 0.5) return 'Burada bir kaya var'; return null;
  }
  begin(k, x, z, yaw) {
    const [w, d] = PLANS[k].half, m = { k, x: +x.toFixed(2), y: 0, z: +z.toFixed(2), yaw: +yaw.toFixed(3), n: 0 }; let hi = -1e9, sum = 0, n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = this.at(m, i * w * 0.8, 0, j * d * 0.8), h = this.W.land.height(q[0], q[2]); hi = Math.max(hi, h); sum += h; n++; } m.y = +(k === 'hut' ? hi - 0.02 : k === 'lean' ? sum / n : this.W.land.height(x, z)).toFixed(3); this.L.push(m); this.see(m); this.relay(m); return m;
  }
  // one more piece is in place
  add(m) { const q = this.c.get(m); q.pop.set(m.n, 0); m.n++; if (q.stones.some((s) => s[0] === m.n - 1)) this.relay(m); if (this.done(m) && PLANS[m.k].hot && m.f === undefined) m.f = m.k === 'fire' ? 2 : 0; }
  raze(m) { const q = this.c.get(m); if (q?.roof) this.unroof(q.roof); this.c.delete(m); const i = this.L.indexOf(m); if (i >= 0) this.L.splice(i, 1); this.relay(m); }
  // ---- fire
  hot(m) { return !!PLANS[m.k].hot && this.done(m); }
  room(m) { return MOST[m.k] - (m.f || 0); }
  feed(m, k) { m.f = Math.min(MOST[m.k], (m.f || 0) + PER[k]); }
  light(m) { m.on = 1; const q = this.c.get(m); q.lit = 0.02; }
  // how much a place gets of the nearest fire, 0..1
  warmth(x, z) { let w = 0; for (const m of this.L) if (m.on) { const d = Math.hypot(m.x - x, m.z - z), q = this.c.get(m); w = Math.max(w, q.lit * cl(1.25 - d / 5.5, 0, 1) * (m.k === 'hearth' ? 1.15 : 1)); } return w; }
  // the finished building whose roof is over a place
  roofed(x, z, low) { for (const m of this.L) { if (!COVER[m.k] || !this.done(m)) continue; const [a, b] = this.into(m, x, z); if (m.k === 'hut' ? Math.abs(a) < 1.55 && Math.abs(b) < 1.95 : Math.abs(a) < 1.6 && b > -1.2 && b < (low ? 1.3 : 1.5)) return m; } return null; }

  // walls, posts and stones stop the hunter
  hold(x, z, stance) {
    for (const m of this.L) {
      if (Math.abs(m.x - x) > 4 || Math.abs(m.z - z) > 4) continue; let [a, b] = this.into(m, x, z); const a0 = a, b0 = b, seg = (x0, z0, x1, z1, r) => { const dx = x1 - x0, dz = z1 - z0, t = cl(((a - x0) * dx + (b - z0) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = x0 + dx * t, pz = z0 + dz * t, d = Math.hypot(a - px, b - pz); if (d < r) { if (d < 1e-4) { a += r; return; } a = px + (a - px) / d * r; b = pz + (b - pz) / d * r; } };
      if (PLANS[m.k].hot) { if (m.n > 3) seg(0, 0, 0.001, 0, m.k === 'hearth' ? 0.74 : 0.60); }
      else if (m.k === 'lean') { if (m.n > 1) { seg(-1.38, 0.95, -1.381, 0.95, 0.30); seg(1.38, 0.95, 1.381, 0.95, 0.30); } if (m.n > 5) { const e = stance ? -0.62 : 0.38; if (Math.abs(a) < 1.75 && b > -1.6) { if (b > -0.5) seg(-1.45, e, 1.45, e, 0.32); } else seg(-1.45, -1.05, 1.45, -1.05, 0.32); } }
      else if (m.n > 12) { const r = 0.365; seg(-1.5, -1.8, -1.5, 1.8, r); seg(1.5, -1.8, 1.5, 1.8, r); seg(-1.5, -1.8, 1.5, -1.8, r); seg(-1.5, 1.8, -0.64, 1.8, r); seg(0.64, 1.8, 1.5, 1.8, r); }
      if (a !== a0 || b !== b0) { const p = this.at(m, a, 0, b); x = p[0]; z = p[2]; }
    } return [x, z];
  }
  // arrows stop in walls as well
  solid(x, y, z) { for (const m of this.L) { if (m.k !== 'hut' || m.n < 20 || Math.abs(m.x - x) > 3 || Math.abs(m.z - z) > 3) continue; const [a, b] = this.into(m, x, z), h = y - m.y; if (h < 0 || h > 2.0) continue; if (Math.abs(Math.abs(a) - 1.5) < 0.12 && Math.abs(b) < 1.9) return true; if (Math.abs(Math.abs(b) - 1.8) < 0.12 && Math.abs(a) < 1.6 && !(b > 0 && Math.abs(a) < 0.62 && h < 1.75)) return true; } return false; }

  // ---- every picture. rain: 0..1; hours: how much of the day has gone by. on.meat(m), on.out(m)
  step(dt, hours, P, env, rain, on) {
    this.t += dt; const O = this.W.origin, U = this.E.U, w = this.W.weather; let near = null, nd = 60; const burning = [];
    for (const m of this.L) {
      const q = this.c.get(m); for (const [k, v] of q.pop) { const n = v + dt * 4.5; if (n >= 1) q.pop.delete(k); else q.pop.set(k, n); } if (!this.hot(m)) continue; const dry = this.roofed(m.x, m.z) || m.k === 'hearth';
      if (m.on) { m.f = Math.max(0, m.f - hours * (m.k === 'hearth' ? 0.36 : 1) * (dry ? 1 : 1 + rain * 1.2)); q.lit = Math.min(1, q.lit + dt * 0.55); if (m.f <= 0) { m.on = 0; m.f = 0; m.b = 1; on.out?.(m); } } else q.lit = Math.max(0, q.lit - dt * 0.6);
      if (m.c?.length) { for (const e of m.c) if (m.on && q.lit > 0.4) e[0] = Math.min(1, e[0] + dt / 10); if (m.c.some((e) => e[0] >= 1)) on.meat?.(m); }
      const d = Math.hypot(m.x - P.x, m.z - P.z); if (q.lit > 0.01 && d < 260) { burning.push([d, m, q]); if (d < nd) { nd = d; near = m; } }
    }
    burning.sort((a, b) => a[0] - b[0]); this.flames.forEach((F, i) => { const e = burning[i]; if (!e) { F.hide(); return; } const [, m, q] = e, s = m.k === 'hearth' ? 1.1 : 1, full = q.lit * (0.62 + 0.38 * cl(m.f / 1.5, 0, 1)); F.set(m.x - O.x, m.y + 0.09, m.z - O.z, 0.78 * s, full, this.roofed(m.x, m.z) ? 0.1 : cl(w.speed / 7, 0, 1) * 0.9, 1); });
    // its light: about as strong as a few lamps, nothing in the sun and everything at night
    const L = near && this.c.get(near), k = L ? L.lit * (0.70 + 0.30 * cl(near.f / 1.5, 0, 1)) * (0.88 + 0.07 * Math.sin(this.t * 9.1) + 0.05 * Math.sin(this.t * 14.7 + 1) + 0.05 * Math.sin(this.t * 23.3)) * cl((60 - nd) / 20, 0, 1) : 0; if (near) U.uFire.value.set(near.x - O.x, near.y + 0.42 + Math.sin(this.t * 7) * 0.02, near.z - O.z, k); else U.uFire.value.w = 0; if (k > 0) this.glow(U); this.E.C.uEmber.value = Math.min(1, k * 1.6);
    if (near && L.lit > 0.3 && nd < 90) {
      this.smT -= dt; if (this.smT <= 0) { this.smT = 0.17 + Math.random() * 0.1; const s = 0.5 + 0.5 * cl(w.speed / 6, 0, 1); this.H.fx.puff([near.x + (Math.random() - 0.5) * 0.2, near.y + 0.75, near.z + (Math.random() - 0.5) * 0.2], [w.wx * w.speed * s * 0.55 + (Math.random() - 0.5) * 0.2, 0.95 + Math.random() * 0.4, w.wz * w.speed * s * 0.55 + (Math.random() - 0.5) * 0.2], [0.42, 0.43, 0.46, 0.11 + rain * 0.06], [0.10, 0.75 + Math.random() * 0.5], 3.4 + Math.random(), { drag: 0.12 }); }
      this.spT = (this.spT || 0) - dt; if (this.spT <= 0 && nd < 25) { this.spT = 0.12 + Math.random() * 0.5; this.chips.fly([near.x + (Math.random() - 0.5) * 0.25, near.y + 0.3, near.z + (Math.random() - 0.5) * 0.25], [(Math.random() - 0.5) * 0.7 + w.wx * w.speed * 0.12, 1.3 + Math.random() * 1.6, (Math.random() - 0.5) * 0.7 + w.wz * w.speed * 0.12], [3.4, 1.15, 0.22], 0.0045 + Math.random() * 0.003, 0.7 + Math.random() * 0.9, { g: -0.5, drag: 0.9 }); }
    }
    return near;
  }
  // the light of the fire beside that of the sky
  glow(U) { const A = U.uFireA.value.set(1, this.H.wild?.snow ? 0.44 : 0.36, 0.085).multiplyScalar(this.power ?? Math.min(1.7, 30 / Math.max(1, U.uExposure.value))), u = U.uAmbUp.value, s = U.uAmbSide?.value || u, n = U.uSunCol.value, C = U.uFireC.value; const m = (k) => 0.55 * u[k] + 0.45 * s[k] + 0.35 * n[k] + 1e-5; C.set(A.x / m('x'), A.y / m('y'), A.z / m('z')); const q = Math.max(C.x, C.y, C.z); if (q > 180) C.multiplyScalar(180 / q); }

  // puts every pole into the lists that are drawn in one go
  draw(P) {
    const T = this.tim, S = this.thin, O = this.W.origin, snowy = this.W.S.snow > 0;
    for (const m of this.L) {
      const d = Math.hypot(m.x - P.x, m.z - P.z), q = this.c.get(m); if (q.roof) { const R = q.roof, n0 = total(m.k) - R.C.ends.length - (m.k === 'hut' ? 0 : 0), k = m.n - n0, show = k > 0 && d < 700; for (const e of R.M) e.visible = show; if (show) { const pop = q.pop.get(m.n - 1), end = R.C.ends[Math.min(k, R.C.ends.length) - 1], was = k > 1 ? R.C.ends[k - 2] : 0, n = pop === undefined ? end : was + Math.floor((end - was) * pop / 24) * 24; R.g.setDrawRange(0, n); if (R.ox !== O.x || R.oz !== O.z) { R.ox = O.x; R.oz = O.z; R.A.array.set([m.x - O.x, m.y, m.z - O.z, 1]); R.A.needsUpdate = true; } } }
      if (d > 420) continue; if (m.n < total(m.k) && !PLANS[m.k].hot) this.pegs(m, true); const spent = this.hot(m) && (m.on || m.b);
      for (const p of q.parts) { if (p.s >= m.n || (p.tee && spent) || (p.thin && d > 230)) continue; p.o.pop = q.pop.get(p.s) ?? 1; (p.thin ? S : T).put(p.a, p.b, p.r0, p.r1, p.o); }
      if (spent && d < 120) { // logs that burn down
        const y = m.y + 0.03, n = m.on ? cl(Math.ceil(m.f / 2.2), 2, 5) : 2, r = mulberry(Math.floor(Math.abs(m.x * 77 + m.z * 31)) + 3); for (let i = 0; i < n; i++) { const a = i * 1.32 + r() * 0.5, l = 0.30 + r() * 0.06, k = i ? 1 : 0.9, h = y + 0.045 + (i >> 1) * 0.075; T.put([m.x - Math.sin(a) * l, h, m.z - Math.cos(a) * l], [m.x + Math.sin(a) * l * k, h + 0.04 * (i & 1), m.z + Math.cos(a) * l * k], 0.050 + r() * 0.012, 0.044 + r() * 0.010, { layer: i % 2, burnt: 1, seed: r(), snow: 0, ground: m.y - 0.2 }); }
      }
      if (m.c?.length && d < 60) m.c.forEach((e, i) => { const a = m.yaw + 0.5 + i * 1.5, s = Math.sin(a), c = Math.cos(a); S.put([m.x + s * 0.66, m.y, m.z + c * 0.66], [m.x + s * 0.17, m.y + 0.56, m.z + c * 0.17], 0.010, 0.007, { layer: 1, hewn: 1, seed: 0.3, snow: 0 }); T.put([m.x + s * 0.28, m.y + 0.435, m.z + c * 0.28], [m.x + s * 0.17, m.y + 0.56, m.z + c * 0.17], 0.048, 0.036, { layer: 5, seed: e[0], snow: 0, roll: i }); });
    }
    if (this.site) this.pegs(this.site, !this.site.no); void snowy;
  }
  // four pegs and a cord show where something will stand
  pegs(m, ok) {
    const [w, d] = PLANS[m.k].half, S = this.thin, Q = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => { const p = this.at(m, x, 0, z); p[1] = this.W.land.height(p[0], p[2]); return p; }); Q.forEach((p, i) => { S.put([p[0], p[1] - 0.05, p[2]], [p[0], p[1] + 0.40, p[2]], 0.020, 0.017, { hewn: 1, seed: i * 0.2, snow: 0 }); if (!ok) return; const n = Q[(i + 1) & 3]; S.put([p[0], p[1] + 0.31, p[2]], [n[0], n[1] + 0.31, n[2]], 0.0045, 0.0045, { hewn: 1, seed: 0.7, snow: 0 }); });
  }
  dispose() { for (const F of this.flames) F.dispose(); for (const R of [...this.roofs]) this.unroof(R); this.leaf.dispose(); this.dark.dispose(); this.E.U.uFire.value.w = 0; this.E.C.uEmber.value = 0; }
}
