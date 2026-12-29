// The shape of the endless land: height, forest cover and wetness at any point.
// Pure functions of (x, z) and the seed, so page and workers always agree.
import { Noise, hash2 } from './noise.js';

const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

export const TREE_LINE = 400;

export class Land {
  constructor(seed = 7) {
    this.seed = seed;
    this.A = new Noise(seed);
    this.B = new Noise(seed * 31 + 5);
    this.C = new Noise(seed * 101 + 77);
  }

  height(x, z) {
    const A = this.A, B = this.B, C = this.C;
    // bend everything a little so nothing looks grid made
    const qx = x + 420 * A.n2(x / 2300, z / 2300 + 3.1) + 60 * B.n2(x / 410, z / 410);
    const qz = z + 420 * A.n2(x / 2300 + 7.7, z / 2300) + 60 * B.n2(x / 410 + 4.2, z / 410);

    const cont = C.n2(qx / 8200, qz / 8200) * 0.8 + C.n2(qx / 3900 + 9, qz / 3900) * 0.4;
    const mtn = sstep(-0.02, 0.62, cont);

    // rolling low country, with flat meadows between the hills
    const calm = sstep(-0.25, 0.45, B.n2(qx / 1500 + 21, qz / 1500));
    const roll = A.eroded(qx / 760, qz / 760, 6, 0.9) + 0.34;
    let h = 9 + roll * mix(17, 74, calm) + 9 * B.n2(qx / 240, qz / 240) * calm;

    // mountains
    if (mtn > 0.001) {
      const e = A.eroded(qx / 2500 + 40, qz / 2500, 9, 1.5) + 0.42;
      const r = C.ridged(qx / 3100, qz / 3100, 5);
      const m = Math.max(0, e) * 0.75 + r * 0.55;
      h += mtn * (40 + 760 * Math.pow(m, 1.55));
    }

    // valleys with rivers follow the zero line of a slow noise
    const rv = Math.abs(B.n2(qx / 3600 + 11, qz / 3600) + 0.16 * B.n2(qx / 1050, qz / 1050 + 5));
    const vw = mix(0.12, 0.34, mtn);
    const valley = sstep(0.0, vw, rv);
    h = 2.4 + (h - 2.4) * Math.pow(valley, 1.25);

    // lakes
    const lk = C.n2(qx / 1900 + 60, qz / 1900 + 13) + 0.18 * A.n2(qx / 420, qz / 420);
    const lake = sstep(0.40, 0.62, lk);
    if (lake > 0) h = mix(h, -9, lake * lake * (3 - 2 * lake));

    // river bed
    const bed = 1 - sstep(0.004, 0.017, rv);
    h -= bed * (4.2 + Math.min(h, 3) * 0.9);

    // small lumps
    h += 0.55 * A.n2(x / 31, z / 31) + 0.16 * B.n2(x / 9, z / 9);
    // keep the waterline readable: gentle beach around zero
    if (h > -1.2 && h < 1.6) h = h * 0.72 + (h > 0 ? 0.12 : -0.12);
    return h;
  }

  slope(x, z, e = 2) {
    const dx = this.height(x + e, z) - this.height(x - e, z);
    const dz = this.height(x, z + e) - this.height(x, z - e);
    return Math.hypot(dx, dz) / (2 * e);
  }

  // 0 open country .. 1 dense forest
  forest(x, z, h, slope) {
    const B = this.B, C = this.C;
    const big = C.n2(x / 1250 + 3, z / 1250) * 0.62 + B.n2(x / 420, z / 420 + 8) * 0.42 + B.n2(x / 120 + 2, z / 120) * 0.2;
    let f = sstep(-0.13, 0.22, big);
    f *= sstep(0.9, 4.5, h);
    f *= 1 - sstep(TREE_LINE - 90, TREE_LINE + 40, h + 45 * B.n2(x / 90, z / 90));
    f *= 1 - sstep(0.75, 1.05, slope);
    return f;
  }

  // 0 conifer .. 1 broadleaf
  leafy(x, z, h) {
    return Math.min(1, Math.max(0, 0.5 + 0.9 * this.A.n2(x / 640 + 5, z / 640 + 2) - sstep(90, 260, h) * 0.9));
  }

  wet(x, z) {
    return 0.5 + 0.5 * this.B.n2(x / 170 + 90, z / 170 + 31);
  }
}

export { sstep, mix, hash2 };
