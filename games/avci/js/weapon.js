// The rifle in the hunter's hands: ammunition, bolt, reloading, and how it is held on screen.
import * as THREE from '../lib/three.module.js';
import { buildGun, gunMaterial, gunSet, CAMO, Kit, MAT } from './gunmodel.js';
import { table, air } from './ballistics.js';
import { Arms } from './arms.js';
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// one gloved hand with a sleeve; side 1 = right hand on the grip, -1 = left hand under the fore-end
const crease = (k, w) => (t, a) => w * (Math.sin(t * k + 1.9 * Math.sin(a + 0.6) + 0.8 * Math.sin(2 * a - 1)) * (0.55 + 0.45 * Math.sin(a * 2 + 2.1 + t * 5)) + 0.5 * Math.sin(t * k * 1.9 - 2.4 * Math.sin(a - 1.1)));
function hand(side) {
  const K = new Kit(), G = MAT.GLOVE, C = MAT.CLOTH;
  if (side < 0) { // open palm carrying the fore-end, fingers up on the far side, the thumb along the near one
    K.loft([[-0.060, -0.008, -0.038, 0.022, 2.3], [-0.040, -0.002, -0.041, 0.032, 2.4], [-0.005, 0.002, -0.038, 0.040, 2.5], [0.028, 0.002, -0.033, 0.041, 2.5], [0.050, -0.003, -0.026, 0.034, 2.4]], G, { sub: 5, s: 22, z: 0.003 });
    for (let k = 0; k < 4; k++) { const x = -0.024 + k * 0.0222, e = k === 3 ? 0.88 : k === 0 ? 0.95 : 1; K.limb([[x - 0.002, -0.022, 0.029], [x + 0.001, -0.006, 0.0445], [x + 0.004, 0.013, 0.0465], [x + 0.005, 0.029, 0.0405], [x + 0.004, 0.039, 0.0315]], [0.0112, 0.0114, 0.0101, 0.0098, 0.0082].map((r) => r * e), G, { s: 14, seg: 16 }); }
    K.limb([[-0.060, -0.030, -0.010], [-0.038, -0.019, -0.031], [-0.012, -0.003, -0.0405], [0.013, 0.0085, -0.0395], [0.034, 0.0150, -0.0355]], [0.0195, 0.0180, 0.0138, 0.0130, 0.0102], G, { s: 16, seg: 20 });
    K.limb([[-0.046, -0.024, 0.003], [-0.090, -0.055, 0.004], [-0.150, -0.103, 0.000]], [0.0290, 0.0305, 0.0340], G, { s: 18, seg: 10, fold: crease(24, 0.018) }); K.limb([[-0.092, -0.0560, 0.004], [-0.100, -0.0620, 0.004], [-0.109, -0.0690, 0.004]], [0.0385, 0.0405, 0.0405], G, { s: 24, seg: 5 });
    K.limb([[-0.104, -0.0650, 0.004], [-0.140, -0.0930, 0.002], [-0.200, -0.142, -0.004], [-0.300, -0.226, -0.016], [-0.430, -0.338, -0.032]], [0.0400, 0.0455, 0.0500, 0.0550, 0.0600], C, { s: 28, seg: 46, fold: crease(34, 0.040) });
  } else { // wrapped around the grip, finger on the trigger
    K.loft([[-0.062, -0.028, -0.090, 0.034, 2.4], [-0.040, -0.018, -0.108, 0.040, 2.5], [-0.012, -0.022, -0.106, 0.039, 2.5], [0.010, -0.034, -0.094, 0.032, 2.4]], G, { sub: 5, s: 20, z: 0.002 });
    for (let k = 0; k < 3; k++) { const y = -0.052 - k * 0.0215; K.limb([[-0.010, y, 0.034], [0.012, y - 0.001, 0.0335], [0.026, y - 0.002, 0.016], [0.025, y - 0.002, -0.004], [0.017, y - 0.002, -0.018]], [0.0108, 0.0110, 0.0104, 0.0098, 0.0082], G, { s: 14, seg: 14 }); }
    K.limb([[-0.012, -0.034, 0.030], [0.016, -0.032, 0.027], [0.034, -0.032, 0.012], [0.030, -0.033, 0.0]], [0.0104, 0.0098, 0.0092, 0.0080], G, { s: 14, seg: 14 }); K.limb([[-0.052, -0.034, 0.024], [-0.042, -0.010, 0.012], [-0.028, -0.004, -0.014], [-0.010, -0.014, -0.027]], [0.0150, 0.0126, 0.0116, 0.0096], G, { s: 14, seg: 14 });
    K.limb([[-0.052, -0.066, 0.006], [-0.11, -0.115, 0.020], [-0.20, -0.200, 0.050]], [0.0320, 0.0330, 0.0360], G, { s: 18, seg: 10, fold: crease(24, 0.018) }); K.limb([[-0.110, -0.117, 0.021], [-0.160, -0.165, 0.036], [-0.250, -0.262, 0.066], [-0.400, -0.440, 0.130]], [0.0410, 0.0480, 0.0530, 0.0590], C, { s: 26, seg: 40, fold: crease(34, 0.040) });
  }
  return K.geometry();
}

export const grip = () => hand(1), palm = () => hand(-1);

export class Weapon {
  constructor(engine, wood) { this.E = engine; this.mat = gunMaterial(engine, wood); this.root = new THREE.Group(); engine.view.add(this.root); this.gunM = null; this.hands = [hand(-1), hand(1)].map((g) => { const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; this.root.add(m); return m; }); this.ads = 0; this.t = 0; this.cyc = -1; this.rel = -1; this.shotT = 9; this.zero = 100; this.show = true; this.lag = [0, 0]; this.tv = [0, 0]; this.down = 0; this.arms = new Arms(engine, wood, this.mat.uniforms.uCamo); }
  // gun: entry of guns.js; kit: { scope, supp, bipod }
  equip(gun, kit, ammo) {
    this.gun = gun; this.kit = kit; const { geo, info } = buildGun(gun, { scope: kit.scope?.id, supp: kit.supp, bipod: kit.bipod }); if (this.gunM) { this.root.remove(this.gunM); this.gunM.geometry.dispose(); }
    this.gunM = new THREE.Mesh(geo, this.mat); this.gunM.frustumCulled = false; this.root.add(this.gunM); this.info = info; gunSet(this.mat, info); const long = gun.shape.startsWith('bullpup'), big = gun.shape.startsWith('amr');
    this.hands[0].position.set(info.c + Math.min(gun.brl / 1000 * 0.26, 0.17) - (long ? 0.02 : 0), big ? -0.058 : -0.046, 0); this.hands[1].position.set(0, big ? -0.018 : 0, 0); this.mag = ammo ?? gun.mag; this.cyc = -1; this.rel = -1; this.tableT = null; this.down = 1;
  }
  dress(id) { CAMO[id || 'none'].forEach((c, k) => this.mat.uniforms.uCamo.value[k].set(...c)); }
  solve(zero, tempC, alt) { this.zero = zero; this.A = air(tempC, alt); this.tab = table(this.gun, zero, this.A, Math.min(3200, Math.max(1200, this.gun.range * 1.4)), 25, Math.max(0.035, this.info.eye)); return this.tab; }
  get ready() { return this.cyc < 0 && this.rel < 0 && this.down < 0.4 && this.mag > 0; }
  get busy() { return this.cyc >= 0 || this.rel >= 0; }
  fire() { this.mag--; this.shotT = 0; this.cycLen = this.gun.act === 'S' ? 0.24 : this.gun.d > 12 ? 1.55 : this.gun.id === 'lee' ? 0.85 : 1.15; if (this.mag > 0 || this.gun.act === 'S') this.cyc = 0; else this.cyc = 0; }
  reload() { if (this.rel >= 0 || this.mag >= this.gun.mag) return false; this.rel = 0; this.relLen = (this.gun.d > 12 ? 3.4 : this.gun.act === 'S' ? 2.2 : 2.6) * (this.quick || 1); return true; }
  // look: turning speed for the lag of the muzzle; returns events
  update(dt, p, aim, look, sun) {
    const ev = []; this.t += dt; this.shotT += dt; this.down = p.swim ? Math.min(2.6, this.down + dt * 4.5) : Math.max(0, Math.min(1.2, this.down) - dt * 2.6); this.ads += ((aim ? 1 : 0) - this.ads) * (1 - Math.exp(-dt * 15)); if (aim && this.ads > 0.985) this.ads = 1; if (!aim && this.ads < 0.01) this.ads = 0;
    const U = this.mat.uniforms, mv = U.uMove.value; let bx = 0, br = 0, my = 0, tilt = 0;
    if (this.cyc >= 0) { const q = this.cyc / this.cycLen; this.cyc += dt; const L = this.gun.d > 12 ? 0.13 : 0.075; if (this.gun.act === 'S') bx = L * Math.sin(Math.PI * cl(q * 1.4, 0, 1)); else { br = -1.05 * (ss(0.26, 0.38, q) - ss(0.80, 0.92, q)); bx = L * (ss(0.38, 0.54, q) - ss(0.62, 0.80, q)); tilt = ss(0.2, 0.36, q) - ss(0.84, 1.0, q); if (q >= 0.27 && !this.c1) { this.c1 = 1; ev.push('bolt1'); } if (q >= 0.64 && !this.c2) { this.c2 = 1; ev.push('bolt2'); } } if (this.cyc >= this.cycLen) { this.cyc = -1; this.c1 = this.c2 = 0; if (this.mag <= 0) ev.push('empty'); } }
    if (this.rel >= 0) { const q = this.rel / this.relLen; this.rel += dt; my = 0.30 * (ss(0.12, 0.34, q) - ss(0.44, 0.66, q)); tilt = 0.9 * (ss(0, 0.14, q) - ss(0.86, 1, q)); if (q > 0.14 && !this.r1) { this.r1 = 1; ev.push('magout'); } if (q > 0.62 && !this.r2) { this.r2 = 1; ev.push('magin'); } if (q > 0.72) { br = -1.05 * (ss(0.72, 0.76, q) - ss(0.90, 0.94, q)); bx = 0.07 * (ss(0.76, 0.82, q) - ss(0.84, 0.90, q)); if (!this.r3) { this.r3 = 1; ev.push('bolt2'); } } if (this.rel >= this.relLen) { this.rel = -1; this.r1 = this.r2 = this.r3 = 0; this.mag = this.gun.mag; ev.push('loaded'); } }
    mv.set(bx, br, this.shotT < 0.12 ? 0.004 : 0, my); U.uMove2.value.x = 0; const tk = Math.min(1, dt * 12), lk = Math.min(1, dt * 8); this.tv[0] += (look[0] / dt - this.tv[0]) * tk; this.tv[1] += (look[1] / dt - this.tv[1]) * tk; this.lag[0] += (cl(this.tv[0] * 0.0002, -0.05, 0.05) - this.lag[0]) * lk; this.lag[1] += (cl(this.tv[1] * 0.0002, -0.04, 0.04) - this.lag[1]) * lk; // from the speed of the turn, not from single touches
    // place: x right, y up, z toward the viewer in camera space. The model points along +x, so turn it to -z
    const a = this.ads, run = (this.runK = (this.runK || 0) + ((p.running ? 1 : 0) - (this.runK || 0)) * Math.min(1, dt * 7)), back = this.shotT < 0.6 ? Math.exp(-this.shotT * 11) * Math.min(1, this.shotT * 60) : 0, big = this.gun.d > 12 ? 1.5 : 1, low = 0.02 * Math.min(1, p.speed / 2.5), wt = p.walkT;
    const [hx, hy, hz] = this.pose || (this.portrait ? [0.090, -0.170, -0.36] : [0.185, -0.185, -0.50]); const x = hx * (1 - a) + Math.sin(wt) * low * 0.45 * (1 - a) + this.lag[0], y = hy * (1 - a) - this.info.eye * a - Math.cos(wt) ** 2 * low * 0.45 - run * 0.055 - this.down * 0.30 - (p.stance === 2 ? 0.012 : 0) + this.lag[1] + Math.sin(this.t * 1.5) * 0.0016, z = hz * (1 - a) + (this.info.scopeX * 1 - 0.075) * a + back * 0.055 * big;
    this.root.position.set(x, y, z); this.root.rotation.set(0.02 * (1 - a) + back * 0.11 * big - run * 0.30 - this.down * 0.5 + tilt * 0.10, Math.PI / 2 + 0.05 * (1 - a) + run * 0.62, -tilt * 0.26 * (1 - a * 0.5), 'YXZ'); this.root.visible = this.show && a < 0.93 && this.down < 2; this.hands[0].visible = true; this.arms.update(dt, p, this.E.cam.position.y, sun, this.lag, this.show);
    // light: the shader needs directions in the world
    const cam = this.E.cam; U.uToWorld.value.setFromMatrix4(cam.matrixWorld); U.uShade.value += ((sun ? 1 : 0.12) - U.uShade.value) * Math.min(1, dt * 4); U.uEye.value.set(0, 0, 0); this.root.updateMatrixWorld(true); U.uRoot.value.copy(this.root.matrixWorld).invert(); return ev;
  }
  muzzle(o = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return o.set(this.info.muzzle + 0.03, 0, 0).applyMatrix4(this.root.matrixWorld); }
}
