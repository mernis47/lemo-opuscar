// Short lived things: blood and prints on the ground, puffs of dust and snow, muzzle flash, the bullet's trace.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { LAYER } from './engine.js';

const DV = /* glsl */ `
in vec4 iP; in vec4 iN; in vec4 iK; uniform vec2 uO; out vec2 vU; out vec4 vK; out vec3 vP; out vec3 vG;
void main(){ vec3 n = normalize(iN.xyz), f = normalize(vec3(sin(iN.w), 0.0, cos(iN.w))); f = normalize(f - n * dot(f, n)); vec3 r = cross(n, f); vU = position.xy; vK = iK; vG = n;
  vec3 p = vec3(iP.x - uO.x, iP.y, iP.z - uO.y) + (r * position.x + f * position.y * iK.w) * iP.w; float d = distance(p, cameraPosition); p += n * (0.012 + d * 0.0009); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position.z -= 0.00004 * gl_Position.w; }`;
const DF = /* glsl */ `
precision highp float; in vec2 vU; in vec4 vK; in vec3 vP; in vec3 vG; out vec4 o;
${COMMON}
${SHADOW}
uniform float uSnowy;
void main(){ float a = 0.0; vec3 c = vec3(0.0); float rough = 40.0;
  if (vK.x < 0.5) { float n = texture(uNoise, vU * 0.21 + vK.y * 3.7).g, n2 = texture(uNoise, vU * 0.63 + vK.y).b, r = length(vU); a = smoothstep(0.62, 0.42, r + (n - 0.5) * 0.9) + smoothstep(0.60, 0.68, n2 * (1.25 - r)); a = clamp(a, 0.0, 1.0); c = mix(vec3(0.16, 0.006, 0.004), vec3(0.055, 0.008, 0.005), vK.z); if (uSnowy > 0.5) c = mix(c, vec3(0.45, 0.03, 0.025), 0.6 * (1.0 - a * 0.6)); a *= 0.94; }
  else if (vK.x < 1.5) { vec2 q = vU * vec2(1.0, 0.92); float g = length(vec2((abs(q.x) - 0.36) / 0.30, (q.y - q.x * q.x * 0.5) / 0.92)); a = smoothstep(1.0, 0.72, g) * (uSnowy > 0.5 ? 0.75 : 0.5); c = uSnowy > 0.5 ? vec3(0.30, 0.36, 0.46) : vec3(0.035, 0.026, 0.018); }
  else if (vK.x < 2.5) { vec2 q = vU; float pad = smoothstep(0.42, 0.30, length((q - vec2(0.0, -0.30)) * vec2(0.85, 1.15))), toes = 0.0; for (int i = 0; i < 4; i++) { float t = (float(i) - 1.5); vec2 k = vec2(t * 0.36, 0.42 - abs(t) * 0.17); toes = max(toes, smoothstep(0.21, 0.14, length((q - k) * vec2(1.0, 0.8)))); } a = max(pad, toes) * (uSnowy > 0.5 ? 0.75 : 0.5); c = uSnowy > 0.5 ? vec3(0.30, 0.36, 0.46) : vec3(0.035, 0.026, 0.018); }
  else { a = smoothstep(1.0, 0.70, length(vU * vec2(1.0, 0.98))) * step(-0.12 + 0.05, abs(vU.y + 0.18) - 0.02) * (uSnowy > 0.5 ? 0.8 : 0.0); c = vec3(0.33, 0.39, 0.49); }
  a *= vK.z < 0.0 ? 0.0 : 1.0; if (a < 0.02) discard; vec3 N = vG; float sh = sunShadow(vP, N), nl = max(dot(N, uSun), 0.0); vec3 col = c * (uSunCol * nl * sh + ambient(N)) / PI; if (vK.x < 0.5) { vec3 h = normalize(normalize(uCam - vP) + uSun); col += uSunCol * sh * pow(max(dot(N, h), 0.0), 60.0) * 0.03 * (1.0 - vK.z); }
  if (uThermal > 0.5) { o = vec4(thermal(c, vK.x < 0.5 ? 0.35 * (1.0 - vK.z) : 0.0), a); return; } o = vec4(haze(col, vP), a); }`;
const PV = /* glsl */ `
in vec4 iA; in vec4 iB; in vec4 iC; uniform vec2 uO; out vec2 vU; out vec4 vC; out vec3 vP; out float vSeed;
void main(){ float t = iB.w; vec3 p = vec3(iA.x - uO.x, iA.y, iA.z - uO.y); float s = iA.w; vU = position.xy; vC = iC; vSeed = iB.x; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); p += (r * position.x + u * position.y) * s; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const PF = /* glsl */ `
precision highp float; in vec2 vU; in vec4 vC; in vec3 vP; in float vSeed; out vec4 o;
${COMMON}
uniform float uFlash;
void main(){ float r = length(vU); if (r > 1.0) discard; float n = texture(uNoise, vU * 0.17 + vSeed).r; float a = vC.a < 0.0 ? 0.0 : vC.a * smoothstep(1.0, 0.25, r + (n - 0.5) * 0.9); if (vC.r > 1.5) { o = vec4(vC.rgb * a / uExposure, a * 0.4); return; } vec3 col = vC.rgb * (uSunCol * 0.30 + ambient(vec3(0.0, 1.0, 0.0))) / PI; if (uThermal > 0.5) col = vec3(0.12) / uExposure; o = vec4(haze(col, vP), a); }`;

export class Fx {
  constructor(engine, world) {
    this.E = engine; this.W = world; const quad = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
    const mk = (n, names) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = {}; for (const k of names) { o[k] = new Float32Array(n * 4); const a = new THREE.InstancedBufferAttribute(o[k], 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return { g, a: o, n, i: 0 }; };
    this.uO = { value: new THREE.Vector2() }; this.dec = mk(700, ['iP', 'iN', 'iK']); this.par = mk(260, ['iA', 'iB', 'iC']);
    const dm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: DV, fragmentShader: DF, uniforms: { ...engine.U, uO: this.uO, uSnowy: { value: world.S.snow } }, transparent: true, depthWrite: false }); this.dm = new THREE.Mesh(this.dec.g, dm); this.dm.frustumCulled = false; this.dm.renderOrder = 8; this.dm.layers.set(LAYER.NOMIRROR); engine.scene.add(this.dm);
    const pm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PV, fragmentShader: PF, uniforms: { ...engine.U, uO: this.uO, uFlash: { value: 0 } }, transparent: true, depthWrite: false }); this.pm = new THREE.Mesh(this.par.g, pm); this.pm.frustumCulled = false; this.pm.renderOrder = 20; this.pm.layers.set(LAYER.NOMIRROR); engine.scene.add(this.pm);
    this.live = []; this.blood = []; this.nrm = new THREE.Vector3(); this.last = [];
  }
  // kind 0 blood, 1 hoof, 2 paw, 3 boot
  decal(kind, x, z, size, yaw, keep = 1) { const D = this.dec, i = D.i; D.i = (i + 1) % D.n; D.g.instanceCount = Math.min(D.n, Math.max(D.g.instanceCount, i + 1)); const y = this.W.heightAt(x, z); if (y < 0) return null; this.W.terrain.normalAt(x, z, this.nrm); D.a.iP.set([x, y, z, size], i * 4); D.a.iN.set([this.nrm.x, this.nrm.y, this.nrm.z, yaw], i * 4); D.a.iK.set([kind, Math.random(), 0, kind === 1 ? 1.15 : 1], i * 4); for (const k of ['iP', 'iN', 'iK']) { const a = D.g.attributes[k]; a.addUpdateRange(i * 4, 4); a.needsUpdate = true; } void keep; return i; }
  bleed(x, z, r, a) { this.decal(0, x, z, r, Math.random() * 6.28); const L = this.blood, q = L[L.length - 1]; if (!q || q.id !== a.id || Math.hypot(q.x - x, q.z - z) > 7) { L.push({ x, z, id: a.id, t: this.W.time }); if (L.length > 160) L.shift(); } }
  // particles: p place, v speed, c colour (linear) with alpha, r size [from, to], life
  puff(p, v, c, r, life, o = {}) { if (this.live.length > 240) this.live.shift(); this.live.push({ x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], c, r, life, t: 0, g: o.g ?? 0, drag: o.drag ?? 2, s: Math.random() }); }
  impact(x, y, z, surf, big = 1) { const col = surf === 'snow' ? [0.82, 0.86, 0.92] : surf === 'water' ? [0.6, 0.7, 0.75] : surf === 'wood' ? [0.22, 0.15, 0.09] : [0.17, 0.125, 0.08]; for (let k = 0; k < 9; k++) { const a = Math.random() * 6.28, s = 0.4 + Math.random() * 1.6; this.puff([x, y + 0.05, z], [Math.cos(a) * s * big, 1.6 + Math.random() * 3.6 * big, Math.sin(a) * s * big], [...col, surf === 'water' ? 0.7 : 0.75], [0.05 * big, (0.28 + Math.random() * 0.45) * big], 0.7 + Math.random() * 0.7, { g: surf === 'water' ? 7 : 3.2, drag: 2.6 }); } }
  flesh(x, y, z, d) { for (let k = 0; k < 7; k++) this.puff([x, y, z], [d[0] * (1 + Math.random() * 3) + (Math.random() - 0.5) * 1.6, Math.random() * 1.6, d[2] * (1 + Math.random() * 3) + (Math.random() - 0.5) * 1.6], [0.20, 0.010, 0.008, 0.6], [0.03, 0.10 + Math.random() * 0.16], 0.35 + Math.random() * 0.3, { g: 5, drag: 3 }); }
  flash(p, d, big, supp, near) { const w = this.W.weather, glow = near ? 0.22 : 1; if (near) big *= 0.6; if (!supp) { for (let k = 0; k < 4; k++) this.puff([p[0] + d[0] * k * 0.09, p[1] + d[1] * k * 0.09, p[2] + d[2] * k * 0.09], [d[0] * 5, d[1] * 5, d[2] * 5], [9 * glow + 1.6, 5.2 * glow, 2.0 * glow, 0.9 * glow], [0.05 * big, (0.17 - k * 0.02) * big], 0.045 + k * 0.006, { drag: 1 }); } for (let k = 0; k < (supp || near ? 3 : 7); k++) { const s = 1.5 + Math.random() * 5; this.puff(p, [d[0] * s + w.wx * w.speed * 0.4 + (Math.random() - 0.5), d[1] * s + 0.35 + (Math.random() - 0.5), d[2] * s + w.wz * w.speed * 0.4 + (Math.random() - 0.5)], [0.62, 0.62, 0.63, near ? 0.05 : supp ? 0.10 : 0.20], [0.06, (0.45 + Math.random() * 0.5) * big], (0.8 + Math.random() * 0.8) * (near ? 0.4 : 1), { g: -0.15, drag: 2.4 }); } }
  breath(p, d) { this.puff(p, [d[0] * 0.8, 0.12, d[2] * 0.8], [0.85, 0.88, 0.92, 0.10], [0.03, 0.22], 1.3, { drag: 1.6 }); }
  vapour(p, c = 0.10) { this.puff(p, [0, 0, 0], [0.9, 0.93, 0.98, c], [0.03, 0.10], 0.35, {}); }
  update(dt) {
    const o = this.W.origin; this.uO.value.set(o.x, o.z); const P = this.par, L = this.live; let n = 0;
    for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t >= q.life) { L.splice(i, 1); continue; } const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy = q.vy * k - q.g * dt; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const f = q.t / q.life, r = q.r[0] + (q.r[1] - q.r[0]) * Math.sqrt(f); P.a.iA.set([q.x, q.y, q.z, r], n * 4); P.a.iB.set([q.s, 0, 0, f], n * 4); P.a.iC.set([q.c[0], q.c[1], q.c[2], q.c[3] * (1 - f) * Math.min(1, q.c[0] > 1.5 ? 9 : f * 9 + 0.2)], n * 4); n++; }
    P.g.instanceCount = n; if (n) for (const k of ['iA', 'iB', 'iC']) { const a = P.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.pm.visible = n > 0; this.dm.visible = this.dec.g.instanceCount > 0;
  }
  dispose() { for (const m of [this.dm, this.pm]) { this.E.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } }
}
