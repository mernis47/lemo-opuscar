// The hunter: walking, crouching, lying, breathing, aiming. Pure state; input comes in as numbers.
import { stepNoise } from './senses.js';
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t;
export const STANCE = [{ name: 'Ayakta', eye: 1.68, v: 2.5, sway: 1 }, { name: 'Çömelik', eye: 1.05, v: 1.5, sway: 0.52 }, { name: 'Yüzüstü', eye: 0.36, v: 0.55, sway: 0.17 }];

export const FLOAT = 1.38; // how deep the feet of a swimming hunter hang: the eyes stay just above the water

export class Player {
  constructor(world) { this.W = world; this.x = 0; this.z = 0; this.y = 0; this.yaw = 0; this.pitch = 0; this.stance = 0; this.eye = 1.68; this.vx = 0; this.vz = 0; this.speed = 0; this.hp = 100; this.stamina = 1; this.lungs = 1; this.pulse = 0.2; this.still = 0; this.noise = 1.5; this.walkT = 0; this.kick = [0, 0]; this.kickV = [0, 0]; this.sx = 0; this.sy = 0; this.t = Math.random() * 100; this.holding = false; this.boots = false; this.camo = 1; this.scent = 1; this.alive = true; this.steady = 1; this.sneak = 1; this.air = 1; this.onStep = null; this.bob = 0; this.tall = 1.68; this.hurtT = 0; this.br = 0; this.runK = 0; this.amp = 0; this.mag = 1; this.swing = 1; this.brisk = 1; this.swim = false; }
  place(x, z, yaw) { this.x = x; this.z = z; const h = this.W.heightAt(x, z); this.y = Math.max(h, -FLOAT); this.swim = h < -1.28; if (yaw !== undefined) this.yaw = yaw; this.vx = this.vz = 0; }
  setStance(s) { this.stance = cl(s, 0, 2); }

  // m: { x, y (-1..1), run }; aim: looking through the scope
  update(dt, m, aim, gun, env) {
    // deep water lifts the hunter off the ground: nobody lies or crouches in it
    this.t += dt; const W = this.W, h = W.heightAt(this.x, this.z), depth = -h; this.swim = depth > (this.swim ? 1.12 : 1.28); if (depth > 0.75) this.stance = 0; else if (depth > 0.28 && this.stance === 2) this.stance = 1;
    const S = STANCE[this.stance], len = Math.min(1, Math.hypot(m.x, m.y)); let v = S.v * len * this.brisk; const run = m.run && m.y > 0.55 && this.stance === 0 && !aim && this.stamina > 0.04 && !this.winded;
    if (run) { v = 6.6; this.stamina = Math.max(0, this.stamina - dt * (this.swim ? 0.030 : 0.055) / this.air); if (this.stamina <= 0.04) this.winded = true; } else { this.stamina = Math.min(1, this.stamina + dt * (len > 0.1 ? 0.035 : 0.085)); if (this.stamina > 0.35) this.winded = false; }
    this.running = run && !this.swim; if (aim) v *= 0.45; if (this.swim) v = (run ? 4.3 : 2.9 * len) * Math.min(1.2, this.brisk); else if (depth > 0.25) v *= cl(1 - (depth - 0.25) * 0.5, 0.5, 1); v *= gun ? cl(1.08 - gun.kg * 0.008, 0.8, 1) : 1;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), a = Math.atan2(m.x, m.y); // forward (sin, cos), right is (-cos, sin)
    let dx = len > 0.02 ? Math.sin(this.yaw - a) : 0, dz = len > 0.02 ? Math.cos(this.yaw - a) : 0; void fx; void fz;
    if (v > 0.02 && !this.swim) { const g = (W.heightAt(this.x + dx * 0.8, this.z + dz * 0.8) - h) / 0.8; if (g > 0) v *= 1 / (1 + g * 1.1); if (g > 1.25 && h > 0) v = 0; }
    const k = 1 - Math.exp(-dt * (this.swim ? 2.6 : this.stance === 2 ? 6 : 9)); this.vx += (dx * v - this.vx) * k; this.vz += (dz * v - this.vz) * k; let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
    // trunks and rocks are solid
    W.plants.near(nx, nz, 2.2, (T, i, tx, tz) => { if (T[i + 5] === 7) return; const r = 0.34 + T[i + 3] * 0.16, d = Math.hypot(tx, tz); if (d < r) { const q = (r - d) / Math.max(d, 1e-3); nx -= tx * q; nz -= tz * q; } });
    if (this.wall) [nx, nz] = this.wall(nx, nz);
    this.x = nx; this.z = nz; this.speed = Math.hypot(this.vx, this.vz); this.still = this.speed < 0.08 ? this.still + dt : 0;
    this.eye += (S.eye - this.eye) * (1 - Math.exp(-dt * 6.5)); this.tall = this.eye; const ground = Math.max(W.heightAt(this.x, this.z), -FLOAT); this.y += (ground - this.y) * (1 - Math.exp(-dt * 10));
    const st = this.speed * dt; this.walkT += st * (this.swim ? 1.55 : this.stance === 2 ? 2.2 : run ? 1.25 : 1.9); const step = Math.floor(this.walkT / (this.swim ? Math.PI * 2 : Math.PI)); if (step !== this.lastStep && this.speed > 0.2) { this.lastStep = step; if (this.onStep) this.onStep(run ? 1 : this.stance === 0 ? 0.6 : this.stance === 1 ? 0.32 : 0.2, depth > 0.1, this.swim); }
    this.runK += ((this.running ? 1 : 0) - this.runK) * (1 - Math.exp(-dt * 6)); this.bob = (0.5 - 0.5 * Math.cos(this.walkT * 2)) * Math.min(1, this.speed / 2.5) * (0.014 + 0.008 * this.runK) * (this.stance === 2 ? 0.3 : 1); this.wave = (this.wave || 0) + ((this.swim ? 1 : 0) - (this.wave || 0)) * Math.min(1, dt * 3); if (this.wave > 0.01) this.bob = this.bob * (1 - this.wave) + this.wave * ((0.5 - 0.5 * Math.cos(this.walkT)) * 0.055 * Math.min(1, this.speed / 2) + Math.sin(this.t * 1.6) * 0.014); // a soft rise and fall: a jolt at every step shakes the whole picture on a phone
    this.noise = this.swim ? (this.speed < 0.3 ? 6 : run ? 44 : 22) * this.sneak : stepNoise(this.speed / this.brisk, this.stance, { crunch: env.crunch, boots: this.boots }) * this.sneak;
    // heart and breath
    const work = run ? 1 : this.speed > 1.6 ? 0.38 : 0.12; this.pulse += (Math.max(work, this.hurtT > 0 ? 0.8 : 0) - this.pulse) * dt * (work > this.pulse ? 0.35 : this.speed < 0.3 ? 0.30 : 0.17); this.hurtT = Math.max(0, this.hurtT - dt);
    const hold = this.holding && this.lungs > 0 && !this.spent; if (hold) { this.lungs = Math.max(0, this.lungs - dt / (6.5 * this.air) * (1 + this.pulse * 0.7)); if (this.lungs <= 0) this.spent = true; } else { this.lungs = Math.min(1, this.lungs + dt * 0.24); if (this.lungs > 0.45) this.spent = false; }
    this.isHolding = hold;
    // sway of the sight, radians. The breath keeps its own clock: its rate changes with the pulse, and a changing rate times the hours played would throw the sight about, wilder the longer the hunt lasts
    this.br = (this.br + dt * (1.35 + this.pulse * 1.7)) % 6.2831853; const go = aim ? Math.min(this.speed, 1.4) : 0, far = Math.sqrt(3.5 / Math.max(3.5, this.mag)); // a strong glass enlarges the sway as well: on a phone a part of that is plenty
    const lean = this.bipod && this.stance > 0 && this.speed < 0.1 ? (this.stance === 2 ? 0.35 : 0.6) : 1, heavy = gun ? cl(0.85 + gun.kg * 0.028, 0.95, this.stance === 0 ? 1.7 : 1.15) : 1; const amp = 0.0036 * S.sway * lean * heavy * (1 + go * 0.7) * (0.62 + this.pulse * 0.55) * this.steady * this.swing * far * (hold ? 0.10 : this.spent ? 1.25 : 1), T = this.t; this.amp += (amp - this.amp) * Math.min(1, dt * (hold ? 7 : 3));
    this.sx = this.amp * (Math.sin(T * 0.83) * 0.62 + Math.sin(T * 1.93 + 1) * 0.28 + Math.sin(T * 5.1) * 0.03); this.sy = this.amp * (Math.sin(this.br) * 0.72 + Math.sin(T * 0.61 + 2) * 0.38 + Math.sin(T * 4.3) * 0.03);
    // recoil spring
    for (let i = 0; i < 2; i++) { this.kickV[i] += (-this.kick[i] * 46 - this.kickV[i] * 9.5) * dt; this.kick[i] += this.kickV[i] * dt; }
    if (this.alive && this.hp < 100 && this.hurtT <= 0) this.hp = Math.min(100, this.hp + dt * 0.55 * (this.heal ?? 1));
  }
  recoil(gun, supp) { const lie = this.stance === 2 ? 0.55 : this.stance === 1 ? 0.8 : 1, q = gun.kick * (5.4 / Math.max(3.8, gun.kg)) ** 0.45 * lie * (supp ? 0.72 : 1) * (this.bipod && this.stance > 0 ? 0.75 : 1); this.kickV[0] += (Math.random() - 0.45) * q * 0.55; this.kickV[1] += q * 1.35; }
  look(dx, dy) { this.yaw -= dx; this.pitch = cl(this.pitch - dy, -1.35, 1.35); }
  hurt(d) { this.hp = Math.max(0, this.hp - d); this.hurtT = 9; this.pulse = Math.min(1, this.pulse + 0.4); if (this.hp <= 0) this.alive = false; }
  eyePos(o = []) { o[0] = this.x; o[1] = this.y + this.eye + this.bob; o[2] = this.z; return o; }
}
void mix;
