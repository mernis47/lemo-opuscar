// Wood, stone and fire for the game of staying alive: logs, stumps, poles and walls drawn in one go, chips that fly, and the flames of a camp fire.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { LAYER } from './engine.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x);

// one round piece of wood along +x, one long and one wide; an instance gives it its place and measure
// iA place of the thin end's start and length, iB turn, iC radius at both ends, bark, chance; iD ground below, snow, how far it has come into being, wide foot
const PLACE = /* glsl */ `
in float aE; in vec4 iA; in vec4 iB; in vec4 iC; in vec4 iD;
vec3 turn(vec4 q, vec3 v){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 piece(out vec3 n){
  float x = position.x, a = atan(position.z, position.y), rho = length(position.yz), s = iC.w * 40.0;
  float r = mix(iC.x, iC.y, x) + iD.w * pow(1.0 - x, 3.0) * (0.75 + 0.45 * cos(a * 4.0 + s)); r *= 1.0 + 0.045 * sin(a * 3.0 + s) + 0.030 * sin(a * 5.0 - s * 1.7 + x * 4.0);
  float pop = iD.z; r *= min(1.0, pop * 1.35); vec3 p = vec3(x * iA.w * mix(0.86, 1.0, pop), position.y * r, position.z * r);
  p.yz += vec2(sin(x * 4.1 + s), cos(x * 3.3 + s * 1.3)) * iC.x * 0.16 * min(1.0, iA.w); // no tree is quite straight
  if (abs(aE) > 0.5) p.x += (sin(a * 2.0 + s) * 0.5 + sin(a * 7.0 + s * 3.0) * 0.16) * rho * iC.x * 0.22; // an axe leaves no even end
  n = abs(aE) > 0.5 ? vec3(sign(aE), 0.0, 0.0) : normalize(vec3((iC.x - iC.y) / max(iA.w, 0.1), position.y, position.z)); n = turn(iB, n); return turn(iB, p) + iA.xyz; }`;
const VERT = /* glsl */ `
${PLACE}
out vec3 vP; out vec3 vN; out vec3 vQ; flat out vec4 vK; flat out vec2 vG; out float vE;
void main(){ vec3 n; vec3 p = piece(n); vP = p; vN = n; vE = abs(aE); vK = iC; vG = iD.xy; vQ = vec3(position.x * iA.w, atan(position.z, position.y) / 6.2831853, length(position.yz)); if (abs(position.y + 1.0) < 1e-4 && aE == 0.0 && position.z < 0.0) vQ.y = -0.5; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
export const BARKY = /* glsl */ `
// bark of a felled or standing tree, seen close; h: height of the ridges
vec3 barkCol(vec2 uv, float ly, float far, out float h, out float m){
  const vec3 L = vec3(0.3, 0.6, 0.1); m = dot(textureLod(uBark, vec3(uv, ly), 7.0).rgb, L); vec3 c = texture(uBark, vec3(uv, ly)).rgb; h = dot(c, L); c *= 0.62 + 0.38 * dot(texture(uBark, vec3(uv * vec2(1.0, 0.27) + 0.31, ly), 3.0).rgb, L) / m;
  c *= ly < 0.5 ? vec3(1.06, 1.0, 0.92) : ly < 1.5 ? vec3(0.78, 0.83, 0.86) : vec3(1.0); float e = smoothstep(9.0, 2.5, far); if (e > 0.0) c *= mix(1.0, clamp(0.12 + 0.50 * dot(texture(uBark, vec3(uv * vec2(3.0, 4.3) + 0.37, ly)).rgb, L) / m + 0.38 * dot(texture(uBark, vec3(uv * vec2(9.0, 11.7) + 0.11, ly)).rgb, L) / m, 0.35, 1.9), e); return c; }
`;
export const CUT = /* glsl */ `
// a fresh cut: pale, with rings of the years around the middle, darker heart. q: place on the cut in metres from the middle, R: radius of the trunk
vec3 cutCol(vec2 q, float R, float s){
  float a = atan(q.y, q.x), r = length(q) * (1.0 + 0.05 * sin(a * 3.0 + s) + 0.02 * sin(a * 7.0 - s)), n = texture(uNoise, q * 0.9 + s).r - 0.5, k = r * 690.0 + n * 16.0, w = fwidth(k), yr = 0.5 + 0.5 * sin(k), ring = mix(yr * yr * (0.55 + 0.9 * texture(uNoise, vec2(r * 9.0, s)).g), 0.42, smoothstep(1.0, 2.9, w)), fine = texture(uNoise, q * 6.0 + s).g;
  vec3 c = mix(vec3(0.57, 0.375, 0.190), vec3(0.385, 0.215, 0.092), ring * 0.60); c = mix(c * vec3(0.76, 0.64, 0.54), c, smoothstep(0.22, 0.50, r / R + n * 0.3)); // darker heart
  float ck = abs(sin(a * 1.5 + s * 2.0 + n * 1.4)) / 1.5 * r; c *= 1.0 - 0.72 * smoothstep(0.0026, 0.0006, ck) * smoothstep(0.004, 0.02, r) * smoothstep(0.78, 0.45, r / R); // it dries and splits from the middle
  return c * (0.86 + 0.28 * fine) * mix(1.0, 0.55, smoothstep(0.90, 0.97, r / R)); }`;
const FRAG = /* glsl */ `
precision highp float; precision highp sampler2DArray;
in vec3 vP; in vec3 vN; in vec3 vQ; flat in vec4 vK; flat in vec2 vG; in float vE; out vec4 outColor;
${COMMON}
${SHADOW}
uniform highp sampler2DArray uBark; uniform float uSnowT;
${BARKY}
${CUT}
void main(){
  vec3 N = normalize(vN); float far = distance(vP, uCam), ly = mod(vK.z, 10.0), burnt = step(19.5, vK.z), hewn = step(9.5, vK.z) * (1.0 - burnt), R = max(vK.x, vK.y), h, m; vec3 alb, own = vec3(0.0);
  if (ly > 3.5) { float a = texture(uNoise, vQ.xy * vec2(2.3, 1.7) + vK.w * 5.0).g, b = texture(uNoise, vQ.xy * vec2(9.0, 3.0) + vK.w).r; if (ly > 6.5) { alb = vec3(0.50, 0.47, 0.42) * (0.7 + 0.6 * b); } else if (ly > 5.5) { alb = mix(vec3(0.010, 0.024, 0.032), vec3(0.60, 0.72, 0.78), smoothstep(0.72, 0.90, (vE > 0.5 ? vQ.z : 1.0) + (a - 0.5) * 0.35)) * mix(1.0, vK.w, 0.0); } else if (ly < 4.5) { alb = mix(vec3(0.150, 0.108, 0.068), vec3(0.232, 0.176, 0.114), a) * (0.78 + 0.44 * b); N = normalize(N + (vec3(b, a, b) - 0.5) * 0.5); } else { alb = mix(vec3(0.34, 0.050, 0.040), vec3(0.150, 0.068, 0.032), clamp(vK.w, 0.0, 1.0)) * (0.7 + 0.7 * a); alb = mix(alb, vec3(0.50, 0.36, 0.28), smoothstep(0.60, 0.72, b) * 0.5 * (1.0 - vK.w * 0.6)); N = normalize(N + (vec3(b, a, 1.0 - b) - 0.5) * 0.4); } }
  else
  if (vE > 0.5) { vec2 q = vec2(cos(vQ.y * 6.2831853), sin(vQ.y * 6.2831853)) * vQ.z * R; alb = cutCol(q, R, vK.w * 9.0); if (vQ.z > 0.94) alb *= 0.35; vec2 g = vec2(texture(uNoise, q * 7.0 + vK.w).r, texture(uNoise, q * 7.0 + vK.w + 0.4).g) - 0.5; N = normalize(N + (abs(N.y) > 0.8 ? vec3(g.x, 0.0, g.y) : vec3(g.x, g.y, g.x)) * 0.28); }
  else if (hewn > 0.5) { vec2 u = vec2(vQ.x * 0.55 + vK.w * 7.0, vQ.y * max(3.0, floor(R * 60.0))); float a = texture(uNoise, u * vec2(1.0, 0.55)).g, b = texture(uNoise, u * vec2(2.3, 1.9) + 0.3).r; alb = mix(vec3(0.46, 0.305, 0.160), vec3(0.235, 0.135, 0.062), smoothstep(0.30, 0.74, a * 0.6 + b * 0.4)); N = normalize(N + (vec3(a, b, a) - 0.5) * 0.22); }
  else { vec2 uv = vec2(vQ.y * max(1.0, floor(R * 5.0 + 0.5)), vQ.x * 0.62) + vec2(vK.w * 3.0, vK.w * 5.3); alb = barkCol(uv, ly, far, h, m); float e2 = smoothstep(26.0, 7.0, far);
    if (e2 > 0.0) { const vec3 L = vec3(0.3, 0.6, 0.1); vec2 dh = h - vec2(dot(texture(uBark, vec3(uv + vec2(0.006, 0.0), ly)).rgb, L), dot(texture(uBark, vec3(uv + vec2(0.0, 0.006), ly)).rgb, L)); vec3 q1 = dFdx(vP), q2 = dFdy(vP), A = cross(q2, N), B = cross(N, q1); vec2 s1 = dFdx(uv), s2 = dFdy(uv); vec3 T = A * s1.x + B * s2.x, U = A * s1.y + B * s2.y; float iv = inversesqrt(max(max(dot(T, T), dot(U, U)), 1e-12)); vec3 Nb = N + (T * dh.x + U * dh.y) * iv / m * (ly > 1.5 && ly < 2.5 ? 0.45 : 1.15) * e2; if (dot(Nb, Nb) < 9.0 && dot(Nb, Nb) > 0.01) N = normalize(Nb); } }
  if (burnt > 0.5) { float c1 = texture(uNoise, vec2(vQ.x * 3.1, vQ.y * 2.0) + vK.w).r, c2 = texture(uNoise, vec2(vQ.x * 11.0, vQ.y * 5.0) + vK.w).g, live = uFire.w * smoothstep(1.3, 0.2, distance(vP, uFire.xyz)); alb = mix(alb * 0.16 + 0.008, vec3(0.34, 0.33, 0.32), smoothstep(0.62, 0.80, c1) * 0.55); own = vec3(1.0, 0.19, 0.022) * smoothstep(0.52, 0.30, c2) * smoothstep(0.35, 0.65, c1) * live * (0.75 + 0.35 * sin(uTime * 2.1 + c1 * 19.0)) * 0.55 / uExposure; }
  float up = clamp(N.y, 0.0, 1.0), nz = texture(uNoise, (vP.xz + uOrg) * 0.23 + vP.y * 0.11).g, sn = uSnowT * vG.y * (1.0 - burnt) * smoothstep(0.42, 0.78, up + nz * 0.42 - 0.12); alb = mix(alb, vec3(0.82, 0.86, 0.92), sn);
  float ao = mix(0.40, 1.0, smoothstep(-0.02, 0.42, vP.y - vG.x)) * mix(0.62, 1.0, smoothstep(-0.9, 0.3, N.y)), sh = sunShadow(vP, normalize(vN)) * cloudSun(vP);
  vec3 col = alb * (uSunCol * max(dot(N, uSun), 0.0) * sh + ambient(N) * ao + fireOn(vP, N)) / PI + own;
  if (uThermal > 0.5) { outColor = vec4(thermal(alb * 0.7, 0.0), 1.0); return; }
  outColor = vec4(hazeOnly(col, vP), 1.0);
}`;

function unit(sides) {
  const thin = sides < 10, p = [], e = [], i = [], X = thin ? [0, 0.5, 1] : [0, 0.03, 0.14, 0.36, 0.68, 1], row = [];
  for (const x of X) { const q = []; for (let s = 0; s <= sides; s++) { const a = (s / sides) * Math.PI * 2 - Math.PI; p.push(x, Math.cos(a), Math.sin(a)); e.push(0); q.push(p.length / 3 - 1); } row.push(q); }
  for (let k = 1; k < row.length; k++) for (let s = 0; s < sides; s++) i.push(row[k - 1][s], row[k][s], row[k][s + 1], row[k - 1][s], row[k][s + 1], row[k - 1][s + 1]);
  for (const x of [0, 1]) { let prev = null; for (const r of thin ? [0.0001, 1] : [0.0001, 0.55, 1]) { const q = []; for (let s = 0; s <= sides; s++) { const a = (s / sides) * Math.PI * 2 - Math.PI; p.push(x, Math.cos(a) * r, Math.sin(a) * r); e.push(x ? 1 : -1); q.push(p.length / 3 - 1); } if (prev) for (let s = 0; s < sides; s++) x ? i.push(prev[s], q[s], q[s + 1], prev[s], q[s + 1], prev[s + 1]) : i.push(prev[s], q[s + 1], q[s], prev[s], prev[s + 1], q[s + 1]); prev = q; } }
  return { p: new Float32Array(p), e: new Float32Array(e), i: new Uint16Array(i) };
}
const X1 = new THREE.Vector3(1, 0, 0), D1 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();

export class Timber {
  // sides: fewer for thin poles of which there are many
  constructor(E, W, bark, snow, cap = 420, sides = 14) {
    this.E = E; this.W = W; this.cap = cap; this.n = 0; const u = unit(sides), g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(u.p, 3)); g.setAttribute('aE', new THREE.BufferAttribute(u.e, 1)); g.setIndex(new THREE.BufferAttribute(u.i, 1)); this.a = {};
    for (const k of ['iA', 'iB', 'iC', 'iD']) { const b = this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); } g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...E.U, uBark: { value: bark }, uSnowT: { value: snow ? 1 : 0 } }, side: THREE.DoubleSide });
    this.dark = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `${PLACE}\nvoid main(){ vec3 n; gl_Position = projectionMatrix * viewMatrix * vec4(piece(n), 1.0); }`, fragmentShader: 'precision mediump float; out vec4 o; void main(){ o = vec4(1.0); }', side: THREE.DoubleSide }); this.dark.colorWrite = false;
    this.mesh = new THREE.Mesh(g, this.mat); this.shade = new THREE.Mesh(g, this.dark); this.shade.layers.set(LAYER.SHADOW); for (const m of [this.mesh, this.shade]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 4; m.visible = false; E.scene.add(m); }
  }
  begin() { this.n = 0; }
  // a, b: both ends in the world; o: { layer (0-3 bark, 4 clay, 5 meat: seed is how well done), hewn, burnt, seed, snow, pop, foot, roll }
  put(a, b, r0, r1, o = {}) {
    if (this.n >= this.cap) return; const O = this.W.origin, q = this.n++ * 4, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-3, A = this.a; D1.set(dx / L, dy / L, dz / L); Q1.setFromUnitVectors(X1, D1); if (o.roll) Q1.multiply(Q2.setFromAxisAngle(X1, o.roll));
    A.iA.array.set([a[0] - O.x, a[1], a[2] - O.z, L], q); A.iB.array.set([Q1.x, Q1.y, Q1.z, Q1.w], q); A.iC.array.set([r0, r1, (o.layer || 0) + (o.burnt ? 20 : o.hewn && !(o.layer > 3) ? 10 : 0), o.seed ?? 0.5], q); A.iD.array.set([o.ground ?? -1e3, o.snow ?? 1, o.pop ?? 1, o.foot || 0], q);
  }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.shade.visible = this.n > 0; if (this.n) for (const k in this.a) { const b = this.a[k]; b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 4); b.needsUpdate = true; } }
  dispose() { for (const m of [this.mesh, this.shade]) this.E.scene.remove(m); this.g.dispose(); this.mat.dispose(); this.dark.dispose(); }
}

// ---- chips: small flat flakes that fly, tumble and stay on the ground for a while ---------------------------------------------
const CV = /* glsl */ `
in vec4 iA; in vec4 iB; in vec4 iC; uniform vec2 uO; out vec3 vP; out vec3 vN; out vec3 vC;
vec3 spin(vec3 v, vec3 a, float t){ float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c); }
void main(){ vec3 a = normalize(vec3(sin(iB.x * 17.0), cos(iB.x * 23.0) * 0.6, sin(iB.x * 31.0 + 1.0)) + 1e-3), q = vec3(position.x * iA.w, 0.0, position.y * iA.w * iB.z), n = vec3(0.0, 1.0, 0.0); q.y += position.x * position.x * iA.w * 0.25; q = spin(q, a, iB.y); n = spin(n, a, iB.y); vec3 p = vec3(iA.x - uO.x, iA.y, iA.z - uO.y) + q; vP = p; vN = n; vC = iC.rgb; gl_Position = iC.a <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const CF = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vC; out vec4 o;
${COMMON}
${SHADOW}
void main(){ vec3 N = normalize(vN); if (dot(N, uCam - vP) < 0.0) N = -N; if (vC.r > 1.5) { o = vec4(vC / uExposure, 1.0); return; } vec3 c = vC * (uSunCol * (max(dot(N, uSun), 0.0) * 0.8 + 0.12) * sunShadow(vP, N) + ambient(N) * 0.8 + fireOn(vP, N)) / PI; o = vec4(uThermal > 0.5 ? thermal(vC, 0.0) : hazeOnly(c, vP), 1.0); }`;
export class Chips {
  constructor(E, W, n = 150) {
    this.E = E; this.W = W; this.n = n; this.L = []; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -0.35, 0, -0.2, -0.5, 0, 0.8, -0.3, 0, 1, 0.2, 0, 0.1, 0.5, 0, -0.9, 0.3, 0]), 3)); g.setIndex([0, 1, 5, 1, 4, 5, 1, 2, 4, 2, 3, 4]); this.a = {}; for (const k of ['iA', 'iB', 'iC']) { const b = this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); } g.instanceCount = 0;
    this.uO = { value: new THREE.Vector2() }; this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CV, fragmentShader: CF, uniforms: { ...E.U, uO: this.uO }, side: THREE.DoubleSide }); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 13; this.mesh.visible = false; this.mesh.layers.set(LAYER.NOMIRROR); E.scene.add(this.mesh);
  }
  // p: place, v: speed, c: colour, s: size in metres, life: seconds
  fly(p, v, c, s, life = 6, o = {}) { if (this.L.length >= this.n) this.L.shift(); this.L.push({ x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], c, s, life, t: 0, a: Math.random(), r: Math.random() * 6, w: (Math.random() - 0.5) * 34, k: 0.35 + Math.random() * 0.4, drag: o.drag ?? 0.7, g: o.g ?? 9.8, fly: o.float || 0 }); }
  update(dt) {
    const O = this.W.origin, L = this.L, A = this.a; this.uO.value.set(O.x, O.z); let n = 0;
    for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t > q.life) { L.splice(i, 1); continue; } if (!q.down) { const k = Math.exp(-q.drag * dt); q.vx *= k; q.vz *= k; q.vy = q.vy * k - q.g * dt; if (q.fly) { q.vy = Math.max(q.vy, -q.fly); q.x += Math.sin(q.t * 3 + q.a * 9) * dt * 0.5; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.w * dt * (q.fly ? 0.25 : 1); const h = this.W.heightAt(q.x, q.z); if (q.y < h + 0.012) { q.y = h + 0.012; q.down = true; q.a = 0.0; q.r = Math.sin(q.w) * 0.35; } }
      const e = n++ * 4; A.iA.array.set([q.x, q.y, q.z, q.s * cl((q.life - q.t) * 1.6, 0, 1)], e); A.iB.array.set([q.a, q.r, q.k, 0], e); A.iC.array.set([q.c[0], q.c[1], q.c[2], 1], e); }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const k in A) { A[k].clearUpdateRanges(); A[k].addUpdateRange(0, n * 4); A[k].needsUpdate = true; }
  }
  dispose() { this.E.scene.remove(this.mesh); this.g.dispose(); this.mat.dispose(); }
}

// ---- fire ---------------------------------------------------------------------------------------------------------------------
const FV = /* glsl */ `
uniform vec4 uAt; uniform vec4 uF; out vec2 vU; out vec3 vP; flat out float vS;
void main(){ float k = floor(position.z + 0.5), an = k * 2.1 + 0.7; vec3 c = vec3(uAt.x, uAt.y, uAt.z), v = normalize(vec3(cameraPosition.x - c.x, 0.0, cameraPosition.z - c.z) + 1e-4), r = vec3(v.z, 0.0, -v.x); float big = k < 0.5 ? 1.0 : 0.66;
  c += (k < 0.5 ? vec3(0.0) : vec3(sin(an), 0.0, cos(an)) * 0.17) * uAt.w; vU = position.xy; vS = k; vec3 p = c + r * position.x * 0.46 * uAt.w * big + vec3(0.0, 1.0, 0.0) * (position.y * 1.12 * big * uF.x - 0.05) * uAt.w + v * (0.10 - 0.05 * k) * uAt.w; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const FF = /* glsl */ `
precision highp float; in vec2 vU; in vec3 vP; flat in float vS; out vec4 o; uniform vec4 uF; uniform sampler2D uNoise; uniform float uTime; uniform float uExposure; uniform float uThermal;
void main(){ float t = uTime * 1.15 + vS * 3.7, y = vU.y, x = vU.x; // tongues: the higher, the more the air plays with them
  float n1 = texture(uNoise, vec2(x * 0.10 + vS * 0.31, y * 0.16 - t * 0.30)).r - 0.5, n2 = texture(uNoise, vec2(x * 0.26 + 0.4, y * 0.34 - t * 0.62 + vS)).g - 0.5, n3 = texture(uNoise, vec2(x * 0.62 + 0.1, y * 0.70 - t * 1.05 + vS * 0.7)).b - 0.5;
  x += (n1 * 1.5 + n2 * 0.9) * y * 0.85 + uF.z * y * y * 0.35; float w = mix(0.62, 0.05, pow(clamp(y, 0.0, 1.0), 0.75)) * smoothstep(-0.02, 0.10, y), f = 1.0 - abs(x) / max(w, 0.01); f += (n2 * 1.1 + n3 * 1.0) * (0.35 + y * 1.3); f -= smoothstep(0.55, 1.05, y + n1 * 0.6) * 1.2; float a = smoothstep(0.02, 0.42, f) * uF.y; if (a < 0.01) discard;
  float hot = clamp(f * 1.15 - y * 0.55, 0.0, 1.0); vec3 c = mix(vec3(1.0, 0.13, 0.012), vec3(1.0, 0.42, 0.055), smoothstep(0.05, 0.45, hot)); c = mix(c, vec3(1.0, 0.78, 0.30), smoothstep(0.42, 0.95, hot)); c *= 0.9 + 3.1 * hot; if (uThermal > 0.5) c = vec3(1.0); o = vec4(c * uF.w / uExposure * a, a * 0.55); }`;
const EV = /* glsl */ `uniform vec4 uAt; out vec2 vU; void main(){ vU = position.xy; vec3 p = vec3(uAt.x, uAt.y - 0.03, uAt.z) + vec3(position.x, 0.0, position.y) * 0.44 * uAt.w; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position.z -= 0.004; }`;
const EF = /* glsl */ `
precision highp float; in vec2 vU; out vec4 o; uniform vec4 uF; uniform sampler2D uNoise; uniform float uTime; uniform float uExposure; uniform vec3 uAmbUp;
void main(){ float r = length(vU); if (r > 1.0) discard; float n = texture(uNoise, vU * 0.33).g, n2 = texture(uNoise, vU * 0.9 + 0.3).r, g = smoothstep(0.42, 0.72, n * 0.55 + n2 * 0.45 + 0.22 * uF.y - r * 0.28) * (0.65 + 0.35 * sin(uTime * 2.3 + n * 21.0)) * smoothstep(0.0, 0.25, uF.y); float a = smoothstep(1.0, 0.72, r + (n - 0.5) * 0.4); o = vec4(vec3(0.030, 0.026, 0.024) * uAmbUp / 3.14159 * a + vec3(1.0, 0.20, 0.025) * g * uF.w * 0.75 / uExposure * a, a); }`;
let QUAD = null, DISC = null;
// one burning place. s: size; lit 0..1
export class Flame {
  constructor(E) {
    this.E = E; if (!QUAD) { const p = [], i = []; for (let k = 0; k < 3; k++) { const b = p.length / 3; p.push(-1, 0, k, 1, 0, k, 1, 1, k, -1, 1, k); i.push(b, b + 1, b + 2, b, b + 2, b + 3); } QUAD = new THREE.BufferGeometry(); QUAD.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); QUAD.setIndex(i); DISC = new THREE.BufferGeometry(); DISC.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); DISC.setIndex([0, 2, 1, 0, 3, 2]); }
    this.at = { value: new THREE.Vector4(0, 0, 0, 1) }; this.f = { value: new THREE.Vector4(1, 1, 0, 1) }; const U = { ...E.U, uAt: this.at, uF: this.f };
    this.m1 = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FV, fragmentShader: FF, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.m2 = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: EV, fragmentShader: EF, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.a = new THREE.Mesh(QUAD, this.m1); this.b = new THREE.Mesh(DISC, this.m2); this.a.renderOrder = 66; this.b.renderOrder = 9; for (const m of [this.a, this.b]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.layers.set(LAYER.NOMIRROR); E.scene.add(m); }
  }
  // x y z relative to the origin; lit 0..1; wind: how far the flames lean
  set(x, y, z, size, lit, wind, power) { this.at.value.set(x, y, z, size); this.f.value.set(0.35 + 0.65 * lit, cl(lit * 1.6, 0, 1), wind, power); this.a.visible = lit > 0.02; this.b.visible = true; }
  hide() { this.a.visible = this.b.visible = false; }
  dispose() { for (const m of [this.a, this.b]) this.E.scene.remove(m); this.m1.dispose(); this.m2.dispose(); }
}
