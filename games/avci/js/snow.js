// Where snow lies on the mountains outside winter: the same sum the ground is painted with (terrain.js), so grass, steps and prints agree with the picture.
import { noiseAt } from './assets.js';
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// x z height, slope of the ground (-dh/dx, -dh/dz) -> 0 bare .. 1 covered
export function snowAt(S, x, z, h, nx, nz) {
  if (S.snow) return 1; if (h < S.snowLine - 235) return 0;
  const n0r = noiseAt(x * 0.0021, z * 0.0021, 0), n1r = noiseAt(x * 0.0137 + 0.31, z * 0.0137 + 0.31, 0), n1b = noiseAt(x * 0.0137 + 0.31, z * 0.0137 + 0.31, 2), n2r = noiseAt(x * 0.093 + 0.7, z * 0.093 + 0.7, 0), n2g = noiseAt(x * 0.093 + 0.7, z * 0.093 + 0.7, 1);
  const tf = noiseAt(x * 0.41, z * 0.41, 1) * 0.42 + noiseAt(x * 0.17 + 0.2, z * 0.15 + 0.2, 2) * 0.34 + n2r * 0.24, slope = 1 - 1 / Math.hypot(1, nx, nz);
  const line = S.snowLine + (n1r - 0.5) * 130 + (n0r - 0.5) * 160 + slope * 190, melt = cl(0.5 + (n2g * 0.42 + tf * 0.4 + n1b * 0.18 - 0.5) * 2.3);
  const k = cl(((h - line) / 90 + 0.45 - melt + 0.05) / 0.1), jit = (n1r - 0.5) * 0.5 + (n2g - 0.5) * 0.35, steep = cl((0.62 - slope - jit * 0.2) / 0.17); return k * k * (3 - 2 * k) * steep;
}
