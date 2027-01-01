// Moves a four-legged body: gaits, looking, grazing, lying, falling. Everything is computed, nothing is recorded,
// so any speed, slope and body shape works. Model space: +z forward, +y up, +x left.
export const BONE = { SPINE: 0, PELVIS: 1, CHEST: 2, NECK1: 3, NECK2: 4, HEAD: 5, TAIL: 6, FL: 7, FR: 11, HL: 15, HR: 19 };
export const BONES = 23;

const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const LAID = [0.25, 0.1, -0.1, 0, 0.2, 0, 0.1, 0, 0]; // lying dead: pitch of neck, middle and head, then yaw and roll of each

// 3x3 rotation helpers, row major
const M = () => new Float64Array(9);
function eul(o, rx, ry, rz) { // Ry * Rx * Rz
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  o[0] = c * e + d * b * f; o[1] = -c * f + d * b * e; o[2] = d * a;
  o[3] = a * f; o[4] = a * e; o[5] = -b;
  o[6] = -d * e + c * b * f; o[7] = d * f + c * b * e; o[8] = c * a;
  return o;
}
function mul(o, A, B) {
  for (let r = 0; r < 3; r++) { const a = A[r * 3], b = A[r * 3 + 1], c = A[r * 3 + 2]; o[r * 3] = a * B[0] + b * B[3] + c * B[6]; o[r * 3 + 1] = a * B[1] + b * B[4] + c * B[7]; o[r * 3 + 2] = a * B[2] + b * B[5] + c * B[8]; }
  return o;
}
const app = (o, A, x, y, z) => { o[0] = A[0] * x + A[1] * y + A[2] * z; o[1] = A[3] * x + A[4] * y + A[5] * z; o[2] = A[6] * x + A[7] * y + A[8] * z; return o; };

// gait tables: touch-down moment of each foot [FL, FR, HL, HR], share of the cycle on the ground
const GAIT = {
  walk: { ph: [0.27, 0.77, 0.0, 0.5], duty: 0.62 },
  trot: { ph: [0.5, 0.0, 0.0, 0.5], duty: 0.42 },
  gallop: { ph: [0.48, 0.60, 0.0, 0.12], duty: 0.27 },
  bound: { ph: [0.42, 0.50, 0.0, 0.05], duty: 0.24 }
};

export class Rig {
  // def: joints (metres, adult size) and habits; see species.js
  constructor(def) {
    this.d = def; const J = def.j;
    const L = (n, side) => J[n][side > 0 ? 0 : 1];
    this.rest = []; // pivot of each bone
    const r = this.rest;
    r[0] = [0, J.loin[1], J.loin[2]]; r[1] = [0, J.loin[1], J.loin[2] - 0.001]; r[2] = [0, J.thor[1], J.thor[2]];
    r[3] = [0, J.neck[1], J.neck[2]]; r[4] = [0, J.neckm[1], J.neckm[2]]; r[5] = [0, J.poll[1], J.poll[2]]; r[6] = [0, J.tail[1], J.tail[2]];
    [[7, 1], [11, -1]].forEach(([b, s]) => { ['sh', 'el', 'ca', 'ff'].forEach((k, i) => { r[b + i] = L(k, s); }); });
    [[15, 1], [19, -1]].forEach(([b, s]) => { ['hp', 'st', 'ho', 'hf'].forEach((k, i) => { r[b + i] = L(k, s); }); });
    const fz = (r[10][2] + r[14][2]) / 2, hz = (r[18][2] + r[22][2]) / 2, fy = (r[10][1] + r[14][1]) / 2, hy = (r[18][1] + r[22][1]) / 2;
    this.legs = [7, 11, 15, 19].map((b, i) => {
      const v = (p, q) => [r[q][2] - r[p][2], r[q][1] - r[p][1]];
      return { b, front: i < 2, side: i % 2 ? -1 : 1, v1: v(b, b + 1), v2: v(b + 1, b + 2), v3: v(b + 2, b + 3), foot0: i < 2 ? [fz, fy] : [hz, hy], hip0: r[b] };
    });
    this.R = []; this.P = []; for (let i = 0; i < BONES; i++) { this.R.push(M()); this.P.push(new Float64Array(3)); }
    this.out = new Float32Array(BONES * 12);
    this.t1 = M(); this.t2 = M(); this.v = [0, 0, 0];
    this.phase = Math.random(); this.tt = Math.random() * 100;
    // smoothed state
    this.s = { speed: 0, walk: 1, trot: 0, gal: 0, graze: 0, alert: 0, lie: 0, dead: 0, yaw: 0, pitch: 0, bend: 0, limp: 0, hunch: 0, sit: 0, paw: 0, tail: 0, wag: 0, nk: 0, roar: 0, duel: 0, low: 0, rear: 0, weak: 0 }; this.nk = [0, 0, 0];
    this.legA = [0, 0, 0, 0].map(() => [0, 0, 0, 0]);
    this.reach = Math.hypot(J.muz[1] - J.poll[1], J.muz[2] - J.poll[2]);
    this.leg = (r[7][1] + r[15][1]) / 2;
    this.gz = [0, 0, 0, 0, 0]; this.solveGraze();
  }

  // Grazing: search the neck angles, a slight kneel and a slight stretch that bring the mouth to the grass
  // with the neck reaching forward and down, whatever the build of the animal.
  solveGraze() {
    const d = this.d; if (d.gz) { this.gz = d.gz; return; }
    const S = this.s, keep = { ...S }, m = d.j.muz, o = [0, 0, 0], ph = this.phase, tt = this.tt, goal = this.leg * 0.035, P = this.P, A = d.neck;
    const g = this.gz = [A[1][0], A[1][1], A[1][2], d.kneel || 0, 0], g0 = [...g], el = (a, c) => Math.atan2(c[1] - a[1], c[2] - a[2]), W = d.grazeAim || [-0.62, -0.88, -1.12];
    const cost = () => {
      Object.assign(S, keep, { graze: 1 }); this.phase = 0; this.tt = 0; this.update(0, { graze: 1, limp: -1 }); this.point(5, m[0], m[1], m[2], o);
      const e = (o[1] - goal) / this.leg; return e * e * 900 + (el(P[3], P[4]) - W[0]) ** 2 * 0.8 + (el(P[4], P[5]) - W[1]) ** 2 * 0.8 + (el(P[5], o) - W[2]) ** 2 * 1.2 + g[4] * g[4] * 14 + Math.max(0, g[3] - 0.5) ** 2 * 3;
    };
    const st = [0.3, 0.3, 0.3, 0.3, 0.1], lo = [-0.2, -0.4, -2.0, 0, 0], hi = [2.4, 1.6, 0.8, 1.6, 0.34]; let c = cost();
    for (let it = 0; it < 26; it++) for (let k = 0; k < 5; k++) { const v = g[k]; let hit = false; for (const s1 of [1, -1]) { g[k] = cl(v + st[k] * s1, lo[k], hi[k]); const q = cost(); if (q < c - 1e-9) { c = q; hit = true; break; } g[k] = v; } st[k] *= hit ? 1.25 : 0.55; }
    void g0; d.gz = g; Object.assign(S, keep); this.phase = ph; this.tt = tt;
  }

  // want: { speed, graze, alert, lie, dead(0..1 fall), roll(side), lookYaw, lookPitch, bend, limp(leg index or -1), slope }
  // and for a moment: shake 0..1, scratch and stamp -1..1 (which side), low (head down), rear (on its hind legs), weak (staggers), flinch (the leap of a hit), down (struggles while it lies), bout (how hard just now)
  update(dt, w) {
    const d = this.d, s = this.s, J = d.j, leg = this.leg;
    const k = (r) => 1 - Math.exp(-dt * r);
    s.speed += ((w.speed || 0) - s.speed) * k(6);
    s.graze += ((w.graze || 0) - s.graze) * k(w.graze > s.graze ? 2.6 : 5.5);
    s.alert += ((w.alert || 0) - s.alert) * k(6);
    s.lie += ((w.lie || 0) - s.lie) * k(1.7);
    s.yaw += ((w.lookYaw || 0) - s.yaw) * k(5); s.pitch += ((w.lookPitch || 0) - s.pitch) * k(5);
    s.bend += ((w.bend || 0) - s.bend) * k(4);
    s.hunch += ((w.hunch || 0) - s.hunch) * k(3); s.roar += ((w.roar || 0) - s.roar) * k(3.2); s.duel += ((w.duel || 0) - s.duel) * k(5); const D = w.dog; if (D) { s.sit += (D.sit - s.sit) * k(D.sit > s.sit ? 3 : 7); s.paw += (D.paw - s.paw) * k(D.paw > s.paw ? 4 : 9); s.tail += (D.tail - s.tail) * k(4); s.wag += (D.wag - s.wag) * k(5); s.nk += ((D.neck ? 1 : 0) - s.nk) * k(4); if (D.neck) this.nk = D.neck; }
    s.low += ((w.low || 0) - s.low) * k(3.6); s.rear += ((w.rear || 0) - s.rear) * k(w.rear > s.rear ? 6 : 8); s.weak += ((w.weak || 0) - s.weak) * k(2.2);
    const shk = w.shake || 0, scr = w.scratch || 0, stp = w.stamp || 0, jmp = w.flinch || 0, dn = w.down || 0, bt = dn * (w.bout ?? 0.6), rear = ss(0, 1, s.rear), sd = (w.seed || 0) * 9;
    this.tt += dt;
    const v = Math.abs(s.speed), T = this.tt; this.br = ((this.br || 0) + dt * (1.7 + v * 0.8 + dn * 7)) % TAU;
    const tw = ss(d.vWalk * 1.15, d.vWalk * 1.75, v), gw = ss(d.vTrot * 1.05, d.vTrot * 1.6, v);
    const wk = 1 - tw, tr = tw * (1 - gw), ga = gw, G = d.bound ? GAIT.bound : GAIT.gallop;
    const moving = ss(0.03, 0.3, v / Math.sqrt(leg));
    // stride length grows with speed, scaled by leg length
    const fr = v / Math.sqrt(9.81 * leg);
    const stride = leg * (d.bound ? mix(1.0, 3.6, ss(0, 3, fr)) : 1.15 + 1.55 * Math.pow(Math.max(fr, 0.02), 0.62)) * (d.stride || 1);
    this.phase = (this.phase + dt * s.speed / Math.max(stride, 0.05)) % 1; if (this.phase < 0) this.phase += 1;
    const duty = wk * GAIT.walk.duty + tr * GAIT.trot.duty + ga * G.duty;
    const ph = this.phase;
    const c1 = Math.cos(TAU * ph), s1 = Math.sin(TAU * ph), c2 = Math.cos(TAU * 2 * ph), s2 = Math.sin(TAU * 2 * ph);
    const dead = w.dead || 0, lie = s.lie, limp = w.limp >= 0 ? w.limp : -1;

    // body
    const amp = moving * leg;
    let bob = amp * (wk * 0.012 * c2 + tr * 0.030 * -c2 + ga * (d.bound ? 0.10 : 0.045) * Math.sin(TAU * (ph + 0.12)));
    let pitch = moving * ga * (d.bound ? 0.30 : 0.105) * Math.sin(TAU * (ph + 0.36)); // nose up when the hind feet land
    let roll = moving * (wk * 0.022 * s1 + tr * 0.012 * s1);
    const flex = moving * ga * (d.bound ? 0.62 : 0.20) * Math.cos(TAU * (ph - 0.03)) + dn * (0.10 + 0.14 * Math.sin(T * 2.7 + sd)) + bt * 0.20 * Math.sin(T * 4.3 + sd) - jmp * 0.22 - 0.95 * (w.hang || 0); // back curls and stretches
    const breath = Math.sin(this.br) * (0.004 + 0.012 * leg * dn);
    // grazing lowers the front if the neck is too short to reach the ground
    const gz = s.graze * (1 - ga) * (1 - lie);
    const need = this.gz[3];
    let drop = -leg * 0.03 * gz - leg * 0.05 * ga * moving - s.hunch * leg * 0.12;
    pitch -= -gz * need * 0.30 - 0.0; // positive rx tips the nose down
    // lying down: hind end or front first is not worth telling apart from a distance
    const lh = leg * (d.lieDrop || 0.72);
    drop -= lh * ss(0, 1, lie);
    // falling: legs give way, then the body rolls over
    const side = w.roll >= 0 ? 1 : -1;
    const f1 = ss(0, 0.45, dead), f2 = ss(0.18, 0.95, dead);
    const hipY = J.loin[1], rad = d.belly || J.loin[1] * 0.28;
    const settle = dead > 0.9 ? Math.exp(-(dead - 0.9) * 40) * 0 : 0;
    drop -= (hipY - rad * 1.0) * (0.55 * f1 + 0.45 * f2) + settle;
    roll += side * ((Math.PI / 2) * 0.97 * f2 * f2 + f2 * (dn * 0.05 * Math.sin(T * 3.7 + sd) + bt * (0.12 + 0.24 * Math.sin(T * 2.3 + sd * 1.3)))); // one that struggles rocks on its side and half over its back
    pitch += 0.20 * f1 * (1 - f2);
    bob *= 1 - f1; pitch *= 1; const sit = ss(0, 1, s.sit) * (1 - lie), sp = sit * (d.sitUp || 0.78); drop -= leg * (d.sitDrop || 0.44) * sit; pitch += sp;
    const up = 1 - f1; drop += leg * (0.17 * jmp - 0.05 * s.weak * up - 0.045 * Math.abs(scr) - 0.05 * rear); pitch += 0.92 * rear * (d.rearUp || 1) + 0.05 * Math.abs(scr) - 0.16 * jmp; roll += up * (s.weak * 0.06 * Math.sin(T * 2.3 + sd) + scr * 0.07) + shk * 0.035 * Math.sin(T * 38);
    if (limp >= 0 && !dead) { bob -= amp * 0.05 * Math.max(0, Math.sin(TAU * (ph + 0.2))); pitch += (limp < 2 ? 0.05 : -0.03) * moving; }

    const R = this.R, P = this.P, rs = this.rest;
    const yb = s.bend * 0.5;
    eul(R[0], -pitch * 1 + 0, 0, roll);
    P[0][0] = side * -0 + 0; P[0][1] = rs[0][1] + bob + drop + breath; P[0][2] = rs[0][2];
    eul(this.t1, flex * 0.75 + s.hunch * -0.12 - sit * 0.22, -yb * 0.6 + moving * wk * 0.05 * s1, 0); mul(R[1], R[0], this.t1);
    P[1][0] = P[0][0]; P[1][1] = P[0][1]; P[1][2] = P[0][2];
    eul(this.t1, -flex * 0.55 + s.hunch * 0.16 + gz * need * 0.22 + sit * 0.16, yb * 0.6 - moving * wk * 0.035 * s1, 0); mul(R[2], R[0], this.t1);
    this.at(2, 0);

    // neck and head
    const run = moving * ga, nod = moving * (wk * 0.055 * Math.sin(TAU * (2 * ph + 0.1)) + ga * 0.12 * Math.sin(TAU * (ph + 0.55)) + tr * 0.02 * c2);
    const A = d.neck; // angles: [rest, graze, alert, run] for neck base, middle and head; positive = down
    const calm = Math.max(0, 1 - gz - s.alert - run);
    const seven = (i) => { const n = Math.max(1e-6, calm + gz + s.alert * (1 - gz) + run); return (A[0][i] * calm + this.gz[i] * gz + A[2][i] * s.alert * (1 - gz) + A[3][i] * run) / n; };
    let n1 = seven(0), n2 = seven(1), hd = seven(2);
    const lz = 1 - f1; // looking about ends with life
    const ly = s.yaw * lz * (1 - gz * 0.8), lp = s.pitch * lz * (1 - gz);
    const chew = gz * Math.sin(T * 2.1) * 0.05 + gz * Math.sin(T * 0.53) * 0.04;
    n1 += nod + chew + lie * -0.05 + pitch * 0.6; n2 += nod * 0.4; hd += -nod * 0.7 - lp + chew * 0.7 - pitch * 0.4;
    if (s.roar > 0.01) { const q = d.roar || [0.06, -0.10, -0.62], z = s.roar * (1 - f1), t = Math.sin(T * 9) * 0.02 + Math.sin(T * 1.7) * 0.05; n1 += (q[0] + t) * z; n2 += q[1] * z; hd += (q[2] - t) * z; } if (s.duel > 0.01) { const q = d.duel || [0.80, 0.25, 0.30], z = s.duel * (1 - f1), t = Math.sin(T * 5.3) * 0.05; n1 += (q[0] + t) * z; n2 += q[1] * z; hd += (q[2] - t) * z; }
    if (D) { const q = this.nk, z = s.nk; n1 += q[0] * z - 0.45 * sp; n2 += q[1] * z + 0.05 * sp; hd += q[2] * z + 0.92 * sp; }
    if (s.low > 0.005 || shk) { const q = s.low * (1 - 0.8 * gz); n1 += 0.55 * q + 0.12 * shk; n2 += 0.22 * q; hd -= 0.30 * q; } if (rear > 0.01) { n1 -= 0.22 * rear; hd += 0.30 * rear; }
    const L = d.laid || LAID; n1 = mix(n1, L[0], f1); n2 = mix(n2, L[1], f1); hd = mix(hd, L[2], f1);
    const hg = w.hang || 0; if (hg) { n1 = mix(n1, 0.75, hg); n2 = mix(n2, 0.55, hg); hd = mix(hd, 0.35, hg); }
    const lift = dn * ss(0.45, 0.95, 0.5 + 0.5 * Math.sin(T * 2.4 + sd * 1.7)); n1 -= 0.44 * lift - bt * 0.10 * Math.sin(T * 5.1 + sd); hd += 0.34 * lift + bt * 0.16 * Math.sin(T * 7.3 + sd); // one that lies wounded throws up its head again and again
    const sk = shk * Math.sin(T * 38), sl = shk * Math.sin(T * 38 - 1.1), fs = side * f2, up3 = d.neckUp ?? 0.7, ly3 = side * lift * 0.58 * (1 - up3), lz3 = side * lift * -0.84 * up3; // neck and head sink to the ground beside the body
    eul(this.t1, n1, yb * 0.5 + ly * 0.40 + gz * Math.sin(T * 0.37) * 0.25 + fs * L[3] + ly3, fs * L[4] + lz3 + sk * 0.10); mul(R[3], R[2], this.t1); this.at(3, 2);
    eul(this.t1, n2, yb * 0.3 + ly * 0.35 + fs * L[5] + ly3 * 0.8, fs * L[6] + lz3 * 0.6 + sk * 0.15); mul(R[4], R[3], this.t1); this.at(4, 3, 1 + this.gz[4] * gz);
    eul(this.t1, hd, ly * 0.30 + fs * L[7] + ly3 * 0.6, fs * L[8] + lz3 * 0.3 + s.alert * 0.05 * Math.sin(T * 0.7) + sl * 0.42); mul(R[5], R[4], this.t1); this.at(5, 4, 1 + this.gz[4] * gz);
    // tail
    const flick = Math.min(1, Math.max(0, Math.sin(T * 0.9 + Math.sin(T * 0.31) * 3) - 0.62) * 4);
    eul(this.t1, (d.tailUp || 0) * Math.max(run, s.alert * 0.4) + run * (d.tailRun || 0) + moving * tr * (d.tailTrot || 0) + 0.15 * f1 - s.tail + sp * 0.25, Math.sin(T * 9) * 0.35 * flick * (1 - f1) * (D ? 0 : 1) + moving * s1 * 0.12 + Math.sin(T * 14) * 0.55 * s.wag, 0); mul(R[6], R[1], this.t1); this.at(6, 1);

    // legs
    for (let i = 0; i < 4; i++) {
      const g = this.legs[i], par = g.front ? 2 : 1, RB = R[par];
      const off = wk * GAIT.walk.ph[i] + tr * GAIT.trot.ph[i] + ga * G.ph[i];
      const p = ((ph - off) % 1 + 1) % 1;
      const st = stride * duty;
      let z, y = 0, lift = 0, fold = 0, toe = 0;
      const hop = leg * (wk * 0.10 + tr * 0.20 + ga * 0.26) * (d.step || 1);
      if (p < duty) { const q = p / duty; z = st * (0.5 - q); toe = ss(0.72, 1, q) * 0.55; y = toe * 0.05 * leg; }
      else { const q = (p - duty) / (1 - duty), e = q - Math.sin(TAU * q) / TAU * 0.85; z = st * (e - 0.5); lift = Math.sin(Math.PI * Math.pow(q, 0.82)); y = hop * lift; fold = Math.sin(Math.PI * Math.pow(q, 0.72)); toe = (1 - ss(0.0, 0.85, q)) * 0.9 + 0.15 * lift; }
      if (D && !i && s.paw > 0.01) { y += leg * 0.30 * s.paw; fold += 1.0 * s.paw; z += leg * 0.16 * s.paw; toe += 0.7 * s.paw; } // a pointing dog holds up one paw
      if (limp === i) { y = Math.max(y, hop * 0.9 * moving + leg * 0.10); fold = Math.max(fold, 0.5); z *= 0.35; }
      const mv = D && !i ? Math.max(moving, s.paw) : moving; z *= mv; y *= mv; fold *= mv; toe *= mv;
      if (stp && i === (stp > 0 ? 0 : 1)) { const e = Math.abs(stp); y += leg * 0.20 * e; fold += 0.95 * e; z += leg * 0.04 * e; toe += 0.5 * e; } // stamps a fore foot
      if (jmp) { y += leg * (g.front ? 0.13 : 0.34) * jmp; z -= leg * (g.front ? 0.05 : 0.30) * jmp; fold += (g.front ? 0.6 : 0.2) * jmp; toe += 0.4 * jmp; }
      const stance = g.foot0[0] + (g.front ? d.frontZ || 0 : d.hindZ || 0) + z + gz * (g.front ? (i ? 0.10 : -0.06) * leg : 0);
      let tz = stance, ty = g.foot0[1] + y;
      // slope under the feet
      ty += (w.slope || 0) * (tz) * 0;
      if (w.foot) ty += w.foot[i];
      // folded under the body when lying
      if (lie > 0.01) { const l = ss(0, 1, lie), sx = d.sphinx && g.front, fz = g.front ? rs[g.b][2] + leg * (sx ? 0.70 : 0.20) : rs[g.b][2] + leg * 0.18; tz = mix(tz, fz, l); ty = mix(ty, g.foot0[1] + leg * 0.02, l); fold = mix(fold, g.front ? (sx ? 0 : 1.15) : 0.5, l); toe = mix(toe, g.front ? (sx ? 0 : 1.3) : 0.4, l); }
      // joint position and target in the body frame
      this.off(g.b, par, g);
      const H = P[g.b]; if (g.front) { H[1] += 0; const sw = moving * (z / leg) * 0.16; H[2] += sw * leg * 0.45; }
      if (sit > 0.01) tz = mix(tz, H[2] + leg * (g.front ? 0.04 : 0.46), sit);
      const sc = scr && i === (scr > 0 ? 2 : 3) ? Math.abs(scr) : 0; if (sc) { tz = mix(tz, H[2] + leg * 0.60, sc); ty = mix(ty, H[1] - leg * (0.34 + 0.06 * Math.sin(T * 31)), sc); }
      if (rear > 0.01 && g.front) { const u = T * (d.box || 10) + i * 2.6; tz = mix(tz, H[2] + leg * (0.36 + 0.17 * Math.sin(u)), rear); ty = mix(ty, H[1] - leg * (0.36 + 0.20 * Math.cos(u)), rear); } // boxes with its fore feet
      const X = g.hip0[0] - H[0], Y = ty - H[1], Z = tz - H[2];
      const bz = RB[2] * X + RB[5] * Y + RB[8] * Z, by = RB[1] * X + RB[4] * Y + RB[7] * Z;
      let a1, a2, a3, a4;
      const phi = (g.front ? -1 : 1) * fold * (g.front ? 1.25 + 0.35 * ga : 0.35);
      if (g.front) { const w3 = rot(g.v3, phi), u = [g.v2[0] + w3[0], g.v2[1] + w3[1]]; [a1, a2] = ik(g.v1, u, bz, by); a3 = a2 + phi; }
      else { const q3 = phi * 0.4 + sit * 0.42, w3 = rot(g.v3, q3), u = [g.v1[0] + w3[0], g.v1[1] + w3[1]]; [a1, a2] = ik(u, g.v2, bz, by); a3 = a1 + q3; }
      a4 = -toe * (g.front ? 1.0 : 0.8) + Math.atan2(RB[5], RB[8]);
      if (f1 > 0) { // limp in death: legs lie stretched, each a little differently
        const j = Math.sin(i * 5.1 + (w.seed || 0) * 9) * 0.22, q = f2 * f2 * (3 - 2 * f2), m = Math.max(f1 * 0.4, q);
        const D = g.front ? [0.18 + j, -0.12 + j * 0.8, -0.35 + j, -0.7] : [-0.28 + j, 0.05 + j * 0.6, -0.20 + j, -0.6];
        a1 = mix(a1, D[0], m); a2 = mix(a2, D[1], m); a3 = mix(a3, D[2], m); a4 = mix(a4, D[3], m);
        if (dn > 0) { const u = T * 9.5 + i * 1.9 + (g.front ? 0 : 0.8), q = m * (dn * 0.25 + bt * 0.85); a1 += q * (0.10 + 0.56 * Math.sin(u)); a2 += q * (g.front ? 0.62 : -0.62) * Math.sin(u + 1); a3 += q * 0.5 * Math.sin(u + 1.9); a4 += q * 0.4 * Math.sin(u + 2.4); } // kicks as if it still ran
      }
      if (hg) { const s = Math.sin(T * 6 + i * 1.7) * 0.08; a1 = mix(a1, (g.front ? 0.42 : -0.30) + s, hg); a2 = mix(a2, (g.front ? 0.20 : -0.10) + s, hg); a3 = mix(a3, (g.front ? 0.05 : -0.45) + s, hg); a4 = mix(a4, -0.9, hg); }
      const spread = side * f2 * (g.side * side > 0 ? 0.10 + dn * 0.08 + bt * (0.30 + 0.24 * Math.sin(T * 4.7 + i * 1.3)) : -0.16 + bt * (0.10 + 0.10 * Math.sin(T * 5.9 + i))) + g.side * 0.20 * sc; // the upper legs beat in the air
      this.seg(g.b, par, a1, spread, true); this.seg(g.b + 1, g.b, a2, spread, false, par); this.seg(g.b + 2, g.b + 1, a3, spread, false, par); this.seg(g.b + 3, g.b + 2, a4, spread, false, par);
    }

    // skin matrices: x' = R (x - rest) + P
    const o = this.out;
    for (let b = 0; b < BONES; b++) {
      const m = R[b], p = P[b], q = rs[b], k0 = b * 12;
      for (let r = 0; r < 3; r++) { o[k0 + r * 4] = m[r * 3]; o[k0 + r * 4 + 1] = m[r * 3 + 1]; o[k0 + r * 4 + 2] = m[r * 3 + 2]; o[k0 + r * 4 + 3] = p[r] - (m[r * 3] * q[0] + m[r * 3 + 1] * q[1] + m[r * 3 + 2] * q[2]); }
    }
    return o;
  }

  // place a bone's pivot where its parent carries it
  at(b, par, f = 1) { const q = this.rest[b], p = this.rest[par], v = app(this.v, this.R[par], (q[0] - p[0]) * f, (q[1] - p[1]) * f, (q[2] - p[2]) * f), P = this.P[b], O = this.P[par]; P[0] = O[0] + v[0]; P[1] = O[1] + v[1]; P[2] = O[2] + v[2]; }
  off(b, par) { this.at(b, par); }
  seg(b, par, a, spread, first, body = par) {
    if (!first) this.at(b, par);
    eul(this.t1, -a, 0, spread); mul(this.R[b], this.R[body], this.t1);
  }

  // a point of the resting body, moved with a bone
  point(b, x, y, z, out) { const o = this.out, k = b * 12; out[0] = o[k] * x + o[k + 1] * y + o[k + 2] * z + o[k + 3]; out[1] = o[k + 4] * x + o[k + 5] * y + o[k + 6] * z + o[k + 7]; out[2] = o[k + 8] * x + o[k + 9] * y + o[k + 10] * z + o[k + 11]; return out; }
  // the way back: from the moved body to the resting one
  unpoint(b, x, y, z, out, dir) { const o = this.out, k = b * 12; if (!dir) { x -= o[k + 3]; y -= o[k + 7]; z -= o[k + 11]; } out[0] = o[k] * x + o[k + 4] * y + o[k + 8] * z; out[1] = o[k + 1] * x + o[k + 5] * y + o[k + 9] * z; out[2] = o[k + 2] * x + o[k + 6] * y + o[k + 10] * z; return out; }
}

const rot = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };
// two linked parts u then v must end at (z, y): returns how far each turns from rest; the joint keeps its natural side
function ik(u, v, z, y) {
  const A = Math.hypot(u[0], u[1]), B = Math.hypot(v[0], v[1]);
  let D = Math.hypot(z, y); const lo = Math.abs(A - B) * 1.02 + 1e-4, hi = (A + B) * 0.9985;
  const an = Math.atan2(y, z); D = cl(D, lo, hi);
  const sg = u[0] * v[1] - u[1] * v[0] >= 0 ? 1 : -1;
  const al = Math.acos(cl((A * A + D * D - B * B) / (2 * A * D), -1, 1));
  const ta = an - sg * al, a1 = ta - Math.atan2(u[1], u[0]);
  const ez = D * Math.cos(an) - A * Math.cos(ta), ey = D * Math.sin(an) - A * Math.sin(ta);
  return [wrap(a1), wrap(Math.atan2(ey, ez) - Math.atan2(v[1], v[0]))];
}
const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
