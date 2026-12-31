// Birds: a shaped body for standing and swimming, and a flat, bulged one with beating wings for the air.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { shared, wear } from './share.js';
import { LAYER } from './engine.js';
import { buffer, loadTexture } from './assets.js';

const LIGHT = /* glsl */ `
  vec3 v = normalize(uCam - vP); if (dot(N, v) < 0.0) N = -N; float nl = dot(N, uSun), sh = sunShadow(vP, N);
  float wrap = clamp((nl + 0.25) / 1.25, 0.0, 1.0); vec3 am = ambient(N) * 0.95 + uAmbSide * 0.2 * max(dot(N, v), 0.0); am = mix(am, vec3(dot(am, vec3(0.3, 0.59, 0.11))), 0.5); float gl = dot(alb, vec3(0.3, 0.59, 0.11)); alb = max(mix(vec3(gl), alb, 1.18), vec3(0.0)); vec3 col = alb * (uSunCol * wrap * sh + am) / PI + uSunCol * sh * pow(max(dot(N, normalize(v + uSun)), 0.0), 24.0) * 0.012;
  if (uThermal > 0.5) { outColor = vec4(thermal(alb, uHeat), 1.0); return; } outColor = vec4(haze(col, vP), 1.0); }`;
const SV = /* glsl */ `
in vec4 aN; in vec4 aC; in vec4 aB; uniform float uQ; uniform vec4 uUv; uniform vec4 uHead; uniform vec4 uNod;
out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vT; out float vNx; out float vY;
void main(){ vec3 p = position * uQ, n = aN.xyz / 127.0; vC = aC / 255.0; vT = vec2(p.z * uUv.x + uUv.y, p.y * uUv.z + uUv.w); vNx = n.x; vY = p.y;
  float h = aB.x / 255.0; vec3 q = p - uHead.xyz; float c = cos(uNod.x * h), s = sin(uNod.x * h); q.yz = vec2(c * q.y - s * q.z, s * q.y + c * q.z); float c2 = cos(uNod.y * h), s2 = sin(uNod.y * h); q.xz = vec2(c2 * q.x + s2 * q.z, -s2 * q.x + c2 * q.z); p = q + uHead.xyz;
  vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }`;
const SF = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vT; in float vNx; in float vY; out vec4 outColor;
${COMMON}
${SHADOW}
uniform sampler2D uTex; uniform float uHeat; uniform float uFloat;
void main(){ if (vY < uFloat) discard; vec3 N = normalize(vN); vec3 alb = mix(vC.rgb * vC.rgb, texture(uTex, vT).rgb, smoothstep(0.2, 0.6, abs(vNx)));
${LIGHT}`;
// flying: x along the wing (-1..1), z from tail to beak
const FV = /* glsl */ `
uniform vec4 uF; uniform vec4 uG; uniform sampler2D uTex; in float aS; out vec3 vP; out vec3 vN; out vec2 vT; out float vS;
void main(){ vec3 p = position; vT = uv; vS = aS; float a = abs(p.x), w0 = uG.x, k = max(0.0, a - w0), L = max(1e-3, uF.x - w0);
  float ph = uF.y, bend = sin(ph) * uF.z, tip = sin(ph - 0.9) * uF.z * 0.9 + uF.w; float t = k / L, y1 = min(t, 0.45) * L, y2 = max(t - 0.45, 0.0) * L; float ang = bend + uF.w * 0.5;
  if (abs(aS) > 1.5) a = 0.0; float sx = sign(p.x); float cx = w0 + cos(ang) * y1 + cos(ang + tip * 0.7) * y2, cy = sin(ang) * y1 + sin(ang + tip * 0.7) * y2; if (a > w0) { p.x = sx * cx; p.y += cy; p.z -= (max(0.0, -cos(ph)) * 0.22 * step(0.01, uF.z) + uG.y) * k; }
  vec3 n = normalize(vec3(-sx * sin(ang + (t > 0.45 ? tip * 0.7 : 0.0)) * step(w0, a), 1.0, 0.0)) * aS; n = normalize(mix(n, normal, step(a, w0) * step(1.5, abs(aS))));
  vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FF = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec2 vT; in float vS; out vec4 outColor;
${COMMON}
${SHADOW}
uniform sampler2D uTex; uniform float uHeat; uniform vec3 uUnder;
void main(){ vec4 t = texture(uTex, vT); if (t.a < 0.45 && abs(vS) < 1.1) discard; vec3 N = normalize(vN), alb = t.rgb; if (vS < 0.0) alb = mix(vec3(dot(alb, vec3(0.33))), alb, 0.45) * uUnder + 0.03;
${LIGHT}`;
const FS = 'precision mediump float; in vec2 vT; in float vS; uniform sampler2D uTex; out vec4 o; void main(){ if (abs(vS) < 1.1 && texture(uTex, vT).a < 0.45) discard; o = vec4(1.0); }';

export class BirdKit {
  static pool = new Map(); // read once, shared by all hunts
  static load(id, base = '') { let p = BirdKit.pool.get(id); if (!p) { p = BirdKit.read(id, base); BirdKit.pool.set(id, p); p.catch(() => BirdKit.pool.delete(id)); } return p; }
  static async read(id, base) {
    const [b, tex, fly] = await Promise.all([buffer(base + `assets/animals/${id}.json`), loadTexture(base + `assets/animals/${id}.webp`, { srgb: true, aniso: 2 }), loadTexture(base + `assets/animals/${id}_f.webp`, { srgb: true, aniso: 2 })]);
    const n = new DataView(b).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))); return new BirdKit(id, head, b, 8 + n, tex, fly);
  }
  constructor(id, head, b, off, tex, fly) {
    this.id = id; this.head = head; this.tex = tex; this.fly = fly;
    this.lod = ['lod0', 'lod1'].map((k) => { const h = head[k], raw = b.slice(off + h.vo, off + h.vo + h.v * 24), i16 = new THREE.InterleavedBuffer(new Int16Array(raw), 12), i8 = new THREE.InterleavedBuffer(new Int8Array(raw), 24), u8 = new THREE.InterleavedBuffer(new Uint8Array(raw), 24), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.InterleavedBufferAttribute(i16, 3, 0)); g.setAttribute('aN', new THREE.InterleavedBufferAttribute(i8, 4, 8)); g.setAttribute('aC', new THREE.InterleavedBufferAttribute(u8, 4, 12)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(u8, 4, 16)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(off + h.io, off + h.io + h.i * 2)), 1)); return { g, q: h.q }; });
    // in flight: a round body lofted along the outline seen from above, and two thin wings hinged to it
    const f = head.fly, W = f.span / 2, L = f.len, P = [], N = [], U = [], S = [], I = [], K = f.prof.length, sg = 14, [r0, r1] = f.rows, ss = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
    const V = (x, y, z, n, s, u = x) => { const l = Math.hypot(...n) || 1; P.push(x, y, z); N.push(n[0] / l, n[1] / l, n[2] / l); U.push(u / W * 0.90 * 0.5 + 0.5, 0.5 - z / L); S.push(s); return P.length / 3 - 1; };
    const wd = (k) => (k < 0 || k >= K ? 0 : f.prof[k]), th = (k) => { const v = (k + 0.5) / K, w = wd(k), b = Math.min(w * 0.96, f.thick), t = (v - r1) / Math.max(0.05, 1 - r1); return b + (Math.min(b, 0.007) - b) * ss(t / 0.7); };
    const slim = (k) => 1 - (id === 'sulun' ? 0.58 : 0.46) * ss(((k + 0.5) / K - r1 + 0.03) / 0.15); // the outline comes from a spread skin: in the air the tail is closed
    let prev = null; for (let k = -1; k <= K; k++) { const z = (0.5 - (Math.min(K, Math.max(0, k + 0.5)) / K)) * L, w = wd(k), h = w ? th(k) : 0, dz = (wd(k + 1) - wd(k - 1)) / (2 * L / K), row = []; for (let j = 0; j <= sg; j++) { const a = (j / sg) * 6.28319, c = Math.cos(a), d = Math.sin(a), y = d * h * (d > 0 ? 0.82 : 1); row.push(V(c * w * slim(k), y, z, [c * Math.max(h, 0.004), d * Math.max(w * slim(k), 0.004), dz * 0.02], d >= -0.05 ? 2 : -2, c * w)); } if (prev) for (let j = 0; j < sg; j++) I.push(prev[j], row[j], prev[j + 1], prev[j + 1], row[j], row[j + 1]); prev = row; }
    const nx = 13, nz = 9, a0 = f.body * 0.5, z0 = Math.max(0, r0 - 0.02), z1 = Math.min(1, r1 + 0.02);
    for (const s of [1, -1]) for (const q of [1, -1]) { const o = P.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = q * (a0 + (W - a0) * (i / nx)), v = z0 + (z1 - z0) * (j / nz); V(x, 0.01, (0.5 - v) * L, [0, s, 0], s); U[U.length - 2] = x / W * 0.5 + 0.5; }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i, b2 = a + 1, c = a + nx + 1, d = c + 1; s * q > 0 ? I.push(a, c, b2, b2, c, d) : I.push(a, b2, c, b2, d, c); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); this.wing = g;
  }
}

export class Bird {
  constructor(engine, kit, sp, a) {
    this.E = engine; this.kit = kit; this.sp = sp; this.scale = a.scale; this.node = new THREE.Group(); this.node.rotation.order = 'YXZ'; this.node.scale.setScalar(a.scale); this.a = a;
    const v4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w), H = kit.head;
    this.u = { uTex: { value: kit.tex }, uUv: { value: v4(...H.uv) }, uHead: { value: v4(...H.neck, 0) }, uNod: { value: v4() }, uHeat: { value: 0.95 }, uFloat: { value: -9 } };
    this.fu = { uTex: { value: kit.fly }, uF: { value: v4(H.fly.span / 2, 0, 0.6, 0) }, uG: { value: v4(H.fly.body * 0.9, H.fly.sweep || 0, 0, 0) }, uHeat: this.u.uHeat, uUnder: { value: new THREE.Vector3(...(H.fly.under || [0.9, 0.86, 0.8])) } };
    const mk = (g, name, v, f, u, o) => { const m = wear(new THREE.Mesh(g), shared(engine, name, () => { const q = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...engine.U, ...u } }); Object.assign(q, o); return q; }), u); m.frustumCulled = false; m.renderOrder = 4; this.node.add(m); return m; }, cast = (m) => { m.renderOrder = 0; m.layers.set(LAYER.SHADOW); return m; };
    this.m = kit.lod.map((l) => mk(l.g, 'bird', SV, SF, { ...this.u, uQ: { value: l.q } })); this.w = mk(kit.wing, 'wing', FV, FF, this.fu, { side: THREE.FrontSide });
    this.ws = cast(mk(kit.wing, 'wingcast', FV, FS, this.fu, { side: THREE.DoubleSide, colorWrite: false }));
    this.ss = cast(mk(kit.lod[1].g, 'birdcast', SV, 'precision mediump float; out vec4 o; void main(){ o = vec4(1.0); }', { ...this.u, uQ: { value: kit.lod[1].q } }, { colorWrite: false }));
    this.k = Math.random() * 6; engine.scene.add(this.node);
  }
  pose(dt, a, time) {
    const n = this.node, fly = a.state === 'fly' || (a.state === 'dying' && a.alt > 0.05), near = a.eff < 26; this.m[0].visible = !fly && near; this.m[1].visible = !fly && !near; this.w.visible = this.ws.visible = fly; this.ss.visible = !fly; this.k += dt;
    if (fly) {
      const F = this.fu.uF.value, sp = this.sp, rate = sp.id === 'kaz' ? 4.6 : sp.id === 'ordek' ? 8.5 : 9.5, glide = sp.id === 'sulun' ? (Math.sin(this.k * 0.9) > 0.55 && a.t < -2 ? 1 : 0) : a.goal && a.alt < 7 ? 1 : 0, dead = a.state === 'dying'; this.g = (this.g || 0) + ((glide || dead ? 1 : 0) - (this.g || 0)) * Math.min(1, dt * 5);
      F.y += dt * rate * 6.283 * (1 - this.g * 0.96) * (a.vy > 2 ? 1.25 : 1); F.z = (sp.id === 'kaz' ? 0.62 : 0.72) * (1 - this.g); F.w = this.g * (dead ? 0.75 : -0.12) + 0.08; const p = Math.atan2(a.vy, Math.max(3, a.speed)); n.rotation.set(-p * 0.8 + (dead ? this.k * 3 : 0), a.yaw, (a.bank || 0) + (dead ? Math.sin(this.k * 5) * 1.2 : 0)); return;
    }
    const lying = a.state === 'dying' || a.state === 'dead', q = this.kit.head; this.u.uFloat.value = a.onWater && !lying ? q.float : -9; const bob = a.onWater ? Math.sin(time * 1.6 + a.seed * 9) * 0.012 : 0; n.position.y += a.onWater ? -q.float * n.scale.x + bob : 0; if (lying) n.position.y += q.head * 0.18 * n.scale.x;
    const peck = a.peck && !a.onWater && a.state === 'graze' && a.aware < 0.28 && a.speed < 0.1; const N = this.u.uNod.value, want = lying ? 0.5 : peck ? 1.15 + Math.sin(this.k * 7) * 0.35 : a.aware > 0.28 ? -0.12 : Math.sin(this.k * 1.3) * 0.08 + (a.speed > 0.1 ? Math.sin(this.k * 9) * 0.10 : 0); N.x += (want - N.x) * Math.min(1, dt * 8); N.y += ((lying ? 0 : Math.sin(this.k * 0.7 + a.seed * 5) * 0.5) - N.y) * Math.min(1, dt * 3);
    n.rotation.set(0, a.yaw, lying ? 1.45 * a.roll : Math.sin(this.k * 8) * 0.04 * Math.min(1, a.speed * 2));
  }
  // limp in the mouth of a dog: the head hangs down, the wings stay closed
  hang(dt) { this.k += dt; const near = this.a.eff < 26, N = this.u.uNod.value; this.m[0].visible = near; this.m[1].visible = !near; this.w.visible = this.ws.visible = false; this.ss.visible = true; this.u.uFloat.value = -9; N.x += (({ kaz: 1.7, ordek: 1.3 }[this.sp.id] || 0.95) + Math.sin(this.k * 5) * 0.06 - N.x) * Math.min(1, dt * 9); N.y += (0.12 - N.y) * Math.min(1, dt * 6); }
  // simple body shape for bullets: a ball around the body, wider in flight
  cast(a, b) { const c = this.node.position, h = this.kit.head, z0 = this.node.scale.x, r = (this.w.visible ? h.head * 0.30 : h.head * 0.36) * z0, y = c.y + (this.w.visible ? 0 : h.head * 0.42 * z0), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]; const t = Math.max(0, Math.min(1, ((c.x - a[0]) * d[0] + (y - a[1]) * d[1] + (c.z - a[2]) * d[2]) / L)), x = a[0] + d[0] * t, yy = a[1] + d[1] * t, z = a[2] + d[2] * t; return Math.hypot(x - c.x, yy - y, z - c.z) < r ? { t, point: [x, yy, z], organs: {}, legHit: -1, through: r } : null; }
  detail() {} show(v) { this.node.visible = v; } wound() {}
  dispose() { this.E.scene.remove(this.node); }
}
