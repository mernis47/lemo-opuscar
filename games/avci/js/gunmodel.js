// Builds every rifle from its real measurements: barrel, action, stock, magazine, scope.
// Space: +x toward the muzzle, +y up, +z right; the bore runs along y = 0, the trigger sits at x = 0. Metres.
import * as THREE from '../lib/three.module.js';
import { COMMON } from './glsl.js';

export const MAT = { BLUE: 0, BLACK: 1, WOOD: 2, POLY: 3, GREEN: 4, TAN: 5, RUBBER: 6, GLASS: 7, STEEL: 8, LAM: 9, GREY: 10, BRASS: 11, DARKWOOD: 12, GLOVE: 13, CLOTH: 14, RED: 15 };
const M = MAT;

class Kit {
  constructor() { this.p = []; this.n = []; this.m = []; this.t = []; this.i = []; this.part = 0; }
  v(x, y, z, a, b, c, m) { this.p.push(x, y, z); this.n.push(a, b, c); this.m.push(m); this.t.push(this.part); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // turned shape around an axis parallel to x: list of [x, r]
  lathe(prof, mat, o = {}) {
    const { y = 0, z = 0, s = 18, flute = 0, a0 = 0 } = o; let prev = null;
    for (let k = 0; k < prof.length; k++) {
      const [x, r] = prof[k], A = prof[Math.max(0, k - 1)], B = prof[Math.min(prof.length - 1, k + 1)];
      const sharp = o.hard ? 1 : 0, rows = sharp && k > 0 && k < prof.length - 1 ? 2 : 1;
      for (let q = 0; q < rows; q++) {
        const P = rows === 2 ? (q ? [prof[k], B] : [A, prof[k]]) : [A, B], dx = P[1][0] - P[0][0], dr = P[1][1] - P[0][1], l = Math.hypot(dx, dr) || 1, nx = -dr / l, nr = dx / l, row = [];
        for (let j = 0; j <= s; j++) { const a = a0 + (j / s) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), rr = flute && k > 0 && k < prof.length - 1 ? r * (1 - 0.10 * Math.pow(Math.max(0, Math.cos(a * flute)), 3)) : r; row.push(this.v(x, y + c * rr, z + d * rr, nx * Math.sign(nr || 1), c * Math.abs(nr), d * Math.abs(nr), mat)); }
        if (prev && !(rows === 2 && q === 1)) for (let j = 0; j < s; j++) this.quad(prev[j], prev[j + 1], row[j + 1], row[j]);
        prev = row;
      }
    }
    return this;
  }
  cyl(x0, x1, r0, r1, mat, o = {}) { const e = Math.min(0.0015, Math.abs(x1 - x0) / 4, r0 / 3); return this.lathe([[x0, 0], [x0, r0 - e], [x0 + e, r0], [x1 - e, r1], [x1, r1 - e], [x1, 0]], mat, { hard: true, ...o }); }
  // round part standing on another axis: 'y' up or 'z' sideways
  peg(ax, x, y, z, h, r0, r1, mat, s = 14, ribs = 0) {
    const e = 0.001, pr = [[0, 0], [0, r0], [h - e, r1], [h, r1 - e], [h, 0]]; let prev = null;
    for (let k = 0; k < pr.length; k++) for (let q = 0; q < 2; q++) {
      const row = [], cap = (k <= 1 && q === 0) || (k >= 3 && q === 1) || k === 0 || k === 4;
      for (let j = 0; j <= s; j++) { const a = (j / s) * 6.28319, rr = pr[k][1] * (ribs && k > 0 && k < 4 ? 1 - 0.06 * (j % 2) : 1), c = Math.cos(a), d = Math.sin(a), up = cap ? (k < 2 ? -1 : 1) : 0, sd = cap ? 0 : 1;
        if (ax === 'y') row.push(this.v(x + c * rr, y + pr[k][0], z + d * rr, c * sd, up, d * sd, mat)); else row.push(this.v(x + c * rr, y + d * rr, z + pr[k][0] * Math.sign(h), c * sd, d * sd, up * Math.sign(h), mat)); }
      if (prev) for (let j = 0; j < s; j++) (ax === 'y') ? this.quad(prev[j], row[j], row[j + 1], prev[j + 1]) : this.quad(prev[j], prev[j + 1], row[j + 1], row[j]);
      prev = row;
    }
    return this;
  }
  // block with softened edges; k slants the front and rear faces
  box(x0, x1, y0, y1, w0, w1, mat, o = {}) {
    const { z = 0, sf = 0, sr = 0, b = 0.0016 } = o; // z range is z +- w
    this.loft([[x0, y1, y0, w0, 9, sr], [x1, y1, y0, w1 ?? w0, 9, sf]], mat, { sub: 1, s: 16, z, b }); return this;
  }
  // smooth body through cross sections [x, top, bottom, half width, squareness 2..9]
  loft(st, mat, o = {}) {
    const { sub = 5, s = 18, z = 0, cap = true } = o, rows = [];
    const g = (k, c) => st[Math.max(0, Math.min(st.length - 1, k))][c], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const S = [];
    for (let k = 0; k < st.length - 1; k++) for (let q = 0; q < sub; q++) { const t = q / sub; S.push([0, 1, 2, 3, 4].map((c) => (c === 0 || sub === 1 || o.lin ? g(k, c) + (g(k + 1, c) - g(k, c)) * t : cr(g(k - 1, c), g(k, c), g(k + 1, c), g(k + 2, c), t)))); }
    S.push(st[st.length - 1].slice(0, 5));
    const P = S.map(([x, a, b, w, n]) => { const r = []; for (let j = 0; j <= s; j++) { const an = (j / s) * 6.28319 + 0.785398, c = Math.cos(an), d = Math.sin(an), e = 2 / n; r.push([x, (a + b) / 2 + Math.sign(c) * Math.pow(Math.abs(c), e) * (a - b) / 2, z + Math.sign(d) * Math.pow(Math.abs(d), e) * w]); } return r; });
    const hard = (st[0][4] || 2) > 6 ? 1 : 0;
    for (let k = 0; k < P.length; k++) {
      const row = [];
      for (let j = 0; j <= s; j++) {
        const u = P[Math.min(k + 1, P.length - 1)][j], d = P[Math.max(k - 1, 0)][j], l = P[k][(j + 1) % s === 0 && j === s ? 1 : Math.min(j + 1, s)], r = P[k][j === 0 ? s - 1 : j - 1];
        const ax = u[0] - d[0], ay = u[1] - d[1], az = u[2] - d[2], bx = l[0] - r[0], by = l[1] - r[1], bz = l[2] - r[2];
        let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
        const cy = P[k][j][1] - (S[k][1] + S[k][2]) / 2, cz = P[k][j][2] - z; if (ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        if (hard) { if (Math.abs(ny) > 0.88) { ny = Math.sign(ny); nz = 0; } else if (Math.abs(nz) > 0.88) { nz = Math.sign(nz); ny = 0; } }
        row.push(this.v(...P[k][j], nx, ny, nz, mat));
      }
      rows.push(row); if (k) for (let j = 0; j < s; j++) this.quad(rows[k - 1][j], row[j], row[j + 1], rows[k - 1][j + 1]);
    }
    if (cap) for (const [k, dir] of [[0, -1], [P.length - 1, 1]]) { const c = this.v(S[k][0], (S[k][1] + S[k][2]) / 2, z, dir, 0, 0, mat), r = P[k].map((q) => this.v(...q, dir, 0, 0, mat)); for (let j = 0; j < s; j++) dir > 0 ? this.i.push(c, r[j + 1], r[j]) : this.i.push(c, r[j], r[j + 1]); }
    return this;
  }
  rod(a, b, r, mat, s = 8) { // straight round bar between two points
    const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(); D.normalize(); const U = Math.abs(D.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(U, D).normalize(), Y = new THREE.Vector3().crossVectors(D, X); let prev = null;
    for (const [t, rr] of [[0, 0], [0, r], [L, r], [L, 0]]) { const row = []; for (let j = 0; j <= s; j++) { const q = (j / s) * 6.28319, n = X.clone().multiplyScalar(Math.cos(q)).addScaledVector(Y, Math.sin(q)); row.push(this.v(A.x + D.x * t + n.x * rr, A.y + D.y * t + n.y * rr, A.z + D.z * t + n.z * rr, n.x, n.y, n.z, mat)); } if (prev) for (let j = 0; j < s; j++) this.quad(prev[j], prev[j + 1], row[j + 1], row[j]); prev = row; }
    return this;
  }
  curve(pts, r, mat, s = 7, seg = 10) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), q = c.getPoints(seg); for (let k = 0; k < seg; k++) this.rod(q[k].toArray(), q[k + 1].toArray(), r, mat, s); return this; }
  rail(x0, x1, y, mat = M.BLACK) { this.box(x0, x1, y - 0.005, y - 0.002, 0.0085, 0.0085, mat); const n = Math.floor((x1 - x0) / 0.0105); for (let k = 0; k < n; k++) this.box(x0 + 0.002 + k * 0.0105, x0 + 0.0072 + k * 0.0105, y - 0.0025, y + 0.0012, 0.0105, 0.0105, mat); return this; }
  geometry() {
    // every triangle must face the way its corners' normals point
    const p = this.p, n = this.n, I = this.i;
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      if ((uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 1)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 1)); g.setIndex(this.i); g.computeBoundingBox(); return g;
  }
}

// ---- shared parts -------------------------------------------------------------------------------------------
function barrel(K, G, o) {
  const L = G.brl, c = o.c ?? 0.2, r0 = o.r0 ?? (G.d / 2000 + 0.0085), r1 = o.r1 ?? (G.d / 2000 + 0.0048), m = o.mat ?? M.BLUE, end = c + L;
  const pr = [[c - 0.03, 0], [c - 0.03, r0 * 1.12], [c + 0.04, r0 * 1.10], [c + 0.09, r0], [c + L * 0.5, (r0 + r1) / 2], [end - 0.001, r1], [end, r1 - 0.0015], [end, G.d / 2000], [end - 0.03, G.d / 2000]];
  K.lathe(pr, m, { s: 20, flute: o.flute || 0 }); K.lathe([[end - 0.003, G.d / 1950], [end - 0.0028, 0]], M.RUBBER, { s: 14 }); // dark bore
  if (o.shroud) K.lathe([[c + 0.05, r0], [c + 0.06, o.shroud], [c + L * (o.shroudTo || 0.6), o.shroud], [c + L * (o.shroudTo || 0.6) + 0.008, r1]], m, { s: 20, hard: true });
  const b = o.brake, R = r1;
  if (b === 'hider') { K.cyl(end - 0.012, end + 0.045, R + 0.0035, R + 0.0035, m); for (let k = 0; k < 5; k++) { const a = k * 1.2566; K.rod([end + 0.008, Math.cos(a) * (R + 0.0036), Math.sin(a) * (R + 0.0036)], [end + 0.04, Math.cos(a) * (R + 0.0036), Math.sin(a) * (R + 0.0036)], 0.0013, M.RUBBER, 5); } }
  else if (b === 'tank') { const w = o.bw || 0.030, l = o.bl || 0.075; K.box(end - 0.012, end + l, -R - 0.006, R + 0.006, w * 0.62, w, m); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) K.box(end + 0.008 + k * l * 0.3, end + 0.008 + k * l * 0.3 + l * 0.17, -R - 0.002, R + 0.002, 0.003, 0.003, M.RUBBER, { z: s * (w * (0.72 + 0.12 * k)) }); }
  else if (b === 'arrow') { const w = o.bw || 0.034; for (const s of [-1, 1]) K.loft([[end - 0.01, R + 0.007, -R - 0.007, 0.006, 6], [end + 0.03, R + 0.008, -R - 0.008, 0.012, 6], [end + 0.075, R + 0.006, -R - 0.006, 0.006, 6]], m, { z: s * w * 0.55, sub: 3 }); K.cyl(end - 0.012, end + 0.075, R + 0.005, R + 0.005, m); K.box(end + 0.030, end + 0.038, -R - 0.004, R + 0.004, w, w, M.RUBBER); }
  else if (b === 'ports') { K.cyl(end - 0.012, end + 0.07, R + 0.0055, R + 0.0055, m); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) K.box(end + 0.004 + k * 0.015, end + 0.012 + k * 0.015, -0.006, 0.006, 0.0022, 0.0022, M.RUBBER, { z: s * (R + 0.0046) }); }
  else if (b === 'big') { const r = R * 1.75 + 0.004; K.lathe([[end - 0.02, R], [end - 0.012, r * 0.8], [end + 0.02, r], [end + 0.12, r], [end + 0.128, r * 0.7], [end + 0.128, 0]], m, { hard: true }); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) K.box(end + 0.024 + k * 0.024, end + 0.036 + k * 0.024, -r * 0.55, r * 0.55, 0.004, 0.004, M.RUBBER, { z: s * r * 0.92 }); }
  if (o.sup) { const r = 0.0195 + G.d / 2400, l = G.d > 12 ? 0.36 : 0.235, e = end + (b ? 0.03 : -0.03); K.part = 4; K.lathe([[e, 0], [e, r * 0.85], [e + 0.012, r], [e + l - 0.01, r], [e + l, r * 0.86], [e + l, G.d / 1700], [e + l - 0.04, G.d / 1700]], M.BLACK, { hard: true, s: 22 }); K.part = 0; }
  return end;
}
function bolt(K, x, o = {}) { // moving part: handle and rear of the bolt
  K.part = 1; const { r = 0.0098, len = 0.12, ang = 0.5, knob = 0.0085, out = 0.048, m = M.STEEL } = o;
  K.cyl(x - len, x + 0.05, r, r, m); K.cyl(x - len - 0.022, x - len, r * 0.8, r * 1.05, M.BLUE);
  const hx = x - len + 0.022, ey = -Math.sin(ang) * out, ez = Math.cos(ang) * out;
  K.rod([hx, 0, 0.004], [hx - 0.012, ey, ez], 0.0042, m); K.lathe([[hx - 0.012 - knob, 0], [hx - 0.012 - knob * 0.8, knob * 0.62], [hx - 0.012, knob], [hx - 0.012 + knob * 0.8, knob * 0.62], [hx - 0.012 + knob, 0]], o.km ?? m, { y: ey, z: ez, s: 12 });
  K.part = 0;
}
function guard(K, x0, x1, y, m = M.BLACK) { K.curve([[x0, y, 0], [x0 - 0.004, y - 0.024, 0], [(x0 + x1) / 2, y - 0.033, 0], [x1 + 0.004, y - 0.026, 0], [x1, y, 0]], 0.0032, m, 6, 10); K.part = 2; K.curve([[(x0 + x1) / 2 + 0.006, y + 0.002, 0], [(x0 + x1) / 2 - 0.003, y - 0.010, 0], [(x0 + x1) / 2 + 0.005, y - 0.024, 0]], 0.0026, M.STEEL, 6, 6); K.part = 0; }
function mag(K, x0, x1, y0, y1, w, m = M.BLACK, lean = 0) { K.part = 3; K.loft([[x0, y1, y0, w, 8], [x1, y1, y0 + lean, w, 8]], m, { sub: 1, s: 16 }); for (let k = 1; k < 4; k++) K.box(x0 + (x1 - x0) * k / 4 - 0.002, x0 + (x1 - x0) * k / 4 + 0.002, y0 + 0.006 + lean * k / 4, y1 - 0.004, w + 0.0012, w + 0.0012, m); K.part = 0; }
function grip(K, x, y, m = M.POLY, o = {}) { const h = o.h || 0.105, a = o.a ?? 0.035; for (let k = 0; k < 1; k++) { const st = []; for (let q = 0; q <= 5; q++) { const f = q / 5; st.push([y - f * h, x - a * f - 0.018 - 0.003 * Math.sin(f * 6), x - a * f + 0.020 + 0.003 * Math.sin(f * 9 + 1), 0.0145 + 0.002 * Math.sin(f * 3)]); }
  // vertical loft: swap axes by hand
  const s = 16; let prev = null; for (const [yy, a0, a1, w] of st) { const row = []; for (let j = 0; j <= s; j++) { const an = j / s * 6.28319, c = Math.cos(an), d = Math.sin(an); row.push(K.v((a0 + a1) / 2 + Math.sign(c) * Math.pow(Math.abs(c), 0.72) * (a1 - a0) / 2, yy, Math.sign(d) * Math.pow(Math.abs(d), 0.72) * w, c, 0, d, m)); } if (prev) for (let j = 0; j < s; j++) K.quad(prev[j], prev[j + 1], row[j + 1], row[j]); prev = row; } const [yy, a0, a1] = st[5], c = K.v((a0 + a1) / 2, yy - 0.002, 0, 0, -1, 0, m); for (let j = 0; j < s; j++) K.i.push(c, prev[j], prev[j + 1]); } }
function bipod(K, x, y, len = 0.23, m = M.BLACK) { K.part = 5; K.box(x - 0.018, x + 0.018, y - 0.014, y, 0.014, 0.014, m); for (const s of [-1, 1]) { K.rod([x, y - 0.008, s * 0.012], [x + 0.02, y - len * 0.55, s * (0.012 + len * 0.26)], 0.0056, m); K.rod([x + 0.02, y - len * 0.5, s * (0.012 + len * 0.24)], [x + 0.034, y - len, s * (0.012 + len * 0.47)], 0.0042, M.GREY); K.box(x + 0.026, x + 0.044, y - len - 0.006, y - len + 0.004, 0.007, 0.007, M.RUBBER, { z: s * (0.012 + len * 0.47) }); } K.part = 0; }
function screws(K, list, w, m = M.STEEL, r = 0.0032) { for (const [x, y] of list) for (const s of [-1, 1]) K.peg('z', x, y, s * w, s * 0.0016, r, r, m, 8); }

// ---- stocks ---------------------------------------------------------------------------------------------------
function woodStock(K, X, o) { // one-piece classic: butt, wrist, fore-end
  const { butt, fore, m = M.WOOD, drop = 0.036, comb = 0, w = 0.0225, pistol = 0.4, belly = -0.043 } = o, c = o.c ?? 0.2;
  K.loft([[butt, -drop - 0.004, -drop - 0.128, 0.0195, 3], [butt + 0.03, -drop + 0.002, -drop - 0.124, 0.0215, 2.8], [butt + 0.14, -drop + 0.010 + comb, -drop - 0.095, 0.0215, 2.6], [-0.115, -0.026 + comb * 0.5, -0.078 - pistol * 0.03, 0.0185, 2.3], [-0.065, -0.014, -0.064 - pistol * 0.026, 0.0170, 2.3], [-0.03, -0.010, -0.052, 0.0195, 2.6], [0.03, -0.004, -0.046, w, 3.4], [0.12, -0.003, belly, w, 3.6], [c + 0.04, -0.002, belly + 0.002, w * 0.98, 3.2], [c + (fore - c) * 0.5, 0.0, belly * 0.86, w * 0.9, 2.8], [fore - 0.01, 0.0, belly * 0.66, w * 0.78, 2.6], [fore, -0.002, belly * 0.60, w * 0.72, 2.6]], m, { sub: 5, s: 20 });
  K.loft([[butt - 0.006, -drop - 0.002, -drop - 0.129, 0.0195, 3], [butt + 0.002, -drop - 0.002, -drop - 0.129, 0.0205, 3]], o.pad ?? M.BLUE, { sub: 1, s: 18 });
}
function sniperStock(K, X, o) { // synthetic or laminated stock with a full pistol grip
  const { butt, fore, m = M.POLY, w = 0.027, cheek = 0.012, hook = 0, c = 0.2 } = o;
  K.loft([[butt, -0.020, -0.135, 0.0195, 3.4], [butt + 0.05, -0.016 + 0.004, -0.126 + hook, 0.0205, 3.2], [butt + 0.15, -0.013 + 0.004, -0.098 + hook * 1.4, 0.0205, 3], [-0.125, -0.020, -0.082, 0.0195, 2.8], [-0.075, -0.026, -0.112, 0.0175, 2.6], [-0.045, -0.020, -0.100, 0.0180, 2.7], [-0.015, -0.010, -0.055, 0.0215, 3], [0.05, -0.004, -0.050, w, 4], [c, -0.003, -0.050, w, 4.4], [c + (fore - c) * 0.6, -0.003, -0.046, w * 0.98, 4.2], [fore - 0.015, -0.004, -0.040, w * 0.86, 3.4], [fore, -0.008, -0.034, w * 0.7, 3]], m, { sub: 5, s: 22 });
  if (cheek) { K.loft([[butt + 0.07, 0.000 + cheek, -0.03, 0.0175, 2.6], [butt + 0.10, 0.004 + cheek, -0.03, 0.0195, 2.8], [butt + 0.21, 0.004 + cheek, -0.03, 0.0195, 2.8], [butt + 0.235, -0.002 + cheek, -0.03, 0.017, 2.6]], o.cm ?? m, { sub: 3 }); K.rod([butt + 0.11, 0, 0], [butt + 0.11, -0.05, 0], 0.004, M.STEEL); K.rod([butt + 0.19, 0, 0], [butt + 0.19, -0.05, 0], 0.004, M.STEEL); }
  K.loft([[butt - 0.020, -0.018, -0.137, 0.0185, 3.2], [butt - 0.004, -0.018, -0.137, 0.0205, 3.2]], M.RUBBER, { sub: 2 }); K.box(butt - 0.005, butt, -0.137, -0.018, 0.0208, 0.0208, M.BLACK);
}
function chassis(K, X, o) { // alloy body, separate grip, butt on a frame
  const { butt, fore, m = M.TAN, c = 0.2, w = 0.021, style = 'frame', acc = M.BLACK, tube = 0 } = o;
  K.loft([[-0.075, -0.012, -0.052, w * 0.86, 7], [-0.03, -0.006, -0.060, w, 7], [0.075, -0.004, -0.062, w, 7], [0.14, -0.004, -0.058, w, 7], [c + 0.02, -0.002, -0.052, w, 7]], m, { sub: 2, lin: true, s: 20 });
  if (tube) { K.lathe([[c - 0.005, tube * 0.9], [c, tube], [fore - 0.006, tube], [fore, tube * 0.93], [fore, tube * 0.6]], o.fm ?? m, { s: 24, hard: true }); for (let k = 0; k < Math.floor((fore - c) / 0.05); k++) for (const a of [0.9, 2.24, 4.04, 5.38]) { const x = c + 0.03 + k * 0.05; K.rod([x, Math.cos(a) * tube * 1.004, Math.sin(a) * tube * 1.004], [x + 0.026, Math.cos(a) * tube * 1.004, Math.sin(a) * tube * 1.004], 0.0036, M.RUBBER, 6); } }
  else { K.loft([[c, 0.004, -0.054, w, 6.5], [c + (fore - c) * 0.5, 0.004, -0.052, w * 0.98, 6.5], [fore - 0.012, 0.003, -0.046, w * 0.94, 6], [fore, 0.000, -0.038, w * 0.8, 5]], o.fm ?? m, { sub: 2, lin: true, s: 20 }); for (let k = 0; k < Math.floor((fore - c) / 0.055); k++) for (const s of [-1, 1]) K.box(c + 0.03 + k * 0.055, c + 0.062 + k * 0.055, -0.030, -0.020, 0.0016, 0.0016, M.RUBBER, { z: s * w * 0.985 }); }
  if (style === 'thumb') { // one-piece green skin with a thumbhole
    K.loft([[butt, -0.014, -0.130, 0.0205, 4], [butt + 0.07, -0.012, -0.128, 0.0225, 4], [butt + 0.17, -0.014, -0.112, 0.022, 3.6], [-0.14, -0.018, -0.060, 0.020, 3.4], [-0.07, -0.010, -0.050, 0.021, 4]], m, { sub: 4 }); grip(K, -0.045, -0.050, m, { h: 0.098, a: 0.04 }); K.loft([[-0.155, -0.100, -0.122, 0.018, 3], [-0.115, -0.124, -0.142, 0.015, 3], [-0.085, -0.138, -0.152, 0.0145, 3]], m, { sub: 4 });
    K.loft([[butt + 0.05, 0.010, -0.02, 0.019, 3], [butt + 0.19, 0.010, -0.02, 0.019, 3]], M.BLACK, { sub: 2 });
  } else if (style === 'frame') {
    K.box(butt + 0.03, -0.07, -0.040, -0.016, 0.0125, 0.0125, m); K.rod([butt + 0.03, -0.112, 0], [-0.10, -0.044, 0], 0.0075, m, 10); K.box(butt, butt + 0.034, -0.132, -0.010, 0.0145, 0.0155, m);
    K.loft([[butt + 0.075, 0.012, -0.016, 0.0165, 3], [butt + 0.10, 0.016, -0.016, 0.0185, 3], [butt + 0.205, 0.016, -0.016, 0.0185, 3], [butt + 0.225, 0.010, -0.016, 0.016, 3]], acc, { sub: 3 }); K.peg('z', butt + 0.12, -0.028, 0.0125, 0.007, 0.0085, 0.008, M.BLACK, 12, 1); K.peg('z', butt + 0.022, -0.06, 0.0155, 0.007, 0.008, 0.0075, M.BLACK, 12, 1); grip(K, -0.035, -0.052, o.gm ?? M.POLY);
  } else if (style === 'tele') {
    K.cyl(butt + 0.03, -0.06, 0.0155, 0.0155, acc, { y: -0.018 }); K.loft([[butt, 0.004, -0.128, 0.015, 5], [butt + 0.05, 0.006, -0.118, 0.017, 5], [butt + 0.11, 0.004, -0.050, 0.019, 4]], m, { sub: 3 }); K.loft([[butt + 0.03, 0.020, -0.006, 0.017, 3], [butt + 0.17, 0.020, -0.006, 0.017, 3]], acc, { sub: 2 }); grip(K, -0.035, -0.052, o.gm ?? M.POLY);
  }
  K.loft([[butt - 0.022, -0.012, -0.133, 0.0165, 3.4], [butt - 0.001, -0.010, -0.133, 0.019, 3.4]], M.RUBBER, { sub: 2 });
}
function action(K, G, o = {}) { // bolt action receiver
  const c = o.c ?? 0.2, m = o.m ?? M.BLUE, r = o.r ?? 0.0165; K.lathe([[-0.075, 0], [-0.075, r * 0.86], [-0.06, r], [c - 0.028, r], [c, r * 1.02], [c + 0.004, r * 0.8]], m, { s: 20, hard: true });
  K.box(0.02, 0.105, -0.004, r * 0.78, 0.0042, 0.0042, M.RUBBER, { z: r * 0.78 }); // ejection port
  bolt(K, 0.02, { len: 0.095, ang: o.ang ?? 0.55, out: o.out ?? 0.05, knob: o.knob ?? 0.009, km: o.km, r: r * 0.6 });
  if (o.rail !== false) K.rail(o.r0 ?? -0.055, o.r1 ?? c + 0.01, r + 0.0075, o.rm ?? M.BLACK);
}
const railY = (r = 0.0165) => r + 0.0087;

// ---- the rifles ------------------------------------------------------------------------------------------------
const WOODS = {
  mosin: { fore: 0.80, m: M.WOOD, bands: [0.33, 0.62], ang: 0.95, out: 0.066, belly: -0.044, mag: [0.05, 0.13, -0.092], sight: 1, scopeY: 0.052, side: -0.012 },
  lee: { fore: 0.93, m: M.WOOD, bands: [0.45, 0.72], ang: 0.9, out: 0.052, mag: [0.045, 0.135, -0.108], nose: 1, sight: 1, comb: 0.012, km: M.BLACK },
  kar: { fore: 0.80, m: M.DARKWOOD, bands: [0.42, 0.66], ang: 1.0, out: 0.055, sight: 1, disc: 1 },
  arisaka: { fore: 0.86, m: M.WOOD, bands: [0.4, 0.7], ang: 0.35, out: 0.062, sight: 1 },
  isvec: { fore: 0.84, m: M.WOOD, bands: [0.38, 0.66], ang: 1.0, out: 0.056, sight: 1, steel: 1, disc: 1 }
};
function ahsap(K, G, k, sup) {
  const o = WOODS[k], c = 0.2, end = barrel(K, G, { c, r1: 0.0074, sup }), butt = end - G.len; woodStock(K, 0, { butt, fore: c + G.brl * o.fore, m: o.m, belly: o.belly ?? -0.042, comb: o.comb || 0, c });
  // upper hand guard and barrel bands
  K.loft([[c + 0.10, 0.0165, -0.004, 0.0175, 2.6], [c + 0.14, 0.0185, -0.004, 0.0185, 2.6], [c + G.brl * o.fore - 0.03, 0.0135, -0.004, 0.0145, 2.6]], o.m, { sub: 3 });
  for (const b of o.bands) K.loft([[c + G.brl * b - 0.007, 0.0205 - b * 0.004, -0.043 + b * 0.012, 0.0215 - b * 0.003, 3], [c + G.brl * b + 0.007, 0.0203 - b * 0.004, -0.0425 + b * 0.012, 0.0212 - b * 0.003, 3]], M.BLUE, { sub: 1 });
  if (o.nose) K.loft([[c + G.brl * o.fore - 0.01, 0.0165, -0.032, 0.0165, 3], [c + G.brl * o.fore + 0.03, 0.0155, -0.026, 0.0150, 3]], M.BLUE, { sub: 1 });
  action(K, G, { r: 0.0158, rail: false, ang: o.ang, out: o.out, km: o.km, m: o.steel ? M.STEEL : M.BLUE }); guard(K, -0.03, 0.045, -0.050, M.BLUE); if (o.mag) mag(K, o.mag[0], o.mag[1], o.mag[2], -0.04, 0.0125, M.BLUE, o.mag[2] < -0.1 ? 0.012 : 0.02);
  if (o.sight) { K.box(end - 0.028, end - 0.012, 0.006, 0.019, 0.0014, 0.0012, M.BLUE); K.curve([[end - 0.02, 0.007, -0.006], [end - 0.02, 0.022, -0.0085], [end - 0.02, 0.028, 0], [end - 0.02, 0.022, 0.0085], [end - 0.02, 0.007, 0.006]], 0.0012, M.BLUE, 5, 8); K.box(c + 0.05, c + 0.09, 0.014, 0.021, 0.0075, 0.0075, M.BLUE); }
  if (o.disc) K.peg('z', butt + 0.12, -0.075, 0.0212, 0.0012, 0.013, 0.013, M.BRASS, 16);
  K.curve([[c + G.brl * 0.36, -0.044, -0.004], [0.10, -0.098, -0.014], [-0.08, -0.135, -0.016], [butt + 0.10, -0.130, -0.004]], 0.0036, M.CLOTH, 6, 14); // sling
  K.box(-0.02, 0.05, 0.004, 0.030, 0.0030, 0.0030, M.BLUE, { z: -0.0195 }); K.box(0.0, 0.03, 0.028, 0.040, 0.012, 0.012, M.BLUE, { z: -0.008 });
  return { end, butt, ry: 0.0395, rx: 0.02, c };
}
const HUNT = {
  ssg69: { m: M.GREEN, w: 0.0245, cheek: 0, mag: 0, out: 0.05, fore: 0.44, r1: 0.0088 }, kefefs: { m: M.WOOD, w: 0.0245, cheek: 0, fore: 0.42 }, m24: { m: M.POLY, w: 0.0275, cheek: 0, fore: 0.46, bip: 1, r1: 0.0105 },
  k14: { m: M.TAN, w: 0.0265, cheek: 0.010, fore: 0.44, bip: 1, mag: 1, brake: 'hider', r1: 0.0105 }, nm149: { m: M.LAM, w: 0.026, cheek: 0.010, cm: M.LAM, fore: 0.44, bip: 1, mag: 1, brake: 'hider' }, tkiv: { m: M.LAM, w: 0.0275, cheek: 0.006, cm: M.LAM, fore: 0.50, bip: 1, brake: 'hider', r1: 0.0112 },
  frf2: { m: M.POLY, w: 0.0255, cheek: 0.014, cm: M.RUBBER, fore: 0.40, bip: 1, mag: 1, shroud: 0.0165, shroudTo: 0.88, brake: 'hider', gripW: 1 }, beretta: { m: M.WOOD, w: 0.026, cheek: 0.012, cm: M.WOOD, fore: 0.46, bip: 1, mag: 1, brake: 'hider', r1: 0.0108 }, m07: { m: M.GREEN, w: 0.0265, cheek: 0.012, fore: 0.45, bip: 1, mag: 1, brake: 'ports', r1: 0.0105 },
  ssg3000: { m: M.LAM, w: 0.027, cheek: 0.012, cm: M.LAM, fore: 0.43, bip: 1, mag: 1, brake: 'hider', r1: 0.0112 }, spr3: { m: M.GREEN, w: 0.0275, cheek: 0.012, fore: 0.46, bip: 1, mag: 1, brake: 'ports', r1: 0.0112, flute: 6 }, cz700: { m: M.LAM, w: 0.027, cheek: 0.012, cm: M.LAM, fore: 0.45, bip: 1, mag: 1, r1: 0.0112 },
  alejandro: { m: M.WOOD, w: 0.0255, cheek: 0.008, cm: M.WOOD, fore: 0.46, bip: 1, mag: 1, brake: 'hider' }, c14: { m: M.GREEN, w: 0.028, cheek: 0.013, fore: 0.46, bip: 1, mag: 1, brake: 'tank', flute: 6, r1: 0.0118 }
};
function avci(K, G, k, sup) {
  const o = HUNT[k], c = 0.2, extra = o.brake ? 0.05 : 0, end = barrel(K, G, { c, r1: o.r1 ?? 0.0092, brake: sup ? null : o.brake, sup, shroud: o.shroud, shroudTo: o.shroudTo, flute: o.flute, mat: M.BLACK }), butt = end + extra - G.len + 0.02;
  sniperStock(K, 0, { butt, fore: c + G.brl * o.fore, m: o.m, w: o.w, cheek: o.cheek, cm: o.cm ?? M.POLY, c }); action(K, G, { out: o.out ?? 0.052, m: M.BLACK, km: M.BLACK }); guard(K, -0.028, 0.045, -0.052); if (o.mag) mag(K, 0.055, 0.135, -0.096, -0.045, 0.0115, M.BLACK, 0.004); else K.box(0.052, 0.14, -0.054, -0.049, 0.012, 0.012, M.BLACK);
  screws(K, [[0.048, -0.030], [c - 0.02, -0.030]], o.w, M.STEEL, 0.003); K.box(c + 0.06, c + G.brl * o.fore - 0.03, -0.0475, -0.044, 0.006, 0.006, M.BLACK);
  return { end, butt, ry: railY(), rx: 0.02, c, bip: o.bip ? [c + G.brl * o.fore - 0.045, -0.042] : [c + G.brl * o.fore - 0.045, -0.040] };
}
const CHAS = {
  bora: { m: M.TAN, style: 'frame', fore: 0.52, tube: 0.0235, brake: 'arrow', flute: 6 }, kn12: { m: M.TAN, style: 'frame', fore: 0.56, brake: 'arrow', flute: 6, acc: M.TAN }, knt: { m: M.GREEN, style: 'frame', fore: 0.46, brake: 'ports' }, k11: { m: M.BLACK, style: 'tele', fore: 0.36, tube: 0.021, brake: 'hider' }, siyavas: { m: M.TAN, style: 'frame', fore: 0.5, brake: 'ports', acc: M.TAN },
  cslr4: { m: M.TAN, style: 'frame', fore: 0.60, tube: 0.0235, brake: 'arrow' }, yalguzaq: { m: M.BLACK, style: 'tele', fore: 0.54, tube: 0.024, brake: 'tank' }, satevari: { m: M.TAN, style: 'tele', fore: 0.62, tube: 0.0245, brake: 'tank' }, trg: { m: M.GREEN, style: 'thumb', fore: 0.42, brake: 'ports', flute: 0 }, dan: { m: M.BLACK, style: 'frame', fore: 0.50, brake: 'tank' },
  apr: { m: M.BLACK, style: 'frame', fore: 0.48, brake: 'tank', flute: 6, w: 0.022 }, ballista: { m: M.TAN, style: 'frame', fore: 0.50, brake: 'tank', flute: 8, w: 0.0235 }, orsis: { m: M.BLACK, style: 'frame', fore: 0.44, brake: 'arrow', flute: 6 }, awm: { m: M.GREEN, style: 'thumb', fore: 0.42, brake: 'arrow', flute: 6, w: 0.0235 }, rs9: { m: M.TAN, style: 'frame', fore: 0.60, tube: 0.026, brake: 'tank', flute: 6 }
};
function sasi(K, G, k, sup) {
  const o = CHAS[k], c = 0.21, ex = o.brake === 'hider' ? 0.045 : 0.075, end = barrel(K, G, { c, r0: G.d / 2000 + 0.0098, r1: G.d / 2000 + 0.0068, brake: sup ? null : o.brake, sup, flute: o.flute, mat: M.BLACK, bw: G.d > 8 ? 0.030 : 0.025 }), butt = end + ex - G.len + 0.022;
  chassis(K, 0, { butt, fore: c + G.brl * o.fore, m: o.m, c, w: o.w ?? 0.021, style: o.style, tube: o.tube, acc: o.acc }); action(K, G, { c, r: 0.0172, m: M.BLACK, km: M.POLY, knob: 0.0105, out: 0.054, r1: o.tube ? c + G.brl * o.fore - 0.01 : c + 0.01 }); guard(K, -0.030, 0.046, -0.058); mag(K, 0.055, 0.055 + (G.d > 8 ? 0.10 : 0.08), G.mag > 8 ? -0.135 : -0.108, -0.055, 0.0125, M.BLACK, 0.004);
  screws(K, [[0.03, -0.035], [0.14, -0.030], [c + 0.0, -0.030]], o.w ?? 0.021, M.STEEL, 0.0034);
  return { end, butt, ry: railY(0.0172), rx: 0.03, c, bip: [c + G.brl * o.fore - 0.03, o.tube ? -o.tube : -0.042] };
}
function yari(K, G, k, sup) {
  const c = 0.17; let end, butt, ry = 0.040, rx = -0.01, bip = [c + 0.30, -0.03];
  if (k === 'svd' || k === 'psl' || k === 'm76' || k === 'tabuk') {
    end = barrel(K, G, { c, r1: 0.0078, brake: sup ? null : 'hider', sup }); butt = end + 0.045 - G.len;
    K.loft([[-0.105, 0.020, -0.030, 0.0165, 6], [-0.04, 0.027, -0.034, 0.017, 6], [c - 0.01, 0.027, -0.034, 0.0165, 6], [c + 0.012, 0.018, -0.030, 0.0150, 6]], M.BLUE, { sub: 1 }); K.loft([[-0.10, 0.030, 0.012, 0.0150, 3.4], [c - 0.02, 0.031, 0.012, 0.0150, 3.4]], M.BLACK, { sub: 1 }); // dust cover
    K.part = 1; K.rod([0.05, 0.016, 0.014], [0.052, 0.018, 0.036], 0.0045, M.STEEL); K.part = 0; K.box(0.03, 0.10, 0.010, 0.022, 0.001, 0.001, M.STEEL, { z: 0.0165 });
    const w = k === 'svd' ? M.LAM : M.WOOD; K.loft([[c + 0.01, 0.026, -0.030, 0.0205, 3.2], [c + 0.10, 0.030, -0.028, 0.0225, 3], [c + 0.23, 0.026, -0.022, 0.0195, 3], [c + 0.25, 0.022, -0.018, 0.017, 3]], w, { sub: 4 }); for (let q = 0; q < 4; q++) for (const s of [-1, 1]) K.box(c + 0.05 + q * 0.045, c + 0.075 + q * 0.045, 0.004, 0.012, 0.0012, 0.0012, M.RUBBER, { z: s * 0.0218 });
    K.cyl(c + 0.24, end - 0.16, 0.0062, 0.0062, M.BLUE, { y: 0.020 }); K.box(end - 0.17, end - 0.13, -0.008, 0.030, 0.008, 0.008, M.BLUE); K.box(end - 0.10, end - 0.085, 0.006, 0.040, 0.0015, 0.0015, M.BLUE);
    if (k === 'svd' || k === 'psl') { const wt = k === 'svd' ? M.LAM : M.WOOD; K.loft([[butt, -0.022, -0.140, 0.0165, 3], [butt + 0.022, -0.020, -0.136, 0.0185, 3]], wt, { sub: 2 }); K.loft([[butt + 0.01, -0.018, -0.046, 0.0175, 3], [-0.15, -0.006, -0.032, 0.0165, 3], [-0.09, 0.006, -0.030, 0.0165, 3]], wt, { sub: 4 }); K.loft([[butt + 0.01, -0.112, -0.136, 0.0165, 3], [-0.17, -0.112, -0.136, 0.0155, 3], [-0.105, -0.120, -0.142, 0.0150, 3]], wt, { sub: 4 }); grip(K, -0.068, -0.026, wt, { h: 0.115, a: 0.045 }); K.loft([[butt + 0.09, 0.012, -0.022, 0.015, 3], [butt + 0.22, 0.012, -0.018, 0.015, 3]], M.RUBBER, { sub: 2 }); }
    else { woodStockButt(K, butt, w); grip(K, -0.072, -0.030, k === 'm76' ? M.POLY : M.WOOD); }
    guard(K, -0.038, 0.040, -0.032, M.BLUE); mag(K, 0.045, 0.045 + (k === 'tabuk' ? 0.07 : 0.085), k === 'tabuk' ? -0.135 : -0.115, -0.028, 0.0118, M.BLUE, k === 'tabuk' ? 0.03 : 0.012); K.box(-0.07, 0.05, 0.028, 0.046, 0.0045, 0.0045, M.BLACK, { z: -0.018 }); ry = 0.058;
  } else if (k === 'ar') {
    end = barrel(K, G, { c, r1: 0.0095, brake: sup ? null : 'hider', sup, mat: M.BLACK }); butt = end + 0.045 - G.len; const m = M.BLACK;
    K.loft([[-0.075, 0.026, -0.024, 0.0165, 7], [c, 0.027, -0.022, 0.0165, 7]], m, { sub: 1 }); K.loft([[-0.075, -0.018, -0.056, 0.0150, 7], [0.03, -0.018, -0.060, 0.0155, 7], [0.10, -0.018, -0.070, 0.0155, 7]], m, { sub: 1 }); K.lathe([[c, 0.0235], [c + 0.34, 0.0235], [c + 0.345, 0.018]], m, { s: 22, hard: true });
    for (let q = 0; q < 6; q++) for (const a of [1.57, 3.14, 4.71]) K.rod([c + 0.03 + q * 0.05, Math.cos(a) * 0.0236, Math.sin(a) * 0.0236], [c + 0.055 + q * 0.05, Math.cos(a) * 0.0236, Math.sin(a) * 0.0236], 0.0036, M.RUBBER, 6);
    K.cyl(butt + 0.03, -0.07, 0.0150, 0.0150, m, { y: 0.0 }); K.loft([[butt, 0.014, -0.120, 0.0150, 4], [butt + 0.06, 0.016, -0.100, 0.0185, 4], [butt + 0.20, 0.016, -0.034, 0.0185, 4]], M.POLY, { sub: 3 }); K.loft([[butt - 0.012, 0.014, -0.122, 0.0155, 3.4], [butt, 0.014, -0.122, 0.0165, 3.4]], M.RUBBER, { sub: 1 });
    grip(K, -0.045, -0.050, M.POLY); guard(K, -0.028, 0.045, -0.058); mag(K, 0.045, 0.10, G.d > 6 ? -0.150 : -0.165, -0.062, 0.0115, M.BLACK, 0.012); K.box(0.03, 0.085, 0.000, 0.016, 0.0008, 0.0008, M.STEEL, { z: 0.0168 }); K.part = 1; K.rod([-0.07, 0.022, -0.012], [-0.07, 0.022, 0.012], 0.004, M.BLACK); K.part = 0; K.rail(-0.07, c + 0.33, 0.0325); ry = 0.0337; bip = [c + 0.30, -0.0235];
  } else { // g3 family
    end = barrel(K, G, { c, r1: k === 'psg1' ? 0.0125 : 0.0085, brake: k === 'psg1' || sup ? null : 'hider', sup, mat: M.BLACK }); butt = end + (k === 'psg1' ? 0 : 0.045) - G.len; const m = M.BLACK;
    K.loft([[-0.145, 0.022, -0.030, 0.0165, 4], [-0.12, 0.024, -0.028, 0.0165, 4], [c + 0.02, 0.024, -0.022, 0.0165, 4]], m, { sub: 1 }); K.cyl(c, c + 0.26, 0.0095, 0.0095, m, { y: 0.026 }); K.loft([[c + 0.01, 0.004, -0.044, 0.0235, 3.4], [c + 0.12, 0.008, -0.046, 0.0255, 3.2], [c + 0.23, 0.006, -0.038, 0.0230, 3.2], [c + 0.245, 0.0, -0.030, 0.019, 3]], M.POLY, { sub: 4 });
    if (k === 'psg1') { sniperButt(K, butt, M.POLY); grip(K, -0.05, -0.030, M.DARKWOOD, { h: 0.118 }); K.box(-0.095, -0.02, -0.150, -0.140, 0.026, 0.024, M.DARKWOOD); } else { K.loft([[butt, 0.004, -0.120, 0.017, 4], [butt + 0.10, 0.010, -0.090, 0.0185, 4], [-0.11, 0.020, -0.026, 0.0175, 4]], M.POLY, { sub: 3 }); grip(K, -0.05, -0.030, M.POLY); }
    guard(K, -0.032, 0.042, -0.034); mag(K, 0.045, 0.115, -0.130, -0.026, 0.0118, M.BLACK, 0.014); K.part = 1; K.rod([c + 0.05, 0.026, -0.008], [c + 0.05, 0.030, -0.036], 0.0042, M.BLACK); K.part = 0; K.rail(-0.08, 0.10, 0.036); ry = 0.0372;
  }
  return { end, butt, ry, rx, c, bip };
}
function woodStockButt(K, butt, m) { K.loft([[butt, -0.030, -0.146, 0.0190, 3], [butt + 0.04, -0.024, -0.138, 0.0210, 2.8], [butt + 0.16, -0.012, -0.090, 0.0205, 2.6], [-0.10, 0.004, -0.032, 0.0175, 3]], m, { sub: 5 }); K.loft([[butt - 0.006, -0.028, -0.147, 0.019, 3], [butt, -0.028, -0.147, 0.0195, 3]], M.BLUE, { sub: 1 }); }
function sniperButt(K, butt, m) { K.loft([[butt, -0.004, -0.135, 0.0185, 3.4], [butt + 0.08, 0.002, -0.118, 0.0205, 3.2], [-0.13, 0.008, -0.034, 0.0185, 3.4]], m, { sub: 4 }); K.loft([[butt + 0.06, 0.018, -0.02, 0.0175, 3], [butt + 0.20, 0.018, -0.02, 0.0175, 3]], m, { sub: 2 }); K.loft([[butt - 0.022, -0.002, -0.138, 0.017, 3.2], [butt - 0.004, -0.002, -0.138, 0.0185, 3.2]], M.RUBBER, { sub: 2 }); }
function bullpup(K, G, k, sup) { // the action sits behind the trigger
  const big = G.d > 8, end0 = k === 'dsr' ? 0.45 : k === 'srs' ? 0.40 : k === 'bor' ? 0.45 : 0.46, c = end0 - G.brl + 0.12, br = { dsr: 'ports', srs: 'tank', bor: 'arrow', qbu: 'hider' }[k];
  const end = barrel(K, G, { c, r1: G.d / 2000 + (k === 'qbu' ? 0.005 : 0.0065), brake: sup ? null : br, sup, mat: M.BLACK, flute: k === 'srs' || k === 'dsr' ? 6 : 0 }), butt = end + 0.07 - G.len + 0.02, m = { dsr: M.BLACK, srs: M.TAN, bor: M.GREEN, qbu: M.POLY }[k];
  K.loft([[butt, 0.012, -0.108, 0.0195, 5], [butt + 0.04, 0.016, -0.104, 0.0225, 5], [butt + 0.26, 0.018, -0.070, 0.0235, 5.5], [-0.09, 0.018, -0.050, 0.0225, 5.5], [0.03, 0.017, -0.048, 0.0225, 5.5], [0.12, 0.016, -0.046, 0.0225, 5.5]], m, { sub: 2, lin: true });
  K.loft([[0.11, 0.018, -0.044, 0.0222, 5], [end - 0.30, 0.020, -0.040, 0.0222, 5], [end - 0.285, 0.014, -0.034, 0.018, 5]], k === 'bor' ? M.BLACK : m, { sub: 1 }); for (let q = 0; q < 4; q++) for (const s of [-1, 1]) K.box(0.13 + q * 0.035, 0.152 + q * 0.035, -0.016, 0.0, 0.0012, 0.0012, M.RUBBER, { z: s * 0.0222 });
  grip(K, -0.035, -0.046, M.POLY); guard(K, -0.022, 0.05, -0.048); mag(K, butt + 0.155, butt + 0.155 + (big ? 0.1 : 0.075), -0.145, -0.07, 0.0125, M.BLACK, 0.006); K.loft([[butt + 0.03, 0.030, 0.010, 0.0165, 3], [butt + 0.21, 0.030, 0.010, 0.0165, 3]], M.RUBBER, { sub: 2 }); K.loft([[butt - 0.018, 0.012, -0.110, 0.0185, 3.4], [butt, 0.012, -0.110, 0.0198, 3.4]], M.RUBBER, { sub: 1 });
  if (G.act === 'B') bolt(K, butt + 0.27, { len: 0.10, out: 0.058, ang: 0.35, knob: 0.0105, km: M.POLY }); K.rail(-0.14, end - 0.31, 0.031); if (k === 'dsr') mag(K, 0.065, 0.125, -0.110, -0.040, 0.0115, M.BLACK, 0.004);
  screws(K, [[-0.05, -0.02], [0.06, -0.02], [butt + 0.08, -0.05]], 0.0225); return { end, butt, ry: 0.0322, rx: -0.045, c, bip: [end - 0.34, -0.040] };
}
const HEAVY = {
  m82: { m: M.BLACK, body: 'm82', brake: 'arrow', bw: 0.048, fore: 0.32 }, m200: { m: M.BLACK, body: 'tube', brake: 'big', shroud: 0.024, handle: 1, fore: 0.42 }, tac50: { m: M.TAN, body: 'stock', brake: 'big', flute: 8, fore: 0.42 }, ax50: { m: M.TAN, body: 'tube', brake: 'tank', tubeR: 0.029, fore: 0.5 }, hecate: { m: M.TAN, body: 'frame', brake: 'big', flute: 8, fore: 0.2, wood: 1 }, hs50: { m: M.BLACK, body: 'frame', brake: 'tank', flute: 8, fore: 0.2 },
  fh50: { m: M.GREEN, body: 'frame', brake: 'arrow', fore: 0.2 }, csr: { m: M.TAN, body: 'tube', brake: 'big', tubeR: 0.028, fore: 0.45 }, falcon: { m: M.GREEN, body: 'frame', brake: 'tank', fore: 0.18, handle: 1 }, tor: { m: M.GREEN, body: 'bull', brake: 'tank', fore: 0.2, handle: 1 }, m93: { m: M.GREEN, body: 'stock', brake: 'tank', fore: 0.24, handle: 1 }, spr2: { m: M.GREEN, body: 'frame', brake: 'tank', fore: 0.22, handle: 1 },
  lynx: { m: M.TAN, body: 'bull', brake: 'tank', fore: 0.32, auto: 1 }, ntw: { m: M.GREEN, body: 'cannon', brake: 'big', fore: 0.12, handle: 1 }, rt20: { m: M.BLACK, body: 'tubeback', brake: 'tank', fore: 0.2 }, snipex: { m: M.BLACK, body: 'cannon', brake: 'tank', fore: 0.2, handle: 1 }, ist: { m: M.TAN, body: 'cannon', brake: 'tank', fore: 0.25, handle: 1 }
};
function amr(K, G, k, sup) {
  const o = HEAVY[k], bull = o.body === 'bull' || o.body === 'tubeback', f = G.d > 14 ? 1.28 : G.d > 12 ? 1.12 : 1, exb = o.brake === 'big' ? 0.128 : 0.09 * f, c = bull ? 0.62 - G.brl * 0.35 - (G.len < 1.2 ? 0.27 : 0.14) : 0.26;
  const end = barrel(K, G, { c, r0: G.d / 2000 + 0.0145, r1: G.d / 2000 + 0.0085, brake: sup ? null : o.brake, sup, flute: o.flute, mat: M.BLACK, bw: (o.bw || 0.040) * f, bl: 0.09 * f, shroud: o.shroud, shroudTo: 0.45 }), butt = end + exb - G.len + 0.025, r = 0.024 * f, m = o.m;
  if (o.body === 'm82') { K.loft([[-0.36, 0.026, -0.030, 0.021, 6], [-0.30, 0.034, -0.034, 0.024, 6], [c + 0.02, 0.034, -0.034, 0.024, 6], [c + G.brl * 0.32, 0.030, -0.026, 0.022, 6]], m, { sub: 1 }); K.loft([[-0.34, -0.026, -0.064, 0.019, 6], [0.02, -0.026, -0.070, 0.0205, 6], [0.20, -0.026, -0.068, 0.0205, 6], [c + 0.16, -0.022, -0.044, 0.019, 6]], M.GREY, { sub: 1 }); for (let q = 0; q < 6; q++) for (const s of [-1, 1]) K.peg('z', c + 0.03 + q * 0.03, 0.002, s * 0.023, s * 0.0016, 0.0075, 0.0075, M.RUBBER, 12); K.loft([[butt, 0.024, -0.112, 0.0215, 4], [butt + 0.05, 0.020, -0.070, 0.0215, 4]], m, { sub: 2 }); grip(K, -0.045, -0.066, M.POLY); K.part = 1; K.rod([0.10, 0.012, 0.022], [0.10, 0.012, 0.050], 0.006, M.STEEL); K.part = 0; mag(K, 0.075, 0.215, -0.165, -0.064, 0.0165, M.BLACK, 0.008); K.curve([[0.20, 0.036, 0], [0.22, 0.085, 0], [0.33, 0.085, 0], [0.35, 0.034, 0]], 0.007, M.BLACK, 8, 12); }
  else if (bull) { K.loft([[butt, 0.030, -0.110, 0.026, 5], [butt + 0.05, 0.036, -0.104, 0.030, 5], [butt + 0.36, 0.036, -0.070, 0.029, 5], [-0.06, 0.034, -0.052, 0.026, 5], [c + G.brl * o.fore, 0.030, -0.046, 0.025, 5]], m, { sub: 1 }); if (o.body === 'tubeback') { K.lathe([[butt - 0.10, 0.030], [butt - 0.02, 0.022], [0.10, 0.022], [0.12, 0.012]], M.GREY, { y: 0.062, s: 20, hard: true }); } grip(K, -0.035, -0.050, M.POLY); if (G.mag > 1) mag(K, butt + 0.20, butt + 0.33, -0.170, -0.07, 0.0170, M.BLACK, 0.006); K.loft([[butt + 0.05, 0.052, 0.030, 0.018, 3], [butt + 0.24, 0.052, 0.030, 0.018, 3]], M.RUBBER, { sub: 2 }); if (G.act === 'B') bolt(K, butt + 0.36, { len: 0.12, out: 0.075, ang: 0.3, knob: 0.013, r: 0.014, km: M.POLY }); else { K.part = 1; K.rod([0.02, 0.02, 0.026], [0.02, 0.02, 0.056], 0.006, M.STEEL); K.part = 0; } }
  else {
    const L = o.body === 'cannon' ? -0.22 * f : -0.13; K.lathe([[L, 0], [L, r * 0.88], [L + 0.015, r], [c - 0.03, r], [c + 0.02, r * 1.06], [c + 0.03, r * 0.8]], M.BLACK, { s: 22, hard: true }); K.box(0.03, 0.17, -0.004, r * 0.78, 0.0052, 0.0052, M.RUBBER, { z: r * 0.80 }); bolt(K, 0.0, { len: 0.10 * f, out: 0.078, ang: 0.4, knob: 0.0135, r: r * 0.62, km: M.POLY });
    if (o.body === 'stock') { sniperStock(K, 0, { butt, fore: c + G.brl * o.fore, m, w: 0.032, cheek: 0.016, cm: M.POLY, c }); }
    else if (o.body === 'tube') { K.loft([[-0.12, -0.012, -0.066, 0.023, 6], [c + 0.03, -0.010, -0.070, 0.026, 6]], m, { sub: 1 }); const t = o.tubeR || 0.030; K.lathe([[c, t * 0.92], [c + 0.004, t], [c + G.brl * o.fore, t], [c + G.brl * o.fore + 0.006, t * 0.75]], m, { s: 24, hard: true }); for (let q = 0; q < 5; q++) for (const a of [1.57, 2.6, 3.7, 4.71]) K.rod([c + 0.03 + q * 0.055, Math.cos(a) * t * 1.004, Math.sin(a) * t * 1.004], [c + 0.062 + q * 0.055, Math.cos(a) * t * 1.004, Math.sin(a) * t * 1.004], 0.0045, M.RUBBER, 6); buttFrame(K, butt, -0.11, m); }
    else { K.loft([[-0.15, -0.014, -0.064, 0.023, 6], [c + 0.02, -0.010, -0.070, 0.026, 6], [c + G.brl * o.fore, -0.014, -0.050, 0.022, 6]], m, { sub: 1 }); buttFrame(K, butt, L * 0.8, m, o.wood ? M.WOOD : 0, o.body === 'cannon'); }
    if (o.body !== 'stock') grip(K, -0.045, -0.062, o.wood ? M.WOOD : M.POLY, { h: 0.115 }); guard(K, -0.030, 0.05, -0.066); if (G.mag > 1) (k === 'ntw') ? (K.part = 3, K.box(0.06, 0.20, -0.032, 0.032, 0.038, 0.038, M.BLACK, { z: -0.060 }), K.part = 0) : mag(K, 0.060, 0.060 + 0.135 * f, -0.150 * f, o.body === 'stock' ? -0.030 : -0.062, 0.0165 * f, M.BLACK, 0.006);
  }
  if (o.handle) K.curve([[c - 0.06, r, 0.0], [c - 0.05, r + 0.058, 0.0], [c + 0.08, r + 0.058, 0.0], [c + 0.09, r * 0.8, 0.0]], 0.0075, M.BLACK, 8, 12);
  const ry = o.body === 'm82' ? 0.0435 : bull ? 0.0475 : r + 0.0095; K.rail(bull ? -0.12 : -0.10, bull ? 0.14 : 0.16, ry - 0.0012); return { end, butt, ry, rx: bull ? 0.0 : 0.0, c, bip: [c + G.brl * (o.body === 'cannon' ? 0.02 : Math.max(0.10, o.fore - 0.08)), -0.046], big: 1 };
}
function buttFrame(K, butt, x, m, wood = 0, heavy = false) {
  const r = heavy ? 0.0125 : 0.0095; if (wood) { K.loft([[butt, 0.004, -0.132, 0.021, 3], [butt + 0.08, 0.008, -0.118, 0.023, 2.8], [butt + 0.22, 0.004, -0.050, 0.021, 3]], wood, { sub: 4 }); K.cyl(butt + 0.20, x, 0.015, 0.015, M.BLACK, { y: -0.018 }); } else { K.cyl(butt + 0.02, x + 0.02, r * 1.4, r * 1.4, m, { y: -0.004 }); K.rod([butt + 0.02, -0.108, 0], [x, -0.040, 0], r, m, 10); K.box(butt, butt + 0.030, -0.130, 0.016, 0.0165, 0.0175, m); }
  K.loft([[butt + 0.05, 0.034, 0.006, 0.0185, 3], [butt + 0.20, 0.034, 0.006, 0.0185, 3]], M.RUBBER, { sub: 2 }); K.loft([[butt - 0.026, 0.014, -0.134, 0.019, 3.2], [butt - 0.001, 0.014, -0.134, 0.0205, 3.2]], M.RUBBER, { sub: 2 });
}

// ---- scopes ------------------------------------------------------------------------------------------------------
const GLASSES = { pu: { l: 0.168, t: 0.013, o: 0.0135, e: 0.0140, tur: 1 }, s6: { l: 0.315, t: 0.0130, o: 0.0245, e: 0.0190 }, s39: { l: 0.325, t: 0.0130, o: 0.0245, e: 0.0205 }, s412: { l: 0.352, t: 0.0150, o: 0.0295, e: 0.0215 }, s525: { l: 0.385, t: 0.0170, o: 0.0325, e: 0.0225 }, s636: { l: 0.420, t: 0.0175, o: 0.0325, e: 0.0235 }, ter: { l: 0.30, t: 0.0220, o: 0.0330, e: 0.0220, box: 1 } };
export function addScope(K, id, x, y) {
  const s = GLASSES[id] || GLASSES.pu, h = y + s.o + 0.006 > y + s.t + 0.010 ? y + s.o + 0.006 : y + s.t + 0.010, L = s.l, x0 = x - L * 0.46, m = M.BLACK; K.part = 6;
  K.lathe([[x0, s.e * 0.9], [x0 + 0.002, s.e], [x0 + L * 0.16, s.e], [x0 + L * 0.21, s.e * 0.92], [x0 + L * 0.27, s.t], [x0 + L * 0.68, s.t], [x0 + L * 0.80, s.o], [x0 + L - 0.002, s.o], [x0 + L, s.o * 0.94], [x0 + L - 0.004, s.o * 0.86], [x0 + L - 0.03, s.o * 0.84]], m, { y: h, s: 26 });
  K.lathe([[x0 + L - 0.0045, s.o * 0.865], [x0 + L - 0.003, 0]], M.GLASS, { y: h, s: 26 }); K.lathe([[x0 - 0.0002, 0], [x0 + 0.0008, s.e * 0.91]], M.GLASS, { y: h, s: 26 }); K.lathe([[x0 + L * 0.165, s.e * 1.04], [x0 + L * 0.205, s.e * 1.04]], M.RUBBER, { y: h, s: 24 });
  const tx = x0 + L * 0.47; K.box(tx - 0.016, tx + 0.016, h - s.t * 1.05, h + s.t * 1.05, s.t * 1.06, s.t * 1.06, m); K.peg('y', tx, h + s.t, 0, 0.020, 0.0125, 0.0120, m, 22, 1); K.peg('z', tx, h, s.t, 0.018, 0.0120, 0.0115, m, 22, 1); if (id !== 'pu') K.peg('z', tx, h, -s.t, -0.015, 0.0125, 0.0120, m, 22, 1);
  if (s.box) K.box(x0 + L * 0.30, x0 + L * 0.70, h - 0.026, h + 0.026, 0.026, 0.026, m);
  for (const q of [0.33, 0.62]) { const rx = x0 + L * q; K.cyl(rx - 0.010, rx + 0.010, s.t + 0.0036, s.t + 0.0036, m, { y: h, s: 22 }); K.box(rx - 0.010, rx + 0.010, y - 0.001, h - s.t * 0.6, 0.0105, 0.0100, m); for (const z of [-1, 1]) K.peg('z', rx, y + 0.004, z * 0.0100, z * 0.0030, 0.0045, 0.0045, M.STEEL, 8); }
  K.part = 0; return { y: h, x0 };
}

const FAM = { ahsap, avci, sasi, yari, bullpup, amr };
export function buildGun(gun, o = {}) {
  const G = { ...gun, len: gun.len / 1000, brl: gun.brl / 1000 }, K = new Kit(), [fam, k] = G.shape.split(':'), r = FAM[fam](K, G, k, o.supp);
  const sc = o.scope ? addScope(K, o.scope, r.rx, r.ry) : null; if (o.bipod && r.bip) bipod(K, r.bip[0], r.bip[1], r.big ? 0.27 : 0.23);
  return { geo: K.geometry(), info: { ...r, eye: sc ? sc.y : 0.03, scopeX: sc ? sc.x0 : -0.05, muzzle: r.end } };
}

// ---- material -----------------------------------------------------------------------------------------------------
//             colour (linear)            metal rough pattern (0 none 1 wood 2 speckle 3 cloth 4 layers)
export const TABLE = [[0.020, 0.022, 0.027, 0.9, 0.34, 0], [0.018, 0.018, 0.019, 0.55, 0.52, 2], [0.128, 0.060, 0.022, 0, 0.54, 1], [0.017, 0.017, 0.018, 0, 0.62, 2], [0.062, 0.070, 0.038, 0, 0.66, 2], [0.27, 0.205, 0.125, 0, 0.62, 2], [0.012, 0.012, 0.012, 0, 0.85, 0], [0.012, 0.02, 0.05, 0.2, 0.06, 0], [0.38, 0.38, 0.37, 0.95, 0.30, 0], [0.20, 0.12, 0.06, 0, 0.45, 4], [0.13, 0.13, 0.13, 0.8, 0.42, 2], [0.62, 0.42, 0.16, 0.95, 0.32, 0], [0.066, 0.031, 0.014, 0, 0.50, 1], [0.030, 0.029, 0.026, 0, 0.75, 3], [0.075, 0.078, 0.050, 0, 0.92, 3], [0.4, 0.02, 0.01, 0, 0.5, 0]];
const GV = /* glsl */ `
in float aM; in float aT; out vec3 vP; out vec3 vN; out vec3 vO; flat out float vM; uniform vec4 uMove; uniform vec4 uMove2;
void main(){ vec3 p = position; float t = aT;
  if (t > 0.5 && t < 1.5) { float a = uMove.y, c = cos(a), s = sin(a); p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z); p.x -= uMove.x; }
  else if (t > 1.5 && t < 2.5) p.x -= uMove.z; else if (t > 2.5 && t < 3.5) p.y -= uMove.w; else if (t > 4.5 && t < 5.5) { p = mix(p, vec3(p.x, p.y, p.z), 1.0); if (uMove2.x > 0.0) p *= 1.0 - uMove2.x; }
  vO = position; vM = aM; vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const GF = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vO; flat in float vM; out vec4 outColor;
${COMMON}
uniform vec4 uTab[32]; uniform sampler2D uWood; uniform vec3 uEye; uniform mat3 uToWorld; uniform float uShade; uniform vec3 uKey; uniform float uStudio;
float D(float h, float a){ float q = h * h * (a * a - 1.0) + 1.0; return a * a / (PI * q * q); }
void main(){
  int m = int(vM + 0.5); vec4 A = uTab[m * 2], Bq = uTab[m * 2 + 1]; vec3 alb = A.rgb; float metal = A.a, rough = Bq.x, pat = Bq.y; vec3 N = normalize(vN); vec3 v = normalize(uEye - vP); if (dot(N, v) < 0.0) N = -N;
  vec2 u1 = vO.xy, u2 = vO.xz; float n = texture(uNoise, vO.xy * 9.0 + vO.z * 5.0).g, f = texture(uNoise, (vO.xy + vO.z) * 27.3).b * 0.5 + texture(uNoise, (vO.yx * vec2(1.0, 1.3) + vO.z) * 43.7 + 0.37).b * 0.5;
  if (pat > 0.5 && pat < 1.5) { vec3 w = texture(uWood, vec2(vO.x * 1.15 + 0.2, (vO.y + vO.z * 0.6) * 3.4)).rgb; float l = dot(w, vec3(0.333)) / 0.163, str = texture(uNoise, vec2(vO.x * 0.9, (vO.y + vO.z * 0.7) * 21.0)).g; alb *= clamp(l * l * l, 0.3, 1.9) * (0.72 + 0.56 * str) * mix(vec3(1.0), w / max(l * 0.163, 0.05), 0.35); rough += (n - 0.5) * 0.16 + (0.5 - str) * 0.1; }
  else if (pat > 3.5) { float k = vO.y * 260.0 + vO.z * 60.0 + (n - 0.5) * 1.4; float s = step(0.5, fract(k * 0.5)); alb = mix(vec3(0.125, 0.072, 0.038), vec3(0.066, 0.052, 0.036), s) * (0.75 + 0.5 * f); }
  else if (pat > 2.5) { alb *= 0.6 + 0.8 * f; alb = mix(alb, alb * vec3(0.55, 0.5, 0.45), smoothstep(0.5, 0.6, n)); }
  else if (pat > 1.5) { alb *= 0.82 + 0.36 * f; rough = clamp(rough + (f - 0.5) * 0.25, 0.1, 1.0); }
  if (metal > 0.5) { alb *= 0.85 + 0.3 * n; rough = clamp(rough + (n - 0.5) * 0.18, 0.08, 1.0); }
  vec3 Nw = uToWorld * N, Vw = uToWorld * v, L = uSun; vec3 F0 = mix(vec3(0.04), alb * 1.0 + 0.02 * metal, metal); vec3 dif = alb * (1.0 - metal);
  float nv = max(dot(Nw, Vw), 0.02), a = rough * rough; vec3 col = vec3(0.0);
  for (int i = 0; i < 2; i++) { vec3 lc = i == 0 ? uSunCol * uShade : uKey; vec3 ld = i == 0 ? L : normalize(uToWorld * vec3(-0.35, 0.8, 0.5)); float nl = max(dot(Nw, ld), 0.0); if (nl <= 0.0) continue; vec3 h = normalize(ld + Vw); float nh = max(dot(Nw, h), 0.0), vh = max(dot(Vw, h), 0.0); vec3 F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0); float k = a * 0.5 + 0.0001; float G = 1.0 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k) * 4.0); col += lc * nl * (dif / PI + F * D(nh, max(a, 0.02)) * G * 1.0); }
  vec3 R = reflect(-Vw, Nw); vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
  vec3 env = R.y > 0.0 ? skyLut(normalize(vec3(R.x, max(R.y, 0.02), R.z))) * 1.2 : uAmbDown * 0.30; vec3 amb = ambient(R) / PI; env = mix(env, amb, clamp(rough * 1.25, 0.0, 1.0));
  float ao = 0.55 + 0.45 * smoothstep(-0.7, 0.6, Nw.y); col += dif * ambient(Nw) * ao / PI + env * F * ao;
  if (m == 7) col += skyLut(normalize(vec3(R.x, abs(R.y) + 0.05, R.z))) * vec3(0.30, 0.22, 0.42) * 0.8;
  if (uThermal > 0.5) { outColor = vec4(vec3(0.10) / uExposure, 1.0); return; }
  outColor = vec4(col, 1.0);
}`;
export function gunMaterial(engine, wood) {
  const tab = []; TABLE.forEach((t) => { tab.push(new THREE.Vector4(t[0], t[1], t[2], t[3]), new THREE.Vector4(t[4], t[5], 0, 0)); });
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GV, fragmentShader: GF, uniforms: { ...engine.U, uTab: { value: tab }, uWood: { value: wood }, uEye: { value: new THREE.Vector3() }, uToWorld: { value: new THREE.Matrix3() }, uShade: { value: 1 }, uKey: { value: new THREE.Vector3() }, uStudio: { value: 0 }, uMove: { value: new THREE.Vector4(0, 0, 0, 0) }, uMove2: { value: new THREE.Vector4(0, 0, 0, 0) } } });
}
export { Kit };
