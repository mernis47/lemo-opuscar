// The hunter's own arms while swimming: the rifle hangs on the back, two gloved hands part the water in slow, even strokes.
import * as THREE from '../lib/three.module.js';
import { gunMaterial, Kit, MAT } from './gunmodel.js';
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const crease = (k, w) => (t, a) => w * (Math.sin(t * k + 1.9 * Math.sin(a + 0.6) + 0.8 * Math.sin(2 * a - 1)) * (0.55 + 0.45 * Math.sin(a * 2 + 2.1 + t * 5)) + 0.5 * Math.sin(t * k * 1.9 - 2.4 * Math.sin(a - 1.1)));

// an open hand, palm down, fingers close together, with the forearm behind it. x forward, y up, z to the right; s: 1 the right one, -1 the left one
function arm(s) {
  const K = new Kit(), G = MAT.GLOVE, C = MAT.CLOTH;
  K.loft([[-0.060, 0.016, -0.017, 0.027, 2.3], [-0.034, 0.019, -0.019, 0.036, 2.4], [0.000, 0.0185, -0.0185, 0.0425, 2.5], [0.030, 0.0145, -0.0165, 0.0430, 2.5], [0.050, 0.0100, -0.0140, 0.0375, 2.4]], G, { sub: 5, s: 24, z: 0 });
  for (let k = 0; k < 4; k++) { const z = (-0.0305 + k * 0.0203) * s, l = [0.92, 1, 0.96, 0.80][k], q = z * 1.10; K.limb([[0.036, -0.002, z], [0.062, 0.001, z * 1.04], [0.062 + 0.034 * l, -0.004, q], [0.062 + 0.066 * l, -0.014, q * 1.01]], [0.0120, 0.0116, 0.0104, 0.0086], G, { s: 14, seg: 16 }); }
  K.limb([[-0.040, -0.004, -0.022 * s], [-0.014, -0.010, -0.043 * s], [0.012, -0.013, -0.0555 * s], [0.036, -0.014, -0.0590 * s]], [0.0190, 0.0158, 0.0128, 0.0100], G, { s: 16, seg: 18 });
  K.limb([[-0.046, 0.000, 0], [-0.092, 0.001, 0.004 * s], [-0.150, 0.002, 0.012 * s]], [0.0275, 0.0300, 0.0340], G, { s: 18, seg: 10, fold: crease(24, 0.018) }); K.limb([[-0.108, 0.001, 0.006 * s], [-0.117, 0.001, 0.007 * s], [-0.127, 0.001, 0.008 * s]], [0.0385, 0.0405, 0.0405], G, { s: 24, seg: 5 });
  K.limb([[-0.120, 0.001, 0.007 * s], [-0.180, -0.002, 0.020 * s], [-0.300, -0.020, 0.060 * s], [-0.420, -0.055, 0.110 * s], [-0.560, -0.110, 0.180 * s]], [0.0405, 0.0465, 0.0530, 0.0590, 0.0640], C, { s: 28, seg: 46, fold: crease(38, 0.055) });
  return K.geometry();
}

// one stroke, ten moments: where the wrist is (side, height, forward), how far the hand turns outward, how far it is raised, how it rolls
const WAY = [
  [0.085, -0.212, -0.75, 0.02, 0.00, 0.00], [0.135, -0.220, -0.74, 0.20, 0.00, 0.18], [0.260, -0.236, -0.69, 0.46, 0.00, 0.36], [0.385, -0.258, -0.60, 0.52, 0.00, 0.32], [0.370, -0.320, -0.47, 0.16, -0.06, 0.12],
  [0.215, -0.390, -0.38, -0.32, 0.04, 0.00], [0.095, -0.320, -0.43, -0.32, 0.22, -0.08], [0.068, -0.222, -0.57, -0.08, 0.16, 0.00], [0.075, -0.186, -0.700, 0.00, 0.05, 0.00], [0.082, -0.198, -0.755, 0.01, 0.00, 0.00]];
export const stroke = (u, k) => { const x = ((u % 1) + 1) % 1 * 10, i = x | 0, f = x - i, g = (n) => WAY[(n + 10) % 10][k], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); };

export class Arms {
  constructor(engine, wood, camo) {
    this.E = engine; this.mat = gunMaterial(engine, wood, true); if (camo) this.mat.uniforms.uCamo = camo; this.mat.uniforms.uRoot.value.makeTranslation(100, 0, 0); this.k = 0; this.t = 0; this.go = 0;
    this.arm = [-1, 1].map((s) => { const m = new THREE.Mesh(arm(s), this.mat); m.frustumCulled = false; m.visible = false; m.rotation.order = 'YXZ'; engine.view.add(m); return m; });
  }
  get on() { return this.arm[0].visible; }
  // p: the hunter, up: how high the eyes are above the water
  update(dt, p, up, sun, lag, show) {
    this.k += ((p.swim ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 5)); const on = show && this.k > 0.02; for (const m of this.arm) m.visible = on; if (!on) return; this.t += dt; this.go += (cl(p.speed / 1.4, 0, 1) - this.go) * Math.min(1, dt * 4);
    const g = this.go, u = p.walkT / (Math.PI * 2), t = this.t, low = (1 - this.k) * 0.42;
    this.arm.forEach((m, i) => { // resting they only stir the water, one a little after the other
      const s = i ? 1 : -1, w = t * 1.7 + i * 0.5, r = [0.250 + Math.sin(w) * 0.055, -0.222 + Math.sin(w * 2) * 0.010, -0.650 + Math.cos(w) * 0.020, 0.16 + Math.cos(w) * 0.20, 0.02, 0.10 + Math.cos(w) * 0.25], q = (k) => r[k] + (stroke(u + i * 0.012, k) - r[k]) * g;
      m.position.set(s * q(0) + lag[0] * 0.7, q(1) - low + lag[1] * 0.7, q(2)); m.rotation.set(0, Math.PI / 2 - s * q(3), q(4)); m.rotateX(s * q(5));
    });
    const U = this.mat.uniforms, M = this.E.cam.matrixWorld, e = M.elements; U.uToWorld.value.setFromMatrix4(M); U.uShade.value += ((sun ? 1 : 0.12) - U.uShade.value) * Math.min(1, dt * 4); U.uDip.value.set(e[1], e[5], e[9], cl(up, 0.2, 0.6) * 0.70 + Math.sin(t * 2.1) * 0.006);
  }
}
