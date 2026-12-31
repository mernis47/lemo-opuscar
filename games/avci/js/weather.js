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
  kar:     { name: 'Kar yağışlı', cover: 0.93, thick: 0.95, high: 0.2, fog: 0.4, dim: 0.95, haze: 85, mist: 0.2, wind: 3.4, rain: 0, snow: 1.15 },
  tipi:    { name: 'Tipi', cover: 0.96, thick: 1.0, high: 0.1, fog: 0.75, dim: 0.88, haze: 620, mist: 0.5, wind: 10.5, rain: 0, snow: 2.1 },
  firtina: { name: 'Fırtına', cover: 0.97, thick: 1.0, high: 0.1, fog: 0.45, dim: 0.52, haze: 62, mist: 0.5, wind: 10.5, rain: 1.0, snow: 0 }
};
const ODDS = {
  spring: { acik: 3, parcali: 3.4, kapali: 1.0, sis: 0.9, yagmur: 2.4, firtina: 0.8, kar: 0.25 },
  summer: { acik: 4.2, parcali: 3.2, kapali: 0.6, sis: 0.4, yagmur: 1.6, firtina: 1.0 },
  autumn: { acik: 2.4, parcali: 3, kapali: 1.3, sis: 1.5, yagmur: 2.2, firtina: 0.9, kar: 0.4 },
  winter: { acik: 3, parcali: 2.6, kapali: 1.0, sis: 0.7, kar: 3.2, tipi: 0.6 }
};
export const FALLS = { yagmur: 1, kar: 1, tipi: 1, firtina: 1 };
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
    // never the same twice in a row; the longer it has been dry, the likelier something falls; storms break out of rain, blizzards out of snowfall
    if (this.id) o[this.id] = (o[this.id] || 0) * 0.25; this.dry = FALLS[this.id] ? 0 : (this.dry || 0) + 1; for (const k in FALLS) if (o[k]) o[k] *= 0.5 + 0.6 * this.dry;
    if (this.id === 'yagmur') o.firtina *= 4; else if (this.id === 'kar' && o.tipi) o.tipi *= 4; else if (this.id === 'firtina') o.yagmur *= 3; else if (this.id === 'tipi') o.kar *= 3;
    let s = 0; for (const k in o) s += o[k];
    let r = this.rnd() * s, id = 'acik';
    for (const k in o) { r -= o[k]; if (r <= 0) { id = k; break; } }
    this.set(force || id);
  }
  set(id, now) {
    this.id = WEATHER[id] ? id : 'acik'; this.goal = WEATHER[this.id];
    this.left = this.id === 'tipi' ? 45 + this.rnd() * 30 : FALLS[this.id] ? 60 + this.rnd() * 60 : 75 + this.rnd() * 85; // real seconds until the next change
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
    if (this.hold) { const h = this.hold, k = Math.min(1, dt * 1.6), d = (h.a - this.dir) % 6.2831853; this.dir += (d > Math.PI ? d - 6.2831853 : d < -Math.PI ? d + 6.2831853 : d) * k; this.even = (this.even ?? h.v) + (h.v - (this.even ?? h.v)) * k; this.speed = this.even * (0.95 + 0.10 * this.gust); } // the range: one wind until another is asked for
    this.wx = Math.cos(this.dir); this.wz = Math.sin(this.dir); // blowing toward
    if (this.id === 'firtina' && this.now.rain > 0.55) { this.zap = (this.zap ?? 2 + this.rnd() * 3) - dt; if (this.zap <= 0) { this.zap = 4 + this.rnd() * 10; if (this.onBolt) this.onBolt(); } } else this.zap = undefined;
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
  else { r = normalize(cross(vec3(0.0, 1.0, 0.0), v)); u = cross(v, r); float s = uFall.x > 1.5 ? 0.034 : 0.0135 * (0.6 + 0.9 * iS.y) * max(1.0, d * 0.21); if (uFall.x < 1.5) { vec3 w = uVel * k; float q = length(w); u = normalize(u + w / max(q, 1e-3) * min(1.6, q * 0.10)) * (1.0 + min(1.8, q * 0.12)); r = normalize(cross(u, v)); }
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

// Lightning: a jagged path from the clouds down to the land, seen for a moment, and the light it throws over everything
const BV = /* glsl */ `in vec3 position; in vec2 aS; uniform mat4 viewMatrix, projectionMatrix; out vec2 vS; void main(){ vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const BF = /* glsl */ `precision highp float; in vec2 vS; out vec4 o; uniform float uExposure; uniform float uLit; void main(){ float q = max(0.0, 1.0 - abs(vS.x)), a = (q * q * 0.35 + smoothstep(0.55, 0.9, q)) * vS.y * uLit; o = vec4(mix(vec3(0.45, 0.55, 1.0), vec3(1.0), smoothstep(0.5, 0.95, q)) * 3.0 / uExposure, a); }`;
export class Bolt {
  constructor(engine) {
    this.E = engine; const N = this.N = 72, g = new THREE.BufferGeometry(), idx = []; this.p = new Float32Array(N * 12); this.s = new Float32Array(N * 8); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(this.s, 2)); for (let i = 0; i < N; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); g.setIndex(idx);
    this.m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BV, fragmentShader: BF, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uExposure: engine.U.uExposure, uLit: { value: 0 } } })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 5; this.m.layers.set(LAYER.NOMIRROR); engine.scene.add(this.m); this.t = 9; this.k = 0; this.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  // somewhere in front of the hunter, one to three kilometres off. Returns the place in the world and how far it is
  strike(eye, origin, heightAt) {
    const R = Math.random, e = this.E.cam.matrixWorld.elements, yaw = Math.atan2(-e[8], -e[10]) + (R() - 0.5) * 2.2, d = 650 + R() * R() * 2600, x = eye.x + Math.sin(yaw) * d, z = eye.z + Math.cos(yaw) * d, y0 = Math.max(0, heightAt(x, z)) - 4, top = y0 + 420 + d * 0.16, rx = Math.cos(yaw), rz = -Math.sin(yaw), w = 0.9 + d * 0.0021; let n = 0;
    const seg = (a, b, wa, wb, la, lb) => { if (n >= this.N) return; const P = this.p, S = this.s, i = n * 12, j = n * 8; n++; const q = [[a, -1, wa, la], [a, 1, wa, la], [b, -1, wb, lb], [b, 1, wb, lb]]; for (let k = 0; k < 4; k++) { const [c, s, ww, l] = q[k]; P[i + k * 3] = c[0] + rx * s * ww - origin.x; P[i + k * 3 + 1] = c[1]; P[i + k * 3 + 2] = c[2] + rz * s * ww - origin.z; S[j + k * 2] = s; S[j + k * 2 + 1] = l; } };
    const run = (x0, y1, len, steps, wide, lit, lean, twigs) => { let o = x0, y = y1, a = [x + rx * o, y, z + rz * o]; for (let k = 0; k < steps; k++) { const f = (k + 1) / steps, on = o + (R() - 0.5) * len / steps * 1.5 + lean * len / steps, yn = y1 - len * f, b = [x + rx * on, yn, z + rz * on], w1 = wide * (twigs ? 1 : 1 - f * 0.8); seg(a, b, wide * (twigs ? 1 : 1 - (f - 1 / steps) * 0.8), w1, lit * (twigs ? 1 : 1 - (f - 1 / steps)), lit * (twigs ? 1 : 1 - f)); if (twigs && k > 3 && k < steps - 4 && R() < 0.24) run(on, yn, len * (0.16 + R() * 0.16), 6, wide * 0.55, 0.7, (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.7), false); o = on; y = yn; a = b; } };
    run((R() - 0.5) * 200, top, top - y0, 26, w, 1, (R() - 0.5) * 0.3, true); this.m.geometry.setDrawRange(0, n * 6); this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.aS.needsUpdate = true;
    this.t = 0; this.k = Math.max(0.35, Math.min(1, 1.25 - d / 2600)); this.gap = 0.10 + R() * 0.08; this.m.material.uniforms.uLit.value = 1; this.m.visible = true; return { x, z, d };
  }
  // how bright the land is lit now, 0..1: two beats, or one soft one for those who asked their phone for less movement
  update(dt) {
    if (this.t > 1.4) return 0; this.t += dt; const t = this.t, a = this.calm ? 0.4 * Math.exp(-t * 4) : Math.exp(-t * 16) + (t > this.gap ? 0.8 * Math.exp(-(t - this.gap) * 9) : 0), v = this.calm ? Math.exp(-t * 5) : Math.min(1, a * 1.6); this.m.material.uniforms.uLit.value = v; this.m.visible = v > 0.03; return a * this.k;
  }
  dispose() { this.E.scene.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
}
