// What the hands hold in the game of staying alive: the axe with its swing, and the bow that the hunter has made.
import * as THREE from '../lib/three.module.js';
import { gunMaterial, Kit, MAT } from './gunmodel.js';
import { grip } from './weapon.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// the handle stands along y, the edge looks to +x
function axe() {
  const K = new Kit(), W = MAT.ASH, S = MAT.STEEL, D = MAT.FORGED, P = (y, x, rx, rz) => [y, x, rx, rz]; const st = [P(-0.300, -0.022, 0.0200, 0.0150), P(-0.288, -0.024, 0.0215, 0.0158), P(-0.262, -0.018, 0.0180, 0.0136), P(-0.200, -0.004, 0.0152, 0.0122), P(-0.100, 0.006, 0.0150, 0.0118), P(0.020, 0.006, 0.0152, 0.0116), P(0.140, 0.001, 0.0165, 0.0112), P(0.215, -0.001, 0.0195, 0.0110), P(0.262, 0, 0.0220, 0.0108), P(0.330, 0, 0.0225, 0.0106), P(0.340, 0, 0.0205, 0.0090)];
  // an oval that follows a slightly bent line
  const ring = (y, x, rx, rz, s, m, prev) => { const row = []; for (let j = 0; j <= s; j++) { const a = (j / s) * 6.28319, c = Math.cos(a), d = Math.sin(a), nx = c / rx, nz = d / rz, l = Math.hypot(nx, nz); row.push(K.v(x + c * rx, y, d * rz, nx / l, 0, nz / l, m)); } if (prev) for (let j = 0; j < s; j++) K.quad(prev[j], row[j], row[j + 1], prev[j + 1]); return row; };
  let prev = null; for (let k = 0; k < st.length - 1; k++) for (let q = 0; q < 4; q++) { const t = q / 4, a = st[k], b = st[k + 1], u = t * t * (3 - 2 * t); prev = ring(mix(a[0], b[0], t), mix(a[1], b[1], u), mix(a[2], b[2], u), mix(a[3], b[3], u), 18, W, prev); }
  for (const [e, sg] of [[st[0], -1], [st[st.length - 1], 1]]) { const c = K.v(e[1], e[0] + sg * 0.004, 0, 0, sg, 0, W), row = []; for (let j = 0; j <= 18; j++) { const a = (j / 18) * 6.28319; row.push(K.v(e[1] + Math.cos(a) * e[2] * 0.96, e[0] + sg * 0.002, Math.sin(a) * e[3] * 0.96, 0, sg, 0, W)); } for (let j = 0; j < 18; j++) sg > 0 ? K.i.push(c, row[j + 1], row[j]) : K.i.push(c, row[j], row[j + 1]); }
  // the head, lofted from the poll to the edge: [x, top, bottom, half width]
  const top = (x) => 0.327 + 0.030 * Math.pow(cl((x - 0.02) / 0.12, 0, 1), 1.6), bot = (x) => 0.248 - 0.060 * Math.pow(cl((x - 0.015) / 0.125, 0, 1), 1.35);
  K.loft([[-0.050, 0.322, 0.256, 0.0135, 5], [-0.046, 0.326, 0.252, 0.0165, 5], [-0.028, 0.327, 0.249, 0.0190, 4.5], [0, 0.327, 0.248, 0.0205, 4], [0.026, top(0.026), bot(0.026), 0.0175, 4], [0.052, top(0.052), bot(0.052), 0.0118, 4.5], [0.082, top(0.082), bot(0.082), 0.0080, 5], [0.108, top(0.108), bot(0.108), 0.0056, 6], [0.118, top(0.118), bot(0.118), 0.0048, 6]], D, { sub: 4, s: 22 });
  K.loft([[0.1178, top(0.118) + 0.0001, bot(0.118) - 0.0001, 0.0049, 6], [0.128, top(0.128), bot(0.128), 0.0030, 6], [0.1385, top(0.139) - 0.002, bot(0.139) + 0.002, 0.0008, 6]], S, { sub: 3, s: 22 }); // ground bright
  K.box(-0.013, 0.013, 0.3385, 0.3425, 0.0022, 0.0022, MAT.DARKWOOD); // the wedge that keeps the head on
  return K.geometry();
}
// a stave with its string, along y; the middle of the grip at 0. Part 6: bends when drawn; part 7: the string; part 8: the arrow
function bow() {
  const K = new Kit(), W = MAT.ASH, H = 0.66, curve = (y) => -0.055 * (y / H) ** 2 - 0.045 * Math.max(0, Math.abs(y) / H - 0.8) ** 2; K.part = 6; let prev = null; const s = 12, N = 44;
  for (let k = 0; k <= N; k++) { const y = -H + (2 * H * k) / N, f = Math.abs(y) / H, w = mix(0.0165, 0.0062, f ** 1.1) * (y > -0.118 && y < 0.030 ? 1.10 : 1), t = mix(0.0140, 0.0062, f) * (y > -0.118 && y < 0.030 ? 1.20 : 1), x = curve(y), row = []; for (let j = 0; j <= s; j++) { const a = (j / s) * 6.28319, c = Math.cos(a), d = Math.sin(a), q = c < 0 ? 0.55 : 1; row.push(K.v(x + c * t * q + Math.sin(y * 31) * 0.0010, y, d * w, c, 0, d, y > -0.118 && y < 0.030 ? MAT.LEATHER : W)); } if (prev) for (let j = 0; j < s; j++) K.quad(prev[j], row[j], row[j + 1], prev[j + 1]); prev = row; }
  for (const sg of [-1, 1]) K.limb([[curve(H) - 0.004, sg * (H - 0.030), 0], [curve(H) - 0.004, sg * (H - 0.022), 0], [curve(H) - 0.003, sg * (H - 0.012), 0]], [0.0088, 0.0094, 0.0084], MAT.HEMP, { s: 12, seg: 6 }); // the loops of the string
  K.part = 7; prev = null; for (let k = 0; k <= 28; k++) { const y = -(H - 0.02) + (2 * (H - 0.02) * k) / 28, row = [], r = Math.abs(y) < 0.05 ? 0.0021 : 0.0014; for (let j = 0; j <= 6; j++) { const a = (j / 6) * 6.28319; row.push(K.v(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), MAT.HEMP)); } if (prev) for (let j = 0; j < 6; j++) K.quad(prev[j], row[j], row[j + 1], prev[j + 1]); prev = row; }
  K.part = 8; arrow(K); return K.geometry();
}
// along x: the nock at 0, the point ahead
export function arrow(K, L = 0.74) {
  K.cyl(0, L, 0.0041, 0.0036, MAT.ASH, { s: 8 }); K.limb([[L - 0.040, 0, 0], [L - 0.020, 0, 0], [L - 0.002, 0, 0]], [0.0052, 0.0058, 0.0048], MAT.HEMP, { s: 10, seg: 6 });
  { const x0 = L - 0.012, T = [x0 + 0.058, 0, 0], q = [[x0, 0.0105, 0], [x0 + 0.016, 0.0125, 0], [x0 + 0.036, 0.0080, 0]], z = 0.0036; for (const sy of [1, -1]) for (const sz of [1, -1]) { const m = [x0 + 0.018, 0, sz * z], p = [[x0 - 0.004, 0, sz * 0.0024], ...q.map((e) => [e[0], sy * e[1], 0]), T]; for (let k = 0; k < p.length - 1; k++) { const a = p[k], b = p[k + 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [m[0] - a[0], m[1] - a[1], m[2] - a[2]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1, g = n[2] * sz < 0 ? -1 : 1; n = n.map((e) => e / l * g); const I = [a, b, m].map((e) => K.v(...e, ...n, MAT.FLINT)); g > 0 ? K.i.push(...I) : K.i.push(I[0], I[2], I[1]); } } } // a flaked stone point
  for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 0.5, c = Math.cos(a), d = Math.sin(a), sh = [[0.022, 0.003], [0.030, 0.0145], [0.085, 0.0115], [0.112, 0.0035]], n = [0, -d, c]; let pv = null; for (const [x, h] of sh) { const row = [K.v(x, c * 0.0035, d * 0.0035, ...n, MAT.FEATHER), K.v(x - 0.006, c * h, d * h, ...n, MAT.FEATHER)]; if (pv) { K.quad(pv[0], row[0], row[1], pv[1]); K.quad(pv[1], row[1], row[0], pv[0]); } pv = row; } }
}

// a pose: place of the grip in front of the eye (x right, y up, -z ahead), where the handle points, where the edge looks
const V3 = (a) => new THREE.Vector3(...a), pose = (p, h, e) => { const Y = V3(h).normalize(), X = V3(e); X.addScaledVector(Y, -X.dot(Y)).normalize(); return { p: V3(p), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y))) }; };
const AXE = [pose([0.262, -0.232, -0.62], [-0.20, 0.92, -0.33], [-0.34, -0.20, -0.92]), pose([0.345, -0.085, -0.40], [0.40, 0.90, 0.16], [-0.62, 0.22, -0.75]), pose([0.105, -0.185, -0.47], [-0.46, 0.05, -0.88], [-0.80, -0.50, 0.33])], RUN = pose([0.250, -0.275, -0.57], [-0.62, 0.76, -0.18], [-0.30, -0.45, -0.84]);
const BOW = [pose([0.060, -0.232, -0.60], [0.46, 0.86, -0.20], [-0.10, 0.20, -0.97]), pose([0.037, -0.068, -0.62], [0.31, 0.95, 0], [-0.012, 0, -1]), pose([0.100, -0.330, -0.56], [0.80, 0.58, -0.15], [-0.10, 0.10, -0.98])];
const Qa = new THREE.Quaternion(), Pa = new THREE.Vector3();
export class Tools {
  constructor(E, wood, camo) {
    this.E = E; const mat = this.mat = gunMaterial(E, wood, false, true); mat.uniforms.uCamo = camo; const mk = (g, p) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; p.add(m); return m; }; this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; E.view.add(this.root); this.A = new THREE.Group(); this.B = new THREE.Group(); this.root.add(this.A, this.B);
    mk(axe(), this.A); const r = mk(grip(), this.A); r.position.set(0.012, 0.030, 0); const l = this.lh = mk(grip(), this.A); l.position.set(-0.006, -0.150, 0); l.scale.z = -1;
    mk(bow(), this.B); const bl = mk(grip(), this.B); bl.position.set(0.010, 0.002, 0); bl.scale.z = -1; this.br = mk(grip(), this.B); // the left hand holds the stave, the right one draws
    this.id = 'axe'; this.t = 0; this.sw = -1; this.down = 1; this.draw = 0; this.grab = -1; this.kick = 0; this.lag = [0, 0]; this.tv = [0, 0]; this.next = null; this.shot = 9; this.has = 1; this.show = true; this.k = 0.5;
  }
  take(id) { if (id === this.id && !this.next) return; this.next = id; }
  // starts a blow; true when it has begun
  swing() { if (this.sw >= 0 || this.down > 0.35 || this.id !== 'axe' || this.next) return false; this.sw = 0; this.hit = false; this.k = Math.random(); return true; }
  reach() { if (this.grab < 0) this.grab = 0; }
  get busy() { return this.sw >= 0; }
  // p: hunter, look: how far the view has turned, sun: whether the sun reaches him. Returns 'hit' at the moment of the blow
  update(dt, p, look, sun, draw = 0) {
    let ev = null; this.t += dt; this.shot += dt; const hide = p.swim || !!this.next; this.down = cl(this.down + (hide ? dt * 4.6 : -dt * 3.2), 0, p.swim ? 2 : 1); if (this.next && this.down >= 1) { this.id = this.next; this.next = null; this.sw = -1; }
    if (this.sw >= 0) { this.sw += dt; if (this.sw >= 0.31 && !this.hit) { this.hit = true; ev = 'hit'; this.kick = 1; } if (this.sw > 0.66) this.sw = -1; } this.kick *= Math.exp(-dt * 15); if (this.grab >= 0) { this.grab += dt * 2.6; if (this.grab >= 1) this.grab = -1; }
    const tk = Math.min(1, dt * 12), lk = Math.min(1, dt * 8); this.tv[0] += (look[0] / Math.max(dt, 1e-3) - this.tv[0]) * tk; this.tv[1] += (look[1] / Math.max(dt, 1e-3) - this.tv[1]) * tk; this.lag[0] += (cl(this.tv[0] * 0.00022, -0.05, 0.05) - this.lag[0]) * lk; this.lag[1] += (cl(this.tv[1] * 0.00022, -0.04, 0.04) - this.lag[1]) * lk;
    const run = (this.run = (this.run || 0) + ((p.running ? 1 : 0) - (this.run || 0)) * Math.min(1, dt * 7)), low = 0.022 * Math.min(1, p.speed / 2.5), wt = p.walkT, g = this.grab >= 0 ? Math.sin(this.grab * Math.PI) : 0, R = this.root; const bx = Math.sin(wt) * low * 0.5 + this.lag[0], by = -(Math.cos(wt) ** 2) * low * 0.5 + this.lag[1] + Math.sin(this.t * 1.6) * 0.0018 - this.down * 0.42 - g * 0.16 - (p.stance === 2 ? 0.015 : 0);
    if (this.id === 'axe') {
      const q = this.sw, a = q < 0 ? 0 : ss(0, 0.20, q), b = q < 0 ? 0 : ss(0.205, 0.31, q), c = q < 0 ? 0 : ss(0.40, 0.66, q); Pa.copy(AXE[0].p).lerp(RUN.p, run * (1 - a)); Qa.copy(AXE[0].q).slerp(RUN.q, run * (1 - a)); if (q >= 0) { Pa.lerp(AXE[1].p, a).lerp(AXE[2].p, b); Qa.slerp(AXE[1].q, a).slerp(AXE[2].q, b); Pa.y += Math.sin(b * Math.PI) * 0.05; if (c > 0) { Pa.lerp(AXE[0].p, c); Qa.slerp(AXE[0].q, c); } }
      R.position.set(Pa.x + bx, Pa.y + by, Pa.z + this.kick * 0.030); R.quaternion.copy(Qa); R.rotateX((this.k - 0.5) * 0.14 * b * (1 - c)); R.rotateZ(this.kick * 0.05 + this.down * 0.5 + g * 0.45);
    } else {
      this.draw += (draw - this.draw) * (1 - Math.exp(-dt * (draw > this.draw ? 7.5 : 26))); const d = this.draw, back = this.shot < 0.5 ? Math.exp(-this.shot * 9) : 0, k = 1 - ss(0, 1, d) * 0.7; this.mat.uniforms.uMove2.value.set(0, d, this.has, back * Math.sin(this.shot * 90) * 0.012); Pa.copy(BOW[0].p).lerp(BOW[2].p, run * (1 - d)).lerp(BOW[1].p, d); Qa.copy(BOW[0].q).slerp(BOW[2].q, run * (1 - d)).slerp(BOW[1].q, d);
      R.position.set(Pa.x + bx * k, Pa.y + by * k, Pa.z + back * 0.02); R.quaternion.copy(Qa); R.rotateZ(this.down * 0.5 + g * 0.3); this.br.position.set(-0.086 - d * 0.50, 0.066, 0.004); this.br.visible = d > 0.04 && d < 0.70;
    }
    this.A.visible = this.id === 'axe'; this.B.visible = this.id === 'bow'; R.visible = this.show && this.down < 1.9; const U = this.mat.uniforms; U.uToWorld.value.setFromMatrix4(this.E.cam.matrixWorld); U.uShade.value += ((sun ? 1 : 0.12) - U.uShade.value) * Math.min(1, dt * 4); U.uEye.value.set(0, 0, 0); R.updateMatrixWorld(true); U.uRoot.value.makeTranslation(100, 0, 0); return ev;
  }
  dispose() { this.E.view.remove(this.root); this.root.traverse((o) => o.geometry?.dispose()); this.mat.dispose(); }
}
