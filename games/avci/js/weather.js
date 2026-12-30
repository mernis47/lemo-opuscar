// Weather: what the sky does, how the wind blows, and what falls from above.
import * as THREE from '../lib/three.module.js';
import { COMMON } from './glsl.js';
import { LAYER } from './engine.js';

// cover, thickness, high clouds, fog share, brightness, haze (1e-5/m), valley mist (1e-3), wind m/s, rain, snow
export const WEATHER = {
  acik:    { name: 'Açık', cover: 0.10, thick: 0.6, high: 0.45, fog: 0.04, dim: 1.0, haze: 8.5, mist: 0, wind: 2.2, rain: 0, snow: 0 },
  parcali: { name: 'Parçalı bulutlu', cover: 0.38, thick: 0.8, high: 0.5, fog: 0.08, dim: 1.0, haze: 11, mist: 0, wind: 3.6, rain: 0, snow: 0 },
  kapali:  { name: 'Kapalı', cover: 0.80, thick: 0.95, high: 0.3, fog: 0.25, dim: 0.95, haze: 18, mist: 0.1, wind: 4.4, rain: 0, snow: 0 },
  sis:     { name: 'Sisli', cover: 0.55, thick: 0.7, high: 0.3, fog: 0.55, dim: 0.98, haze: 45, mist: 4.6, wind: 0.8, rain: 0, snow: 0 },
  yagmur:  { name: 'Yağmurlu', cover: 0.92, thick: 1.0, high: 0.2, fog: 0.4, dim: 0.8, haze: 42, mist: 0.5, wind: 5.5, rain: 0.75, snow: 0 },
  kar:     { name: 'Kar yağışlı', cover: 0.93, thick: 0.95, high: 0.2, fog: 0.4, dim: 0.95, haze: 65, mist: 0.2, wind: 3.4, rain: 0, snow: 0.8 },
  tipi:    { name: 'Tipi', cover: 0.96, thick: 1.0, high: 0.1, fog: 0.6, dim: 0.85, haze: 170, mist: 0.3, wind: 9.5, rain: 0, snow: 1.0 },
  firtina: { name: 'Fırtına', cover: 0.97, thick: 1.0, high: 0.1, fog: 0.45, dim: 0.62, haze: 60, mist: 0.5, wind: 9.0, rain: 1.0, snow: 0 }
};
const ODDS = {
  spring: { acik: 4, parcali: 4, kapali: 1.6, sis: 1.3, yagmur: 1.6, firtina: 0.3 },
  summer: { acik: 6, parcali: 4, kapali: 0.8, sis: 0.5, yagmur: 0.7, firtina: 0.5 },
  autumn: { acik: 3, parcali: 4, kapali: 2.2, sis: 2.2, yagmur: 1.6, firtina: 0.3 },
  winter: { acik: 4, parcali: 3.4, kapali: 1.8, sis: 1.0, kar: 2.2, tipi: 0.4 }
};
const KEYS = ['cover', 'thick', 'high', 'fog', 'dim', 'haze', 'mist', 'wind', 'rain', 'snow'];

export class Weather {
  constructor(season, rnd = Math.random) {
    this.season = season; this.rnd = rnd;
    this.now = { ...WEATHER.parcali }; this.id = 'parcali';
    this.dir = rnd() * 6.283; this.gust = 0; this.t = rnd() * 100;
    this.left = 0;
  }
  roll(hour, force) {
    const o = { ...ODDS[this.season] };
    if (hour > 4 && hour < 8) o.sis = (o.sis || 0) * 2.2; else if (hour > 10 && hour < 17) o.sis = (o.sis || 0) * 0.15;
    if (this.id) o[this.id] = (o[this.id] || 0) * 0.5;
    let s = 0; for (const k in o) s += o[k];
    let r = this.rnd() * s, id = 'acik';
    for (const k in o) { r -= o[k]; if (r <= 0) { id = k; break; } }
    this.set(force || id);
  }
  set(id, now) {
    this.id = WEATHER[id] ? id : 'acik'; this.goal = WEATHER[this.id];
    this.left = 100 + this.rnd() * 170; // real seconds until the next change
    if (now) for (const k of KEYS) this.now[k] = this.goal[k];
  }
  // turn the wind: the way it blows, as an angle
  blow(dir) { this.dir = dir; this.wx = Math.cos(dir); this.wz = Math.sin(dir); }
  update(dt, hour) {
    if (!this.goal) this.roll(hour);
    this.left -= dt; if (this.left <= 0) this.roll(hour);
    const k = 1 - Math.exp(-dt / 14);
    for (const q of KEYS) this.now[q] += (this.goal[q] - this.now[q]) * k;
    this.t += dt;
    this.dir += (Math.sin(this.t * 0.021) * 0.5 + Math.sin(this.t * 0.0077 + 2) * 0.7) * dt * 0.012;
    this.gust = 0.5 + 0.5 * Math.sin(this.t * 0.31) * Math.sin(this.t * 0.127 + 1.3);
    this.speed = this.now.wind * (0.62 + 0.62 * this.gust); // m/s
    this.wx = Math.cos(this.dir); this.wz = Math.sin(this.dir); // blowing toward
  }
}

// Rain, snow and drifting leaves: a box of points that wraps around the eye
const VERT = /* glsl */ `
in vec4 iS; // random home, and its place in the order
${COMMON}
uniform vec4 uFall;  // kind (0 rain, 1 snow, 2 leaves), amount, box size, zoom
uniform vec3 uVel; uniform vec3 uGone; uniform vec2 uCamW; uniform float uPx; // speed now, and the way fallen so far
out vec2 vQ; out float vA; out float vR;
void main(){
  float B = uFall.z, k = 0.75 + 0.125 * floor(fract(iS.w * 577.7) * 4.99); vec3 vel = uVel * k; // eighths, so that the way fallen can wrap without a jump
  vec3 h = iS.xyz * B + uGone * k; h.xz -= uCamW;
  if (uFall.x > 0.5) h.xz += vec2(sin(uTime * 1.3 + iS.x * 40.0), cos(uTime * 1.1 + iS.z * 40.0)) * (uFall.x > 1.5 ? 0.7 : 0.22);
  h.y -= uCam.y;
  vec3 p = mod(h, B) - B * 0.5;
  float d = length(p); vA = smoothstep(B * 0.5, B * 0.40, d) * smoothstep(uFall.x < 0.5 ? 0.8 : 0.35, uFall.x < 0.5 ? 3.4 : 1.1, d); // no long sticks right before the eye
  vec3 c = uCam + p, r = vec3(1.0, 0.0, 0.0), u = vec3(0.0, 1.0, 0.0);
  vec3 v = normalize(-p);
  if (uFall.x < 0.5) { u = normalize(vel); r = normalize(cross(u, v)); c += u * position.y * (0.080 + 0.075 * iS.y) + r * position.x * max(0.0010 * max(1.5, d), 1.5 * uPx * d * max(1.0, uFall.w) / projectionMatrix[1][1]); } // never thinner than the screen can show
  else { r = normalize(cross(vec3(0.0, 1.0, 0.0), v)); u = cross(v, r); float s = uFall.x > 1.5 ? 0.034 : 0.0105 * (0.6 + 0.9 * iS.y) * max(1.0, d * 0.20);
    if (uFall.x > 1.5) { float a = uTime * (1.0 + iS.y * 2.0) + iS.x * 6.28; r = r * cos(a) + u * sin(a); u = mix(u, v, 0.5 + 0.5 * sin(a * 1.7)); }
    c += (r * position.x + u * position.y) * s; }
  vQ = position.xy; vR = iS.y;
  vA *= uFall.w > 1.2 ? 0.6 : 1.0;
  vec4 q = viewMatrix * vec4(c, 1.0); q.xy /= max(1.0, uFall.w); // in a scope the drops keep their size on screen
  gl_Position = vA <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * q;
}`;
const FRAG = /* glsl */ `
precision highp float; in vec2 vQ; in float vA; in float vR; out vec4 o;
${COMMON}
uniform vec4 uFall;
void main(){
  vec3 l = uAmbUp * 0.55 + uAmbSide * 0.6 + uSunCol * 0.10; float a = vA;
  if (uFall.x < 0.5) { float q = max(0.0, 1.0 - vQ.x * vQ.x); a *= q * q * max(0.0, 1.0 - vQ.y * vQ.y) * (0.13 + 0.17 * vR); o = vec4(l * 0.37, a); }
  else if (uFall.x < 1.5) { a *= smoothstep(1.0, 0.25, length(vQ)) * 0.92; o = vec4(l * 0.42, a); }
  else { // a leaf: broad near the stalk, pointed at the tip, with its ribs
    float t = vQ.x * 0.5 + 0.5, y = abs(vQ.y), w = 1.42 * pow(t, 0.55) * (1.0 - t) * (1.0 + 0.07 * sin(t * 52.0)); if (y > max(w, 0.05 * step(t, 0.10))) discard;
    vec3 c = mix(vec3(0.42, 0.22, 0.03), vec3(0.33, 0.09, 0.02), vR) * (0.72 + 0.5 * y / max(w, 0.05)); c *= 1.0 - 0.45 * smoothstep(0.07, 0.02, y) - 0.18 * smoothstep(0.55, 1.0, sin((t - y * 0.75) * 44.0));
    o = vec4(c * (uSunCol * 0.18 + uAmbUp * 0.3), a); }
}`;

export class Fall {
  constructor(engine, n) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(n * 4); for (let i = 0; i < n; i++) { s[i * 4] = Math.random(); s[i * 4 + 1] = Math.random(); s[i * 4 + 2] = Math.random(); s[i * 4 + 3] = i / n; }
    g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.max = n;
    this.u = { uFall: { value: new THREE.Vector4(1, 0, 16, 1) }, uVel: { value: new THREE.Vector3(0, -1, 0) }, uCamW: { value: new THREE.Vector2() }, uGone: { value: new THREE.Vector3() }, uPx: { value: 0.002 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...engine.U, ...this.u } }));
    this.m.frustumCulled = false; this.m.renderOrder = 90; this.m.visible = false; this.m.layers.set(LAYER.NOMIRROR);
    engine.scene.add(this.m); this.E = engine;
  }
  update(dt, w, leaves, zoom) {
    const n = w.now; let kind = -1, amt = 0;
    if (n.rain > 0.03) { kind = 0; amt = n.rain; } else if (n.snow > 0.03) { kind = 1; amt = n.snow; } else if (leaves) { kind = 2; amt = 0.02 + w.speed * 0.0035; }
    this.m.visible = kind >= 0; if (kind < 0) return;
    const f = this.u.uFall.value; if (f.x !== kind) { f.x = kind; this.u.uGone.value.set(0, 0, 0); }
    f.y = kind === 0 ? amt : amt * (kind === 1 ? 3300 : 1300) / this.max; this.m.geometry.instanceCount = Math.min(this.max, Math.ceil(f.y * this.max)); f.z = kind === 0 ? 14 : kind === 1 ? 19 : 26; f.w = zoom;
    this.u.uPx.value = 2 / (this.E.rt?.height || 700);
    const s = w.speed, v = this.u.uVel.value.set(w.wx * s * (kind === 0 ? 0.8 : 0.9), kind === 0 ? -8.5 : kind === 1 ? -1.15 : -0.9, w.wz * s * (kind === 0 ? 0.8 : 0.9));
    const g = this.u.uGone.value.addScaledVector(v, dt), w8 = f.z * 8; g.set(g.x % w8, g.y % w8, g.z % w8);
  }
  dispose() { this.E.scene.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
}
