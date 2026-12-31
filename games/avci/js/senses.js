// How an animal notices the hunter: eyes, ears and nose. Plain functions, so they can be tested on their own.
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
export const LEVELS = { easy: { name: 'Kolay', k: 0.55, rate: 0.7, pay: 0.8 }, normal: { name: 'Normal', k: 0.8, rate: 0.85, pay: 0.9 }, hard: { name: 'Zorlu', k: 1.0, rate: 1.0, pay: 1.0 }, expert: { name: 'Uzman', k: 1.35, rate: 1.3, pay: 1.3 } };

// share of light that gets through the wood between two points (1 open, 0 hidden)
export function clear(land, ax, ay, az, bx, by, bz, heightAt) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.min(26, 5 + Math.floor(d / 24)); let thick = 0;
  // a rise right in front of the animal or of the hunter hides just as well: look closely at both ends
  for (const m of [1.5, 3.5, 6.5, 10]) if (m < d * 0.45) for (const t of [m / d, 1 - m / d]) if (heightAt(ax + (bx - ax) * t, az + (bz - az) * t) > ay + (by - ay) * t + 0.05) return 0;
  for (let k = 1; k < n; k++) {
    const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t, h = heightAt(x, z);
    if (h > y + 0.05) return 0; // a hill stands between
    const over = y - h; if (over < 14) { const f = land.forest(x, z, h, 0.2); if (f > 0.18) thick += (d / n) * (f - 0.1) * (over < 3 ? 1 : 0.6); }
    if (over < 0.55) thick += (d / n) * 0.55; // grass and herbs hide what is low
  }
  return Math.exp(-thick * 0.021);
}

// h: hunter { x, y, z, stance 0 up 1 crouched 2 prone, speed, noise, camo, scent, still (s without moving) }
// a: animal { x, y, z, yaw, headDown }; s: species; env: { wx, wz, wind, light 0..1, haze metres of sight, rain }
export function sense(h, a, s, env, k, through) {
  const dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 0.01, out = { d, eye: 0, ear: 0, nose: 0 };
  // eyes
  const face = (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / d; // 1 ahead, -1 behind
  const cone = face > -0.25 ? 1 : face > -0.8 ? 0.6 : 0.14;
  const move = h.speed < 0.08 ? (h.still > 2 ? 0.30 : 0.42) : h.speed < 1.0 ? 0.68 : h.speed < 3 ? 1 : 1.75;
  const pose = h.stance === 2 ? 0.30 : h.stance === 1 ? 0.60 : 1;
  const nightEyes = s.active === 'night' ? 0.72 : s.active === 'dusk' ? 0.5 : 0.28, light = nightEyes + (1 - nightEyes) * env.light;
  let range = s.eye * k * move * pose * light * (h.camo || 1) * (a.headDown ? 0.55 : 1) * cone; range = Math.min(range, env.haze * 0.55);
  if (d < range * 1.02 && through > 0.04) out.eye = cl((1.15 - d / range) * 1.35 * Math.min(1, through * 1.7), 0, 1.6);
  // ears: noise is the distance at which a keen ear hears it on a calm day
  const heard = h.noise * s.ear * k * (1 - 0.45 * env.rain) * (1 - 0.35 * cl(env.wind / 9, 0, 1));
  if (d < heard) out.ear = cl((1.1 - d / heard) * 1.1, 0, 1.2);
  // nose: scent drifts with the wind and widens
  if (s.nose > 0 && env.wind > 0.25) { const c = (-dx * env.wx - dz * env.wz) / d, reach = s.nose * k * (h.scent ?? 1) * (0.55 + 0.45 * cl(env.wind / 4, 0, 1)) * (1 - 0.4 * env.rain); if (c > 0.80 && d < reach) out.nose = cl((1.1 - d / reach) * (c - 0.76) * 5.2, 0, 1.2); }
  else if (s.nose > 0 && d < s.nose * 0.12 * k) out.nose = 0.5;
  return out;
}

// how far a step can be heard (metres)
export function stepNoise(speed, stance, env) { if (speed < 0.08) return 1.5; const b = stance === 2 ? 6 : stance === 1 ? (speed > 1.7 ? 34 : 15) : speed < 1.3 ? 26 : speed < 3 ? 46 : 120; return b * (env.crunch || 1) * (env.boots ? 0.6 : 1); }
