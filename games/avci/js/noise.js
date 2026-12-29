// Deterministic gradient noise, shared by the page and its workers.
export class Noise {
  constructor(seed) {
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    let s = (seed >>> 0) || 1;
    const rnd = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 255; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    this.P = new Uint8Array(514);
    for (let i = 0; i < 514; i++) this.P[i] = p[i & 255];
    this.GX = new Float32Array(256);
    this.GZ = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      this.GX[i] = Math.cos(a);
      this.GZ[i] = Math.sin(a);
    }
    this.dx = 0;
    this.dz = 0;
  }

  // Perlin noise, about -1..1
  n2(x, z) {
    const P = this.P, GX = this.GX, GZ = this.GZ;
    let xi = Math.floor(x), zi = Math.floor(z);
    const xf = x - xi, zf = z - zi;
    xi &= 255; zi &= 255;
    const a = P[xi] + zi, b = P[xi + 1] + zi;
    const h00 = P[a & 511], h01 = P[(a + 1) & 511], h10 = P[b & 511], h11 = P[(b + 1) & 511];
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
    const n00 = GX[h00] * xf + GZ[h00] * zf;
    const n10 = GX[h10] * (xf - 1) + GZ[h10] * zf;
    const n01 = GX[h01] * xf + GZ[h01] * (zf - 1);
    const n11 = GX[h11] * (xf - 1) + GZ[h11] * (zf - 1);
    const nx0 = n00 + u * (n10 - n00), nx1 = n01 + u * (n11 - n01);
    return (nx0 + v * (nx1 - nx0)) * 1.5;
  }

  // Same noise, also leaves its slope in this.dx / this.dz
  n2d(x, z) {
    const P = this.P, GX = this.GX, GZ = this.GZ;
    let xi = Math.floor(x), zi = Math.floor(z);
    const xf = x - xi, zf = z - zi;
    xi &= 255; zi &= 255;
    const a = P[xi] + zi, b = P[xi + 1] + zi;
    const h00 = P[a & 511], h01 = P[(a + 1) & 511], h10 = P[b & 511], h11 = P[(b + 1) & 511];
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
    const du = 30 * xf * xf * (xf * (xf - 2) + 1);
    const dv = 30 * zf * zf * (zf * (zf - 2) + 1);
    const ax = GX[h00], az = GZ[h00], bx = GX[h10], bz = GZ[h10];
    const cx = GX[h01], cz = GZ[h01], ex = GX[h11], ez = GZ[h11];
    const n00 = ax * xf + az * zf;
    const n10 = bx * (xf - 1) + bz * zf;
    const n01 = cx * xf + cz * (zf - 1);
    const n11 = ex * (xf - 1) + ez * (zf - 1);
    const k = n00 - n10 - n01 + n11;
    this.dx = 1.5 * (ax + u * (bx - ax) + v * (cx - ax) + u * v * (ax - bx - cx + ex) + du * (n10 - n00 + v * k));
    this.dz = 1.5 * (az + u * (bz - az) + v * (cz - az) + u * v * (az - bz - cz + ez) + dv * (n01 - n00 + u * k));
    return 1.5 * (n00 + u * (n10 - n00) + v * (n01 - n00) + u * v * k);
  }

  fbm(x, z, oct) {
    let a = 0.5, s = 0;
    for (let i = 0; i < oct; i++) {
      s += a * this.n2(x, z);
      const nx = 1.6 * x + 1.2 * z + 17.3;
      z = -1.2 * x + 1.6 * z - 9.1;
      x = nx;
      a *= 0.5;
    }
    return s;
  }

  // fbm whose detail fades on steep ground: reads as eroded rock and valleys
  eroded(x, z, oct, damp) {
    let a = 0.5, s = 0, dx = 0, dz = 0;
    for (let i = 0; i < oct; i++) {
      const n = this.n2d(x, z);
      dx += this.dx * a * 1.4;
      dz += this.dz * a * 1.4;
      s += (a * n) / (1 + damp * (dx * dx + dz * dz));
      const nx = 1.6 * x + 1.2 * z + 31.7;
      z = -1.2 * x + 1.6 * z + 11.9;
      x = nx;
      a *= 0.5;
    }
    return s;
  }

  ridged(x, z, oct) {
    let a = 0.5, s = 0, w = 1;
    for (let i = 0; i < oct; i++) {
      let n = 1 - Math.abs(this.n2(x, z));
      n *= n;
      s += a * n * w;
      w = n > 1 ? 1 : n;
      const nx = 1.6 * x + 1.2 * z + 5.3;
      z = -1.2 * x + 1.6 * z + 23.1;
      x = nx;
      a *= 0.5;
    }
    return s;
  }
}

export function hash2(x, z, k = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(k | 0, 2147483647 - 1640531527);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
