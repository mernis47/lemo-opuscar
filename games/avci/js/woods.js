// Felling: the tree that is being cut is taken out of the long lists of the wood and drawn by itself, with the notch of the axe in it. Then it leans, falls and lies there as logs.
import * as THREE from '../lib/three.module.js';
import { T_VERT, T_FRAG, SH_FRAG } from './plants.js';
import { LAYER } from './engine.js';
import { CUT } from './timber.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// per kind of tree: radius of the trunk, height, bark, how sticks and logs come out of it, colour of what rains down
export const TREES = [[0.21, 19, 0, 'Ladin'], [0.24, 20, 1, 'Çam'], [0.125, 16, 2, 'Huş'], [0.29, 15, 3, 'Meşe'], [0.19, 14, 0, 'Ladin'], [0.10, 12, 2, 'Huş'], [0.20, 11, 1, 'Kuru ağaç']];
export const CUT_AT = 0.86;
const WHOLE = 0, LOW = 1, HIGH = 2, SLOTS = 3;
const put = (s, a, b) => { if (!s.includes(a)) throw new Error('woods: ' + a.slice(0, 40)); return s.replace(a, b); };
const TIP = /* glsl */ `
uniform vec4 uCut;  // height of the cut, depth of the notch, radius there, 0 whole 1 the stump 2 what falls
uniform vec4 uWays; // side on which the axe strikes, way in which the tree falls
uniform vec4 uTip;  // cosine and sine of the lean, shiver, 1 there .. 0 gone
uniform vec3 uGo;   // how far the foot has slid
vec3 tip(vec3 v, float s){ float f = dot(v.xz, uWays.zw); vec2 q = v.xz + uWays.zw * (f * uTip.x + v.y * s - f); return vec3(q.x, v.y * uTip.x - f * s, q.y); }`;
let TV = put(T_VERT, 'out vec3 vP;', TIP + '\nout vec3 vL; out vec3 vM; out vec3 vP;');
TV = put(TV, 'vP = p + iA.xyz; vN = n;', 'p.xz += uWays.zw * uTip.z * p.y * p.y * 0.0016; vL = p; vM = n; if (uCut.w > 1.5) { vec3 H = vec3(uWays.z * uCut.z * 0.5, uCut.x, uWays.w * uCut.z * 0.5); p = H + tip(p - H, uTip.y) + uGo; n = tip(n, uTip.y); } vP = p + iA.xyz; vN = n;');
TV = put(TV, 'vF = vec4(on,', 'on *= uTip.w; if (uCut.w > 0.5 && uCut.w < 1.5 && aInfo.x > 0.5) on = 0.0; vF = vec4(on,');
let TF = put(T_FRAG, 'void main(){', /* glsl */ `${TIP}
in vec3 vL; in vec3 vM;
${CUT}
// what the axe has taken out here. 0: bark, 1: cut wood (Q its place in the tree, cn its normal), 2: nothing
int carve(out vec3 Q, out vec3 cn){
  Q = vL; cn = vec3(0.0); if (uCut.y <= 0.0 && uCut.w < 0.5) return 0; const float k1 = 0.66, k2 = 0.42; float a = uCut.z - uCut.y; vec2 d = uWays.xy; vec3 r = normalize(uCut.w > 1.5 ? tip(vP - uCam, -uTip.y) : vP - uCam);
  float jg = (texture(uNoise, vec2(dot(vL.xz, vec2(-d.y, d.x)) * 2.1, vL.y * 0.9) + 0.17).r - 0.5) * 0.050 + (texture(uNoise, vec2(dot(vL.xz, vec2(-d.y, d.x)) * 7.0, vL.y * 3.1)).g - 0.5) * 0.022, y = vL.y - uCut.x, u = dot(vL.xz, d) - a, ru = dot(r.xz, d); bool away = dot(vM, r) > 0.0; vec3 n1 = vec3(d.x * k1, -1.0, d.y * k1) / sqrt(1.0 + k1 * k1), n2 = vec3(d.x * k2, 1.0, d.y * k2) / sqrt(1.0 + k2 * k2);
  if (uCut.w < 0.5) { if (u <= 0.0 || y >= u * k1 + jg || y <= -u * k2 + jg) return 0; if (away) return 2;
    float d1 = r.y - k1 * ru, d2 = -r.y - k2 * ru, t1 = d1 > 1e-4 ? (k1 * u - y) / d1 : 1e3, t2 = d2 > 1e-4 ? (y + k2 * u) / d2 : 1e3, t = min(t1, t2); Q = vL + r * t; if (t > 100.0 || length(Q.xz) > uCut.z * 1.05) return 2; cn = t1 < t2 ? n1 : n2; return 1; }
  bool low = uCut.w < 1.5; float jag = (texture(uNoise, vL.xz * 2.3 + 0.3).r - 0.5) * 0.16 * step(u, 0.0), lim = (low ? -max(u, 0.0) * k2 : max(u, 0.0) * k1) + jag; if (low ? y > lim : y < lim) return 2; if (!away) return 0;
  float ta = abs(r.y) > 1e-4 ? -y / r.y : 1e3; Q = vL + r * ta; if (dot(Q.xz, d) - a < 0.0) { cn = vec3(0.0, low ? 1.0 : -1.0, 0.0); return 1; }
  float kk = low ? -k2 : k1; Q = vL - r * ((y - kk * u) / (r.y - kk * ru)); cn = low ? n2 : n1; return 1; }
void main(){`);
TF = put(TF, 'float leaf = step(0.5, vI.x);', 'float leaf = step(0.5, vI.x); vec3 cq, cn; int cz = 0; if (leaf < 0.5 && vL.y < 2.4) { cz = carve(cq, cn); if (cz == 2) discard; }');
TF = put(TF, 'vec3 v = normalize(uCam - vP);', `if (cz == 1) { float g = texture(uNoise, vec2(atan(cq.z, cq.x) * 1.7, cq.y * 1.1 + length(cq.xz) * 0.8)).g, st = texture(uNoise, vec2(dot(cq.xz, vec2(-uWays.y, uWays.x)) * 9.0, cq.y * 1.3 + dot(cq.xz, uWays.xy) * 1.1)).r; alb = cutCol(cq.xz, uCut.z, vI.z * 9.0) * (0.62 + 0.76 * mix(g, st, 0.6)); N = cn + (vec3(g, st, 1.0 - g) - 0.5) * 0.42; N = normalize(uCut.w > 1.5 ? tip(N, uTip.y) : N); grain = 1.0; }
  vec3 v = normalize(uCam - vP);`);
TF = put(TF, 'float up = clamp(N.y, 0.0, 1.0);', 'float up = clamp(uCut.w > 1.5 ? tip(N, -uTip.y).y : N.y, 0.0, 1.0);'); // snow and moss stay where they were
TF = put(TF, 'float moss = (1.0 - leaf)', 'float moss = (cz == 1 ? 0.0 : 1.0 - leaf)');
TF = put(TF, 'alb = mix(alb, white, sn);', 'if (cz == 1) sn = 0.0; alb = mix(alb, white, sn);');

export class Woods {
  // cut: list of [x, z, kind, scale] of all trees felled before
  constructor(H, cut, o) {
    this.H = H; this.E = H.E; this.W = H.world; this.P = H.world.plants; this.cut = cut; this.o = o; this.fell = []; this.geo = {}; const P = this.P, U = this.E.U, a2c = this.E.q.msaa > 0, never = { value: new THREE.Vector2(1e5, 1e6) }, near = { value: new THREE.Vector3(0, 1, 0) };
    this.slots = []; for (let i = 0; i < SLOTS; i++) {
      const u = { uCut: { value: new THREE.Vector4() }, uWays: { value: new THREE.Vector4(1, 0, -1, 0) }, uTip: { value: new THREE.Vector4(1, 0, 0, 1) }, uGo: { value: new THREE.Vector3() } }, mk = (o2, f = TF) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: TV, fragmentShader: f, side: THREE.DoubleSide, alphaToCoverage: f === TF && a2c, uniforms: { ...U, ...P.TU, uFadeR: never, uNear: near, uLow: { value: 0 }, ...u, ...o2 } }), low = { uCut: { value: new THREE.Vector4() }, uTip: { value: new THREE.Vector4(1, 0, 0, 1) } };
      const g = new THREE.InstancedBufferGeometry(), gl = new THREE.InstancedBufferGeometry(); for (const q of [g, gl]) { q.instanceCount = 1; } const A = new THREE.InstancedBufferAttribute(new Float32Array(4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(4), 4); for (const q of [g, gl]) { q.setAttribute('iA', A); q.setAttribute('iB', B); } this.skin(g, gl, 0);
      const m = [new THREE.Mesh(g, mk({})), new THREE.Mesh(g, mk(low)), new THREE.Mesh(gl, mk({}, SH_FRAG))]; m[2].material.colorWrite = false; m[2].layers.set(LAYER.SHADOW); m[0].layers.set(LAYER.NOMIRROR); m[1].layers.set(LAYER.NOMIRROR); for (const q of m) { q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = 10; q.visible = false; this.E.scene.add(q); }
      this.slots.push({ i, u, low, g, gl, A, B, m, t: null });
    }
    this.old = P.onChunk; P.onChunk = (c) => { this.strip(c); this.old?.(c); }; for (const c of P.chunks.values()) if (c.trees) this.strip(c); P.ver++; P.near_.stale = true;
  }
  skin(g, gl, kind) { for (const [q, l] of [[g, 0], [gl, 1]]) { const L = this.P.kits[kind].lod[l]; for (const n of ['position', 'normal', 'uv', 'aInfo']) q.setAttribute(n, L.attributes[n]); q.setIndex(L.index); } }
  // trees that have been felled do not grow again when their square of land is loaded anew
  strip(c) { for (const q of this.cut) if (q[0] >= c.x - 1 && q[0] < c.x + 257 && q[1] >= c.z - 1 && q[1] < c.z + 257) this.hide(c, q[0], q[1]); for (const s of this.slots) if (s.t && s.t.c0 === c.i + ':' + c.j) this.hide(c, s.t.x, s.t.z); }
  hide(c, x, z) {
    const T = c.trees; if (!T) return null; let was = null; for (let k = 0; k < T.length; k += 8) if (Math.abs(T[k] - x) < 0.02 && Math.abs(T[k + 2] - z) < 0.02) { was = { k, x: T[k] }; T[k] = 1e7; break; }
    if (c.mesh) { const A = c.mesh.geometry.attributes.iA, a = A.array; for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] + c.x - x) < 0.02 && Math.abs(a[k + 2] + c.z - z) < 0.02) { a[k + 3] = 1e-4; A.needsUpdate = true; break; } } return was;
  }
  show(t) { const c = this.P.chunks.get(t.c0); if (c?.trees) { c.trees[t.k] = t.x; if (c.mesh) { const A = c.mesh.geometry.attributes.iA, a = A.array; for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] + c.x - t.x) < 0.02 && Math.abs(a[k + 2] + c.z - t.z) < 0.02) { a[k + 3] = t.s; A.needsUpdate = true; break; } } } this.P.ver++; this.P.near_.stale = true; }
  // the trunk the hunter stands in front of. fx fz: where he looks
  find(x, z, fx, fz, reach = 1.7) {
    let best = null, bd = 9; const see = (tx, tz, kind, s, o) => { const K = TREES[kind]; if (!K || s < 0.38) return; const dx = tx - x, dz = tz - z, D = Math.hypot(dx, dz), r = K[0] * s * 1.1, d = D - r; if (d > reach || D < 1e-3) return; const c = (dx * fx + dz * fz) / D; if (c < 0.72) return; const q = d + (1 - c) * 3; if (q < bd) { bd = q; best = o(r); } };
    for (const s of this.slots) if (s.t && s.t.st === 'stand') see(s.t.x, s.t.z, s.t.kind, s.t.s, () => s.t);
    this.P.near(x, z, reach + 0.9, (T, k) => see(T[k], T[k + 2], T[k + 5], T[k + 3], (r) => ({ T, k, x: T[k], y: T[k + 1], z: T[k + 2], s: T[k + 3], rot: T[k + 4], kind: T[k + 5], tint: T[k + 6], thick: T[k + 7], r, h: TREES[T[k + 5]][1] * T[k + 3], hits: 0, st: 'new' })));
    if (best && !best.need) { best.need = cl(Math.round(2.2 + best.r * 13), 3, 6); best.y0 = best.y; } return best;
  }
  // one blow. fx fz: from the hunter to the tree
  chop(t, x, z) {
    if (t.st === 'new') {
      let s = this.slots.find((q) => !q.t) || this.slots.filter((q) => q.t.st === 'stand').sort((a, b) => a.t.t0 - b.t.t0)[0]; if (!s) return null; if (s.t) this.leave(s);
      const i = Math.floor(t.x / 256), j = Math.floor(t.z / 256); t.c0 = i + ':' + j; t.st = 'stand'; t.t0 = performance.now(); t.slot = s; s.t = t; t.d = null; t.shiver = 0; t.th = 0; t.v = 0; t.t = 0; t.go = 1; t.y = t.y0;
      this.skin(s.g, s.gl, t.kind);
      s.B.array.set([Math.cos(t.rot), Math.sin(t.rot), t.tint, t.thick]); s.B.needsUpdate = true; this.place(s); this.swap = { t, n: 2 };
    }
    let dx = x - t.x, dz = z - t.z; const D = Math.hypot(dx, dz) || 1; dx /= D; dz /= D; if (!t.d) t.d = [dx, dz]; else { const a = t.d[0] * 0.75 + dx * 0.25, b = t.d[1] * 0.75 + dz * 0.25, l = Math.hypot(a, b) || 1; if (a * t.d[0] + b * t.d[1] > 0.2) t.d = [a / l, b / l]; } t.hits++; t.shiver = 1; t.sh = 0;
    if (t.hits >= t.need) this.go(t, x, z); return t;
  }
  // a tree that was begun and then left alone closes its wound
  leave(s) { const t = s.t; s.t = null; for (const m of s.m) m.visible = false; if (t && t.st === 'stand') this.show(t); }
  go(t, x, z) {
    t.st = 'fall'; t.t = 0; t.th = 0.045; t.v = 0.16; let a = Math.atan2(t.x - x, t.z - z), best = a, bv = 1e9; const L = t.h * 0.72;
    for (const k of [0, 0.2, -0.2, 0.42, -0.42, 0.7, -0.7]) { const q = a + k, sx = Math.sin(q), cz = Math.cos(q); let v = Math.abs(k) * 1.6 + Math.random() * 0.3; for (const f of [0.3, 0.6, 1]) { v += Math.max(0, (this.W.heightAt(t.x + sx * L * f, t.z + cz * L * f) - t.y) * 0.25); if (this.o.keep?.(t.x + sx * L * f, t.z + cz * L * f)) v += 9; } if (v < bv) { bv = v; best = q; } }
    t.w = [Math.sin(best), Math.cos(best)]; const h0 = this.W.heightAt(t.x + t.w[0] * 0.5, t.z + t.w[1] * 0.5); let up = -9; for (const f of [0.25, 0.42, 0.6, 0.8]) up = Math.max(up, (this.W.heightAt(t.x + t.w[0] * t.h * f, t.z + t.w[1] * t.h * f) - h0) / (t.h * f)); t.end = Math.PI / 2 - Math.atan(cl(up, -0.9, 0.9)); t.h0 = h0; this.o.crack?.(t);
  }
  girth(t, f) { const K = TREES[t.kind], top = 0.05; return K[0] * t.s * (Math.pow(Math.max(0, 1 - f), 0.82) * (1 - top) + top); }
  place(s) { const t = s.t, o = this.W.origin; s.A.array.set([t.x - o.x, t.y, t.z - o.z, t.s]); s.A.needsUpdate = true; s.ox = o.x; s.oz = o.z; }
  step(dt, P) {
    const o = this.W.origin; if (this.swap && --this.swap.n <= 0) { const t = this.swap.t, c = this.P.chunks.get(t.c0); this.swap = null; if (c) { const w = this.hide(c, t.x, t.z); if (w) t.k = w.k; this.P.ver++; this.P.near_.stale = true; } }
    for (const s of this.slots) {
      const t = s.t; if (!t) continue; if (s.ox !== o.x || s.oz !== o.z) this.place(s); const u = s.u; t.t += dt; t.sh = (t.sh || 0) + dt; t.shiver *= Math.exp(-dt * 4.2);
      if (t.st === 'stand' && Math.hypot(P.x - t.x, P.z - t.z) > 70) { this.leave(s); continue; }
      if (t.st === 'fall') { const w2 = 14.7 / Math.max(6, t.h) * 2.7; t.v += Math.sin(Math.min(t.th, 1.35)) * w2 * dt; t.th += t.v * dt; if (t.th >= t.end) { t.th = t.end; const v = t.v; t.v = v > 0.5 ? -v * 0.10 : 0; if (!t.down) { t.down = 1; t.t = 0; t.st = 'lie'; this.o.crash?.(t, v); } } else if (!t.whoosh && t.th > 0.5) t.whoosh = 1; this.o.shed?.(t, dt); }
      else if (t.st === 'lie') { t.v += 9 * dt / Math.max(6, t.h) * 3; t.th = Math.min(t.end, t.th + t.v * dt); if (t.t > 0.75 && !t.logs) { t.logs = 1; this.o.logs?.(t); } t.go = 1 - ss(0.75, 1.35, t.t); if (t.t > 1.4) { s.t = null; for (const m of s.m) m.visible = false; continue; } }
      const D = t.need ? Math.min(1, t.hits / t.need) : 0, dp = t.hits ? (0.16 + 0.98 * D) * t.r : 0, dn = t.st === 'stand' ? 0 : ss(0.62, 1, t.th / t.end), jolt = Math.sin(t.sh * 23) * t.shiver * 0.9 + (t.st === 'lie' ? Math.sin(t.t * 17) * Math.exp(-t.t * 5) * 2.2 : 0), w = t.w || [-(t.d?.[0] ?? 1), -(t.d?.[1] ?? 0)], d = t.d || [1, 0], part = t.st === 'stand' ? WHOLE : HIGH;
      u.uCut.value.set(CUT_AT, dp, t.r, part); u.uWays.value.set(d[0], d[1], w[0], w[1]); u.uTip.value.set(Math.cos(t.th), Math.sin(t.th), jolt, t.go); const sl = dn * 0.45, gy = (t.h0 ?? t.y) + t.r - (t.y + CUT_AT); u.uGo.value.set(w[0] * sl, dn * Math.min(0, gy), w[1] * sl); s.low.uCut.value.set(CUT_AT, dp, t.r, LOW); s.low.uTip.value.set(1, 0, 0, t.go);
      s.m[0].visible = s.m[2].visible = t.go > 0.01; s.m[1].visible = t.st !== 'stand' && t.go > 0.01;
    }
  }
  // the line on which a fallen trunk lies: foot and direction
  line(t) { const g = this.W.heightAt(t.x + t.w[0] * 0.5, t.z + t.w[1] * 0.5) + t.r, c = Math.cos(t.th), s = Math.sin(t.th); return { a: [t.x + t.w[0] * (0.45 + t.r * 0.5), g, t.z + t.w[1] * (0.45 + t.r * 0.5)], d: [t.w[0] * s, c, t.w[1] * s] }; }
  // trunks that still stand but are not in the lists of the wood any more
  hold(x, z) { for (const s of this.slots) { const t = s.t; if (!t || t.st !== 'stand') continue; const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz), r = 0.34 + t.s * 0.16; if (d < r && d > 1e-3) { x += dx / d * (r - d); z += dz / d * (r - d); } } return [x, z]; }
  dispose() { const P = this.P; P.onChunk = this.old; for (const s of this.slots) { if (s.t?.st === 'stand') this.show(s.t); for (const m of s.m) { this.E.scene.remove(m); m.material.dispose(); } for (const g of [s.g, s.gl]) { for (const n of ['position', 'normal', 'uv', 'aInfo']) g.deleteAttribute(n); g.index = null; g.dispose(); } } }
}
