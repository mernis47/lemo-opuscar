// Short lived things: blood and prints on the ground, puffs of dust and snow, muzzle flash, the bullet's trace.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { LAYER } from './engine.js';

// marks on the ground: 0 blood, 1 hoof, 2 paw, 3 boot, 4 the furrow a herd leaves in snow, 5 the four feet of a hare
// one blink a second, handed on from print to print the way the animal went
const BEAT = /* glsl */ `float beat(float at){ return 0.12 + 0.88 * smoothstep(0.34, 0.90, 0.5 + 0.5 * sin(6.2831853 * (uTime * 0.95 - at))); }
const vec3 RED = vec3(1.0, 0.035, 0.075), BLUE = vec3(0.03, 0.36, 1.0);`;
const DV = /* glsl */ `
in vec4 iP; in vec4 iN; in vec4 iK; uniform vec2 uO; out vec2 vU; out vec4 vK; out float vB; out vec3 vP; out vec3 vG; out vec3 vS;
${COMMON}
${BEAT}
void main(){ if (iP.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 n = normalize(iN.xyz), f = normalize(vec3(sin(iN.w), 0.0, cos(iN.w))); f = normalize(f - n * dot(f, n)); vec3 r = cross(f, n); vU = position.xy; vK = iK; vG = n; vB = beat(iK.z);
  vec3 p = vec3(iP.x - uO.x, iP.y, iP.z - uO.y) + (r * position.x + f * position.y * iK.w) * iP.w; float d = distance(p, uCam); vS = vec3(dot(uSun, r), dot(uSun, f) / iK.w, d);
  p += n * (0.012 + d * 0.0009); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position.z -= abs(iK.x - 4.0) < 0.5 ? 0.02 : 0.008; }`;
const DF = /* glsl */ `
precision highp float; in vec2 vU; in vec4 vK; in vec3 vP; in vec3 vG; in vec3 vS; in float vB; out vec4 o;
${COMMON}
${SHADOW}
${BEAT}
uniform float uSnowy; uniform vec2 uO;
float el(vec2 p, vec2 c, vec2 r, float k){ return smoothstep(1.06, k, length((p - c) / r)); }
// how deep a print is at p: 0 outside, 1 inside
float mark(vec2 p){
  if (vK.x < 1.5) return smoothstep(1.06, 0.72, length(vec2((abs(p.x) - 0.38 + p.y * 0.10) / (0.30 - 0.12 * p.y), p.y / 0.92)));
  if (vK.x < 2.5) { float m = el(p, vec2(0.0, -0.32), vec2(0.50, 0.38), 0.72); for (int i = 0; i < 4; i++) { float t = float(i) - 1.5; m = max(m, el(p, vec2(t * 0.38, 0.46 - abs(t) * 0.18), vec2(0.17, 0.25), 0.66)); } return m; }
  if (vK.x < 3.5) return max(el(p, vec2(0.0, 0.32), vec2(0.37, 0.64), 0.86), el(p, vec2(0.0, -0.66), vec2(0.30, 0.30), 0.84)) * (0.85 + 0.15 * sin(p.y * 25.0));
  if (vK.x < 4.5) { float n = texture(uNoise, (vP.xz + uO) * 0.19).g; return smoothstep(1.0, 0.2, abs(p.x) + (n - 0.5) * 0.8); } // the pattern belongs to the ground: it runs on from piece to piece and stays when the pieces are laid again
  return max(el(vec2(abs(p.x), p.y), vec2(0.42, 0.48), vec2(0.18, 0.44), 0.75), max(el(p, vec2(0.10, -0.34), vec2(0.14, 0.18), 0.7), el(p, vec2(-0.08, -0.78), vec2(0.14, 0.18), 0.7)));
}
void main(){ float a = 0.0, wet = 0.0, lit = 0.0; vec3 c = vec3(0.0);
  if (vK.x < 0.5) { // a ragged splash with drops thrown around it
    float r = length(vU), n = texture(uNoise, vU * 0.45 + vK.y * 3.7).g, n2 = texture(uNoise, vU * 1.3 + vK.y).b, m = smoothstep(0.52, 0.38, r + (n - 0.5) * 0.7 + (n2 - 0.5) * 0.35), halo = smoothstep(0.80, 0.30, r + (n - 0.5) * 0.8);
    for (int i = 0; i < 7; i++) { float k = float(i) + vK.y * 61.0; vec2 h = fract(sin(vec2(k * 12.9898, k * 78.233)) * 43758.5453); float an = h.x * 6.2832, q = 0.42 + 0.48 * h.y; m = max(m, smoothstep(1.0, 0.6, length(vU - vec2(sin(an), cos(an)) * q) / (0.035 + 0.09 * fract(h.x * 7.3) * (1.25 - q)))); }
    wet = m; lit = m * 0.62; if (uSnowy > 0.5) { c = mix(vec3(0.60, 0.10, 0.10), vec3(0.24, 0.010, 0.012), m); a = max(m * 0.95, halo * 0.42); } else { c = vec3(0.10, 0.005, 0.004); a = m * 0.94; }
  } else {
    bool line = abs(vK.x - 4.0) < 0.5; float far = line ? smoothstep(172.0, 110.0, vS.z) : smoothstep(57.0, 36.0, vS.z); if (far <= 0.0) discard;
    vec2 s = vS.xy / max(length(vS.xy), 1e-3) * (line ? 0.30 : 0.13); vec2 q = line ? vec2(vU.x * 1.6, vU.y) : vU; float m = mark(q), e = mark(q - s) - mark(q + s); // the wall next to the sun lies in shade, the other one is lit
    if (uSnowy > 0.5) { float d = m * 0.40 + max(e, 0.0) * 0.55, l = max(-e, 0.0) * 0.45; a = min(d + l, 0.95); c = mix(vec3(0.21, 0.28, 0.41), vec3(0.95, 0.96, 0.98), l / max(d + l, 1e-3)); if (line) a *= 0.60 * smoothstep(1.0, 0.72, abs(vU.x)); }
    else { a = line ? 0.0 : m * 0.45 + max(e, 0.0) * 0.25; c = vec3(0.035, 0.026, 0.018); }
    a *= far; if (!line && abs(vK.x - 3.0) > 0.5) lit = m * 0.85 * far; }
  if (max(a, lit) < 0.015) discard; vec3 N = vG; float sh = sunShadow(vP, N), nl = max(dot(N, uSun), 0.0); vec3 col = c * (uSunCol * nl * sh + ambient(N)) / PI; if (wet > 0.0) { vec3 h = normalize(normalize(uCam - vP) + uSun); col += uSunCol * sh * pow(max(dot(N, h), 0.0), 60.0) * 0.03 * wet; }
  if (uThermal > 0.5) { o = vec4(thermal(c, wet * 0.35), a); return; } vec3 hz = haze(col, vP); lit *= vB; float A = lit + a * (1.0 - lit); vec3 nc = vK.x < 0.5 ? mix(RED, vec3(1.0, 0.42, 0.42), 0.35 * lit * (1.0 - uSnowy)) : uSnowy > 0.5 ? vec3(0.0, 0.16, 0.85) : mix(BLUE, vec3(0.55, 0.85, 1.0), 0.55 * lit); o = vec4((nc * (1.35 / uExposure) * lit + hz * a * (1.0 - lit)) / max(A, 1e-4), A); }`;
// the glow above a mark. It is held a little nearer to the eye than the ground, so that grass does not swallow it, but hills and trees do
const GV = /* glsl */ `
in vec4 iP; in vec4 iN; in vec4 iK; uniform vec2 uO; uniform float uSnowy; out vec2 vU; out vec4 vC;
${COMMON}
${BEAT}
void main(){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vU = position.xy; vC = vec4(0.0); if (iP.w <= 0.0 || abs(iK.x - 3.5) < 1.0 || uThermal > 0.5) return;
  bool red = iK.x < 0.5; vec3 p = vec3(iP.x - uO.x, iP.y, iP.z - uO.y), v = uCam - p; float d = length(v), far = red ? smoothstep(190.0, 120.0, d) : smoothstep(58.0, 40.0, d); if (far <= 0.0) return; v /= max(d, 1e-3);
  float z = projectionMatrix[1][1], s = max(red ? 0.13 + iP.w * 1.35 : 0.07 + iP.w * 1.55, d * (red ? 0.016 : 0.011) / z), b = beat(iK.z);
  vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), v)), u = cross(v, r); p += iN.xyz * 0.05 + (r * position.x + u * position.y * max(0.42, abs(dot(iN.xyz, v)))) * s; vec4 q = projectionMatrix * viewMatrix * vec4(p, 1.0), n = projectionMatrix * viewMatrix * vec4(p + v * min(0.25 + d * 0.30, min(9.0, d * 0.6)), 1.0);
  gl_Position = vec4(q.xy, n.z / n.w * q.w, q.w); bool w = uSnowy > 0.5; vC = vec4(red ? (w ? vec3(0.95, 0.0, 0.04) : RED) : w ? vec3(0.0, 0.17, 0.95) : BLUE, b * far * (w ? 1.05 : red ? 0.85 : 0.62) * smoothstep(0.5, 1.6, d)); }`;
const GF = /* glsl */ `
precision highp float; in vec2 vU; in vec4 vC; out vec4 o; uniform float uExposure; uniform float uSnowy;
void main(){ float r = dot(vU, vU); if (r > 1.0) discard; float h = exp(-r * 4.2) - 0.015, k = exp(-r * 20.0); o = vec4(mix(vC.rgb, vec3(1.0), 0.40 * k * (1.0 - uSnowy)) * ((uSnowy > 0.5 ? 1.05 : 1.6) / uExposure), vC.a * min(1.0, h * 0.62 + k * 0.5)); }`;
const PV = /* glsl */ `
in vec4 iA; in vec4 iB; in vec4 iC; uniform vec2 uO; out vec2 vU; out vec4 vC; out vec3 vP; out float vSeed;
void main(){ float t = iB.w; vec3 p = vec3(iA.x - uO.x, iA.y, iA.z - uO.y); float s = iA.w; vU = position.xy; vC = iC; vSeed = iB.x; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); p += (r * position.x + u * position.y) * s; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const PF = /* glsl */ `
precision highp float; in vec2 vU; in vec4 vC; in vec3 vP; in float vSeed; out vec4 o;
${COMMON}
uniform float uFlash;
void main(){ float r = length(vU); if (r > 1.0) discard; float n = texture(uNoise, vU * 0.17 + vSeed).r; float a = vC.a < 0.0 ? 0.0 : vC.a * smoothstep(1.0, 0.25, r + (n - 0.5) * 0.9); if (vC.r > 1.5) { o = vec4(vC.rgb * a / uExposure, a * 0.4); return; } vec3 col = vC.rgb * (uSunCol * 0.30 + ambient(vec3(0.0, 1.0, 0.0))) / PI; if (uThermal > 0.5) col = vec3(0.12) / uExposure; o = vec4(haze(col, vP), a); }`;

const BLOOD = 260; // places kept for blood, so that a running herd's prints never wipe out a trail

export class Fx {
  constructor(engine, world) {
    this.E = engine; this.W = world; const quad = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
    const mk = (n, names) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = {}; for (const k of names) { o[k] = new Float32Array(n * 4); const a = new THREE.InstancedBufferAttribute(o[k], 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return { g, a: o, n, i: 0 }; };
    this.uO = { value: new THREE.Vector2() }; this.dec = mk(1000, ['iP', 'iN', 'iK']); this.old = mk(1500, ['iP', 'iN', 'iK']); this.ring = [0, 0]; this.oi = 0; this.par = mk(260, ['iA', 'iB', 'iC']);
    const dm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: DV, fragmentShader: DF, uniforms: { ...engine.U, uO: this.uO, uSnowy: { value: world.S.snow } }, transparent: true, depthWrite: false }); const flat = (g, o) => { const m = new THREE.Mesh(g, dm); m.frustumCulled = false; m.renderOrder = o; m.visible = false; m.layers.set(LAYER.NOMIRROR); engine.scene.add(m); return m; }; this.om = flat(this.old.g, 7); this.dm = flat(this.dec.g, 8);
    const gm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GV, fragmentShader: GF, uniforms: { ...engine.U, uO: this.uO, uSnowy: { value: world.S.snow } }, transparent: true, depthWrite: false }), glow = (g) => { const m = new THREE.Mesh(g, gm); m.frustumCulled = false; m.renderOrder = 60; m.visible = false; m.layers.set(LAYER.NOMIRROR); engine.scene.add(m); return m; }; this.og = glow(this.old.g); this.dg = glow(this.dec.g);
    const pm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PV, fragmentShader: PF, uniforms: { ...engine.U, uO: this.uO, uFlash: { value: 0 } }, transparent: true, depthWrite: false }); this.pm = new THREE.Mesh(this.par.g, pm); this.pm.frustumCulled = false; this.pm.renderOrder = 70; this.pm.layers.set(LAYER.NOMIRROR); engine.scene.add(this.pm);
    this.live = []; this.blood = []; this.nrm = new THREE.Vector3(); this.last = [];
  }
  put(D, i, kind, x, z, size, yaw, asp, nrm, at = 0) { const y = this.W.heightAt(x, z); if (y < 0) return false; const n = nrm || this.W.terrain.normalAt(x, z, this.nrm); D.a.iP.set([x, y, z, size], i * 4); D.a.iN.set([n.x, n.y, n.z, yaw], i * 4); D.a.iK.set([kind, Math.random(), at % 1, asp], i * 4); return true; }
  decal(kind, x, z, size, yaw, at = 0) { const D = this.dec, r = kind ? 1 : 0, i = r * BLOOD + this.ring[r]; if (!this.put(D, i, kind, x, z, size, yaw, kind === 1 ? 1.15 : 1, null, at)) return; this.ring[r] = (this.ring[r] + 1) % (r ? D.n - BLOOD : BLOOD); D.g.instanceCount = D.n; this.dm.visible = this.dg.visible = true; for (const k of ['iP', 'iN', 'iK']) { const a = D.g.attributes[k]; a.addUpdateRange(i * 4, 4); a.needsUpdate = true; } }
  // older tracks, laid down again as the hunter moves (tracks.js)
  oldStart() { this.oi = 0; }
  oldPut(kind, x, z, size, yaw, asp, nrm, at) { if (this.oi < this.old.n && this.put(this.old, this.oi, kind, x, z, size, yaw, asp, nrm, at)) this.oi++; }
  oldEnd() { const g = this.old.g, n = this.oi; g.instanceCount = n; this.om.visible = this.og.visible = n > 0; if (n) for (const k of ['iP', 'iN', 'iK']) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
  bleed(x, z, r, a) { const b = a.bl0; a.odo = (a.odo || 0) + (b ? Math.min(30, Math.hypot(b.x - x, b.z - z)) : 0); a.bl0 = { x, z }; this.decal(0, x, z, r, Math.random() * 6.28, a.odo / 26); const L = this.blood, q = L[L.length - 1]; if (!q || q.id !== a.id || Math.hypot(q.x - x, q.z - z) > 7) { L.push({ x, z, id: a.id, t: this.W.time }); if (L.length > 160) L.shift(); } }
  // particles: p place, v speed, c colour (linear) with alpha, r size [from, to], life
  puff(p, v, c, r, life, o = {}) { if (this.live.length > 240) this.live.shift(); this.live.push({ x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], c, r, life, t: 0, g: o.g ?? 0, drag: o.drag ?? 2, s: Math.random() }); }
  impact(x, y, z, surf, big = 1) { const col = surf === 'snow' ? [0.82, 0.86, 0.92] : surf === 'water' ? [0.6, 0.7, 0.75] : surf === 'wood' ? [0.22, 0.15, 0.09] : [0.17, 0.125, 0.08]; for (let k = 0; k < 9; k++) { const a = Math.random() * 6.28, s = 0.4 + Math.random() * 1.6; this.puff([x, y + 0.05, z], [Math.cos(a) * s * big, 1.6 + Math.random() * 3.6 * big, Math.sin(a) * s * big], [...col, surf === 'water' ? 0.7 : 0.75], [0.05 * big, (0.28 + Math.random() * 0.45) * big], 0.7 + Math.random() * 0.7, { g: surf === 'water' ? 7 : 3.2, drag: 2.6 }); } }
  flesh(x, y, z, d) { for (let k = 0; k < 7; k++) this.puff([x, y, z], [d[0] * (1 + Math.random() * 3) + (Math.random() - 0.5) * 1.6, Math.random() * 1.6, d[2] * (1 + Math.random() * 3) + (Math.random() - 0.5) * 1.6], [0.20, 0.010, 0.008, 0.6], [0.03, 0.10 + Math.random() * 0.16], 0.35 + Math.random() * 0.3, { g: 5, drag: 3 }); }
  flash(p, d, big, supp, near) { const w = this.W.weather, glow = near ? 0.22 : 1; if (near) big *= 0.6; if (!supp) { for (let k = 0; k < 4; k++) this.puff([p[0] + d[0] * k * 0.09, p[1] + d[1] * k * 0.09, p[2] + d[2] * k * 0.09], [d[0] * 5, d[1] * 5, d[2] * 5], [9 * glow + 1.6, 5.2 * glow, 2.0 * glow, 0.9 * glow], [0.05 * big, (0.17 - k * 0.02) * big], 0.045 + k * 0.006, { drag: 1 }); } for (let k = 0; k < (supp || near ? 3 : 7); k++) { const s = 1.5 + Math.random() * 5; this.puff(p, [d[0] * s + w.wx * w.speed * 0.4 + (Math.random() - 0.5), d[1] * s + 0.35 + (Math.random() - 0.5), d[2] * s + w.wz * w.speed * 0.4 + (Math.random() - 0.5)], [0.62, 0.62, 0.63, near ? 0.05 : supp ? 0.10 : 0.20], [0.06, (0.45 + Math.random() * 0.5) * big], (0.8 + Math.random() * 0.8) * (near ? 0.4 : 1), { g: -0.15, drag: 2.4 }); } }
  breath(p, d) { this.puff(p, [d[0] * 0.8, 0.12, d[2] * 0.8], [0.85, 0.88, 0.92, 0.10], [0.03, 0.22], 1.3, { drag: 1.6 }); }
  // the trace a round leaves in the air, wide enough to be seen from where it was fired
  vapour(p, c = 0.10, r = 0.03) { const w = this.W.weather; this.puff(p, [w.wx * w.speed, 0.3, w.wz * w.speed], [0.9, 0.93, 0.98, c], [r, r * 2.6], 0.42, { drag: 0.4 }); }
  update(dt) {
    const o = this.W.origin; this.uO.value.set(o.x, o.z); const P = this.par, L = this.live; let n = 0;
    for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t >= q.life) { L.splice(i, 1); continue; } const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy = q.vy * k - q.g * dt; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const f = q.t / q.life, r = q.r[0] + (q.r[1] - q.r[0]) * Math.sqrt(f); P.a.iA.set([q.x, q.y, q.z, r], n * 4); P.a.iB.set([q.s, 0, 0, f], n * 4); P.a.iC.set([q.c[0], q.c[1], q.c[2], q.c[3] * (1 - f) * Math.min(1, q.c[0] > 1.5 ? 9 : f * 9 + 0.2)], n * 4); n++; }
    P.g.instanceCount = n; if (n) for (const k of ['iA', 'iB', 'iC']) { const a = P.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.pm.visible = n > 0;
  }
  dispose() { for (const m of [this.dm, this.om, this.dg, this.og, this.pm]) { this.E.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } }
}
