// Flight of a bullet: G7 drag, gravity, wind and air density, stepped every few milliseconds.
const G7 = [0, .1198, .5, .1194, .6, .1194, .7, .1202, .75, .1215, .8, .1242, .85, .1306, .9, .1464, .925, .166, .95, .2054, .975, .2993, 1, .3803, 1.025, .4015, 1.05, .4043, 1.1, .4014, 1.15, .3955, 1.2, .3884, 1.3, .3732, 1.4, .358, 1.5, .344, 1.6, .3315, 1.7, .3209, 1.8, .3117, 1.9, .3042, 2, .298, 2.2, .2864, 2.4, .2752, 2.6, .2643, 2.8, .2533, 3, .2424, 3.2, .2313, 3.5, .2154, 4, .1935];
const TAB = new Float32Array(401); // drag every 0.01 Mach
for (let k = 0, i = 0; k <= 400; k++) { const m = k / 100; while (i < G7.length - 4 && G7[i + 2] < m) i += 2; const t = Math.min(1, Math.max(0, (m - G7[i]) / (G7[i + 2] - G7[i]))); TAB[k] = G7[i + 1] + (G7[i + 3] - G7[i + 1]) * t; }
const GRAV = 9.81;

// air: { rho: kg/m3, c: speed of sound }
export function air(tempC = 15, alt = 0) { const T = 273.15 + tempC; return { rho: 1.225 * (288.15 / T) * Math.exp(-alt / 8400), c: 331.3 * Math.sqrt(T / 273.15) }; }

export class Bullet {
  // p, v: metres and m/s; gun: { bc, g, d }; wind: [x, z] m/s
  constructor(p, v, gun, wind, A) { this.p = [...p]; this.v = [...v]; this.q = [...p]; this.k = (Math.PI / 8) * A.rho / (gun.bc * 703.07); this.c = A.c; this.w = wind; this.gun = gun; this.t = 0; this.dist = 0; this.live = true; }
  speed() { return Math.hypot(this.v[0], this.v[1], this.v[2]); }
  energy() { const s = this.speed(); return 0.0005 * this.gun.g * s * s; }
  // one short step; the old place stays in q
  step(h) {
    const v = this.v, p = this.p, w = this.w, q = this.q; q[0] = p[0]; q[1] = p[1]; q[2] = p[2];
    const acc = (vx, vy, vz) => { const x = vx - w[0], z = vz - w[1], s = Math.hypot(x, vy, z), m = Math.min(400, (s / this.c) * 100), i = m | 0, cd = TAB[i] + ((TAB[i + 1] ?? TAB[i]) - TAB[i]) * (m - i), a = -this.k * cd * s; return [a * x, a * vy - GRAV, a * z]; };
    const a = acc(v[0], v[1], v[2]), b = acc(v[0] + a[0] * h * 0.5, v[1] + a[1] * h * 0.5, v[2] + a[2] * h * 0.5);
    for (let i = 0; i < 3; i++) { p[i] += (v[i] + b[i] * h * 0.5) * h; v[i] += b[i] * h; }
    this.t += h; this.dist += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  }
}

// Launch angle that puts the bullet on the line of sight at the zero distance. sight: height of the scope over the bore
export function zeroAngle(gun, zero, A, sight = 0.05) {
  let a = 0; for (let n = 0; n < 7; n++) { const y = dropAt(gun, zero, a, A, sight); a -= y / zero; } return a;
}
function dropAt(gun, dist, ang, A, sight) { const b = new Bullet([0, -sight, 0], [0, Math.sin(ang) * gun.v0, Math.cos(ang) * gun.v0], gun, [0, 0], A); while (b.p[2] < dist && b.t < 6) b.step(0.003); const f = (dist - b.q[2]) / Math.max(1e-6, b.p[2] - b.q[2]); return b.q[1] + (b.p[1] - b.q[1]) * f; }

// Table for a zeroed rifle: for each distance the drop (m) under the line of sight, sideways push per m/s of cross wind, time, energy
export function table(gun, zero, A, far = 2500, every = 25, sight = 0.05) {
  const a = zeroAngle(gun, zero, A, sight), out = [], b = new Bullet([0, -sight, 0], [0, Math.sin(a) * gun.v0, Math.cos(a) * gun.v0], gun, [1, 0], A); let next = every;
  while (next <= far && b.t < 9) { b.step(0.003); while (b.p[2] >= next && next <= far) { const f = (next - b.q[2]) / (b.p[2] - b.q[2]); out.push({ d: next, y: b.q[1] + (b.p[1] - b.q[1]) * f, w: b.q[0] + (b.p[0] - b.q[0]) * f, t: b.t, v: b.speed(), e: b.energy() }); next += every; } }
  return { angle: a, rows: out, every, at(d) { const k = Math.max(0, Math.min(out.length - 1.001, d / every - 1)), i = k | 0, f = k - i, p = out[i], q = out[i + 1] || p; if (!p) return { y: 0, w: 0, t: 0, v: gun.v0, e: 0 }; const m = (n) => p[n] + (q[n] - p[n]) * f; return { d, y: m('y'), w: m('w'), t: m('t'), v: m('v'), e: m('e') }; } };
}
