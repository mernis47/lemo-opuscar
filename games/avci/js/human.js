// A friend in the field: a hunter in an orange vest who walks, runs, kneels, lies down, aims, shoots and shouts, with their own rifle in the hands.
// One skinned body; every frame its limbs are set anew from where the feet stand and where the rifle is held.
import * as THREE from '../lib/three.module.js';
import { stroke } from './arms.js';
import { COMMON, SHADOW } from './glsl.js';
import { LAYER } from './engine.js';
import { BONES } from './rig.js';
import { Hide, SKIN, SHV, SHF, UNDER_V, UNDER_F, FLAT } from './beast.js';
import { buildGun, Kit, MAT, TABLE } from './gunmodel.js';
import { GUN } from './guns.js';

const TAU = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), lp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// small vectors and 3x3 matrices (row by row) out of one ring, so nothing is thrown away while the game runs
const RING = Array.from({ length: 900 }, () => new Float64Array(9)); let ri = 0;
const N9 = () => RING[(ri = (ri + 1) % 900)], v = (x, y, z) => { const o = N9(); o[0] = x; o[1] = y; o[2] = z; return o; };
const add = (a, b, k = 1) => v(a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k), sub = (a, b) => v(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mix = (a, b, t) => v(lp(a[0], b[0], t), lp(a[1], b[1], t), lp(a[2], b[2], t));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => v(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]), size = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = size(a) || 1; return v(a[0] / l, a[1] / l, a[2] / l); };
const mul = (a, b) => { const o = N9(); for (let r = 0; r < 9; r += 3) for (let c = 0; c < 3; c++) o[r + c] = a[r] * b[c] + a[r + 1] * b[3 + c] + a[r + 2] * b[6 + c]; return o; }, app = (m, p) => v(m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]);
const tr = (m) => { const o = N9(); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = m[c * 3 + r]; return o; };
// turned by y (to the left), then x (leaning forward), then z (tilting to the right)
const turn = (y, x, z) => { const a = Math.cos(y), b = Math.sin(y), c = Math.cos(x), d = Math.sin(x), e = Math.cos(z), f = Math.sin(z), o = N9(); o[0] = a * e + b * d * f; o[1] = -a * f + b * d * e; o[2] = b * c; o[3] = c * f; o[4] = c * e; o[5] = -d; o[6] = -b * e + a * d * f; o[7] = b * f + a * d * e; o[8] = a * c; return o; };
// axes [side, along d, toward p]
const frame = (d, p) => { const Y = unit(d); let X = cross(Y, p); if (size(X) < 1e-3) X = cross(Y, v(0.2, 0.3, 0.9)); X = unit(X); const Z = cross(X, Y), o = N9(); o[0] = X[0]; o[1] = Y[0]; o[2] = Z[0]; o[3] = X[1]; o[4] = Y[1]; o[5] = Z[1]; o[6] = X[2]; o[7] = Y[2]; o[8] = Z[2]; return o; };
// a bent limb from A to T with the joint pushed toward p: [joint, end, push]
const bend = (A, T, a, b, p) => { const D = sub(T, A), d = cl(size(D), Math.abs(a - b) + 0.02, (a + b) * 0.998), n = unit(D), c = (a * a + d * d - b * b) / (2 * a * d), s = Math.sqrt(Math.max(0, 1 - c * c)); let E = add(p, n, -dot(p, n)); if (size(E) < 1e-3) E = add(v(0.1, -1, 0.2), n, -dot(v(0.1, -1, 0.2), n)); E = unit(E); return [add(add(A, n, a * c), E, a * s), add(A, n, d), E]; };

const VERT = /* glsl */ `
in vec4 aN; in vec4 aC;
${SKIN}
uniform float uQ; uniform vec4 uUv; out vec3 vP; out vec3 vN; out vec3 vR; out vec3 vRn; out vec4 vC; out vec2 vT;
void main(){ vec3 p = position * uQ, n = aN.xyz / 127.0; vR = p; vRn = n; vC = aC / 255.0; vT = vec2(p.x * uUv.x + uUv.y, p.y * uUv.z + uUv.w); skin(p, n); vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }`;
export const LIT = /* glsl */ `
uniform float uClear; uniform float uWetB;
vec3 lit(vec3 alb, vec3 N, vec3 v, float shine, float rough){
  float nl = dot(N, uSun), sh = sunShadow(vP, N), wrap = clamp((nl + 0.14) / 1.14, 0.0, 1.0); vec3 h = normalize(v + uSun);
  vec3 am = ambient(N) * (0.62 + 0.38 * smoothstep(-0.9, 0.4, N.y)) + uAmbSide * 0.16 * max(dot(N, v), 0.0);
  return alb * (1.0 - 0.3 * uWetB) * (uSunCol * wrap * sh + am) / PI + (uSunCol * sh * step(0.0, nl) * pow(max(dot(N, h), 0.0), rough) + skyLut(reflect(-v, N)) * 0.35) * (shine + 0.03 * uWetB);
}
vec3 air(vec3 c){ return mix(haze(c, vP), c, uClear * exp(-uFog.z * 400.0)); }`;
const FRAG = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vR; in vec3 vRn; in vec4 vC; in vec2 vT; out vec4 outColor;
${COMMON}
${SHADOW}
uniform sampler2D uTex; uniform vec4 uSnowB;
${LIT}
void main(){
  vec3 N = normalize(vN), rn = normalize(vRn), v = normalize(uCam - vP);
  // the picture is seen from the front (left half) and from behind (right half); the sides take the colour of the shape itself
  vec3 tex = texture(uTex, vec2(clamp(vT.x, 0.004, 0.996) * 0.5 + (rn.z < 0.0 ? 0.5 : 0.0), vT.y)).rgb, alb = mix(vC.rgb * vC.rgb, tex, smoothstep(0.16, 0.5, abs(rn.z)));
  float n = texture(uNoise, vR.xy * 7.0 + vR.z * 3.7).g, f = texture(uNoise, vR.zy * 31.0 + vR.x * 23.0).b; alb *= (0.86 + 0.28 * n) * (0.90 + 0.2 * f);
  float hot = smoothstep(0.18, 0.55, alb.r - alb.b * 3.0) * smoothstep(1.7, 2.6, alb.r / max(alb.g, 0.01)); alb *= 1.0 + 0.35 * hot; // the vest is there to be seen
  alb = mix(alb, vec3(0.8, 0.84, 0.9), uSnowB.x * smoothstep(0.55, 0.95, N.y + n * 0.3 - 0.1));
  if (uThermal > 0.5) { outColor = vec4(thermal(alb, mix(0.42, 0.95, vC.a) * (0.72 + 0.28 * max(dot(N, v), 0.0))), 1.0); return; }
  outColor = vec4(air(lit(alb, N, v, 0.010, 18.0)), 1.0);
}`;
const GV = /* glsl */ `
in float aM; out vec3 vP; out vec3 vN; out vec3 vR; flat out float vM; void main(){ vR = position; vM = aM; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const GF = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vR; flat in float vM; out vec4 outColor;
${COMMON}
${SHADOW}
uniform vec4 uTab[16];
${LIT}
void main(){ vec4 A = uTab[int(vM + 0.5)]; vec3 N = normalize(vN), v = normalize(uCam - vP); if (dot(N, v) < 0.0) N = -N; float n = texture(uNoise, vR.xy * vec2(3.0, 21.0) + vR.z * 5.0).g;
  vec3 alb = A.rgb * (0.7 + 0.6 * n) + 0.012; if (uThermal > 0.5) { outColor = vec4(thermal(alb, 0.12), 1.0); return; } outColor = vec4(air(lit(alb, N, v, mix(0.02, 0.16, A.a), 42.0)), 1.0); }`;
const GSV = 'void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }';

let glasses = null; // the hunting glasses held to the eyes
const spy = () => { if (!glasses) { const K = new Kit(); for (const z of [-0.034, 0.034]) { K.cyl(-0.045, 0.03, 0.018, 0.020, MAT.POLY, { z }); K.cyl(0.03, 0.085, 0.022, 0.027, MAT.POLY, { z }); K.cyl(0.0851, 0.0856, 0.023, 0.023, MAT.GLASS, { z }); } K.box(-0.02, 0.04, -0.010, 0.012, 0.022, 0.022, MAT.POLY); glasses = K.geometry(); } return glasses; };

export class Human {
  static ready = false;
  static load(base = '') { if (!Human.job) Human.job = Hide.load('hunter', base).then((h) => { Human.hide = h; Human.rest(h.j); Human.ready = true; }).catch((e) => { console.warn('avcı gövdesi yüklenemedi', e); Human.job = null; }); return Human.job; }
  // the body as it was made: joints, lengths and the axes of every part
  static rest(j) {
    const keep = (m) => Float64Array.from(m), far = (a, b) => size(sub(a, b)), F = v(0, 0, 1), B = v(0, 0, -1), J = [j.pel, j.spi, j.che, j.nec, j.hea]; for (const s of [0, 1]) J.push(j.sh[s], j.el[s], j.wr[s]); for (const s of [0, 1]) J.push(j.hp[s], j.kn[s], j.an[s]);
    Human.J = J; Human.eyeAt = keep(sub(j.eye, j.hea)); Human.L = { arm: far(j.sh[0], j.el[0]), fore: far(j.el[0], j.wr[0]), hand: far(j.wr[0], j.ha[0]), thigh: far(j.hp[0], j.kn[0]), shin: far(j.kn[0], j.an[0]), an: j.an[0][1], hip: j.pel[1] };
    Human.M = { arm: [0, 1].map((s) => keep(tr(frame(sub(j.el[s], j.sh[s]), B)))), fore: [0, 1].map((s) => keep(tr(frame(sub(j.wr[s], j.el[s]), B)))), hand: [0, 1].map((s) => keep(tr(frame(sub(j.ha[s], j.wr[s]), F)))), thigh: [0, 1].map((s) => keep(tr(frame(sub(j.kn[s], j.hp[s]), F)))), shin: [0, 1].map((s) => keep(tr(frame(sub(j.an[s], j.kn[s]), F)))), foot: keep(tr(frame(F, v(0, 1, 0)))) };
  }

  constructor(engine) {
    this.E = engine; const h = this.hide = Human.hide, v4 = () => new THREE.Vector4(); this.node = new THREE.Group(); this.node.rotation.order = 'YXZ'; this.bones = Array.from({ length: BONES * 3 }, v4); const all = { uClear: { value: 0 }, uWetB: { value: 0 } };
    this.u = { ...all, uB: { value: this.bones }, uUv: { value: v4().fromArray(h.head.uv) }, uTex: { value: h.tex }, uSnowB: { value: v4() } }; const add3 = (m, layer) => { m.frustumCulled = false; if (layer !== undefined) m.layers.set(layer); this.node.add(m); return m; };
    this.m = h.lod.map((l, i) => { const m = add3(new THREE.Mesh(l.g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...engine.U, ...this.u, uQ: { value: l.q } } }))); m.renderOrder = 4; m.visible = !i; return m; });
    const dark = (vs, u) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: SHF, uniforms: u }); m.colorWrite = false; m.side = THREE.DoubleSide; return m; }; add3(new THREE.Mesh(h.lod[1].g, dark(SHV, { uB: this.u.uB, uQ: { value: h.lod[1].q } })), LAYER.SHADOW);
    this.under = add3(new THREE.Mesh(FLAT, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: UNDER_V, fragmentShader: UNDER_F, uniforms: { ...engine.U, uSz: { value: new THREE.Vector2(0.42, 0.42) } }, transparent: true, depthWrite: false })), LAYER.NOMIRROR); this.under.renderOrder = 7;
    this.gm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GV, fragmentShader: GF, uniforms: { ...engine.U, ...all, uTab: { value: Array.from({ length: 16 }, (_, i) => new THREE.Vector4(...(TABLE[i] || TABLE[0]).slice(0, 4))) } } }); this.gd = dark(GSV, {}); this.gun = new THREE.Group(); this.gun.matrixAutoUpdate = false; this.node.add(this.gun);
    this.spy = add3(new THREE.Mesh(spy(), this.gm)); this.spy.matrixAutoUpdate = false; this.spy.visible = false; this.s = { c: 0, p: 0, a: 0, b: 0, r: 0, v: 0, mv: 0, ph: 0, w: 0, wp: 0, dx: 0, dz: 1, yaw: null, sh: 0, y: 0, l: [0, 0] }; this.t = Math.random() * 9; this.shotT = 9; this.shoutT = 9; this.acc = 0; this.n = 0; engine.scene.add(this.node);
  }
  // the friend's own rifle
  arm(id, supp) {
    const k = id + (supp ? '+' : ''); if (this.gk === k) return; this.gk = k; const g = GUN[id] || GUN.mosin, { geo, info } = buildGun(g, { scope: g.id === 'mosin' ? 'pu' : 's39', supp }); for (const m of [...this.gun.children]) { this.gun.remove(m); m.geometry.dispose(); }
    const a = new THREE.Mesh(geo, this.gm), b = new THREE.Mesh(geo, this.gd); a.frustumCulled = b.frustumCulled = false; a.renderOrder = 4; b.layers.set(LAYER.SHADOW); this.gun.add(a, b); this.gi = { butt: Math.min(-0.2, info.butt ?? geo.boundingBox.min.x), hold: Math.min((info.c || 0.2) + Math.min(g.brl / 1000 * 0.26, 0.17), 0.42), eye: info.eye, sx: info.scopeX, end: info.muzzle };
  }
  shot(yaw, pitch, supp, fx) {
    this.shotT = 0; const g = this.gun.matrix.elements, q = this.node, d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); if (!this.gi || !fx || !q.visible) return; const p = new THREE.Vector3(this.gi.end, 0, 0).applyMatrix4(this.gun.matrix); void g; q.updateMatrix(); p.applyMatrix4(q.matrix); fx.flash([p.x + fx.W.origin.x, p.y, p.z + fx.W.origin.z], [d.x, d.y, d.z], 1.25, supp);
  }
  shout() { this.shoutT = 0; }
  show(on) { this.node.visible = on; }

  update(dt, m, W, H) {
    const q = m.n, S = this.s, O = W.origin, e = H.eye, far = Math.hypot(m.x - (e?.x ?? m.x), m.z - (e?.z ?? m.z)), eff = far / Math.max(1, (H.m || 1) * 1.02); this.show(true); this.t += dt; this.shotT += dt; this.shoutT += dt; this.arm(q.gun, !!(q.f & 128)); const near = eff < 42; this.m[0].visible = near; this.m[1].visible = !near; this.gun.visible = eff < 260;
    this.u.uClear.value = 0.4 * cl((far - 30) / 90, 0, 1); this.u.uSnowB.value.x = W.S.id === 'winter' && W.weather.id === 'kar' ? 0.5 : 0; this.u.uWetB.value = W.S.id !== 'winter' ? cl(W.weather.now?.rain || 0, 0, 1) : 0;
    const go = (k, to, rate) => { S[k] += (to - S[k]) * (1 - Math.exp(-dt * rate)); if (Math.abs(to - S[k]) < 0.002) S[k] = to; }, st = q.f & 64 ? 2 : m.stance, jump = m.jump || S.yaw === null; if (jump) { m.jump = false; S.c = st === 1 ? 1 : 0; S.p = st === 2 ? 1 : 0; S.w = m.swim ? 1 : 0; S.yaw = m.yaw; S.y = m.y; S.l[0] = S.l[1] = 0; }
    const sp = m.on ? m.H.speed : 0, spin = ((m.yaw - S.yaw) / Math.max(dt, 0.004)); S.yaw = m.yaw; go('c', st === 1 ? 1 : 0, 7); go('p', st === 2 ? 1 : 0, 4.5); go('a', (q.f & 4 && !(q.f & 32)) || this.shotT < 0.5 ? 1 : 0, 9); go('b', q.f & 8 ? 1 : 0, 9); go('r', q.f & 16 && sp > 3 ? 1 : 0, 6); go('v', sp, 9); go('mv', cl(Math.max(sp / 1.1, st === 2 ? 0 : cl(Math.abs(spin) - 0.6, 0, 1) * 0.35), 0, 1), 8); go('sh', this.shoutT < 1.25 ? 1 : 0, 11); go('y', m.y, 14); go('w', m.swim ? 1 : 0, 4); S.wp = (S.wp + dt * (0.22 + S.v * 0.247)) % 1;
    if (sp > 0.15) { const c = Math.cos(m.yaw), s = Math.sin(m.yaw), vs = q.vx * c - q.vz * s, vf = q.vx * s + q.vz * c, l = Math.hypot(vs, vf) || 1, k = 1 - Math.exp(-dt * 9); S.dx += (vs / l - S.dx) * k; S.dz += (vf / l - S.dz) * k; }
    const step = this.step = lp(0.78, 0.55, S.c) + S.v * lp(0.38, 0.34, S.r); S.ph = (S.ph + dt * Math.max(S.v / step, S.mv > 0.05 && S.v < 0.3 ? 0.9 : 0)) % 1;
    // the ground under both feet, and the slope under a lying body
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw), at = (x, z) => W.heightAt(m.x + x * c + z * s, m.z - x * s + z * c); const n = this.node; if (S.p > 0.01) { this.sl = Math.atan2(at(0, 0.1) - at(0, -1.4), 1.5) * S.p; this.ro = Math.atan2(at(0.4, -0.5) - at(-0.4, -0.5), 0.8) * S.p; } else this.sl = this.ro = 0;
    n.position.set(m.x - O.x, Math.max(S.y, W.heightAt(m.x, m.z) - 0.05), m.z - O.z); n.rotation.set(-this.sl, m.yaw, this.ro); this.acc += dt; this.n++; const every = eff < 130 ? 1 : eff < 260 ? 2 : 4; if (this.n % every && !jump) return; this.pose(Math.min(0.12, this.acc), m, near ? (x, z) => at(x, z) - n.position.y : null); this.acc = 0;
  }

  pose(dt, m, ground) {
    const S = this.s, J = Human.J, L = Human.L, M = Human.M, q = m.n, T = this.t, P = S.p, C = S.c * (1 - P), still = 1 - S.mv, kneel = C * still, run = S.r, mv = S.mv * (1 - P), aim = S.a * (1 - S.b), b = this.bones, set = (i, R, p) => { const h = J[i], o = app(R, h); for (let r = 0; r < 3; r++) b[i * 3 + r].set(R[r * 3], R[r * 3 + 1], R[r * 3 + 2], p[r] - o[r]); };
    const w = S.ph * TAU, kick = this.shotT < 0.7 ? Math.exp(-this.shotT * 9) * Math.min(1, this.shotT * 45) : 0, pitch = cl(q.pitch === undefined ? 0 : m.pitch, -1.2, 1.2) + this.slope();
    // ---- trunk
    const blade = aim * (1 - P) * 0.55, hy = lp(lp(L.hip - 0.012, L.hip - 0.085 - run * 0.02, mv), lp(0.40, 0.66, S.mv), C), lean = lp(lp(0.02 + 0.05 * mv + 0.20 * run, lp(0.16, 0.46, S.mv), C), 1.5, P) + S.w * 0.92;
    const pel = v(Math.sin(w) * 0.018 * mv, lp(hy + Math.cos(w * 2) * mv * lp(0.016, 0.034, run), 0.165, P) + S.w * (0.27 + Math.sin(S.wp * TAU) * 0.025), lp(lp(0, -0.07 - 0.05 * S.mv, C), -0.88, P) - S.w * 0.46), py = -blade - Math.cos(w) * 0.10 * mv * S.dz, Rp = turn(py, lean, Math.sin(w) * 0.035 * mv);
    const breathe = Math.sin(T * 1.7) * 0.010, cy = -blade * 1.15 + Math.cos(w) * 0.13 * mv * S.dz, cx = lp(lean + 0.03 + 0.06 * aim - 0.05 * kick - 0.04 * S.sh + breathe + 0.05 * run + C * 0.08 - S.w * 0.12, 1.20 + breathe * 0.5, P), Rc = turn(cy, cx, 0), Rs = turn((py + cy) / 2, (lean + cx) / 2, 0);
    const spi = add(pel, app(Rp, sub(J[1], J[0]))), che = add(spi, app(Rs, sub(J[2], J[1]))), nec = add(che, app(Rc, sub(J[3], J[2]))), on = (p) => add(che, app(Rc, sub(p, J[2])));
    const sh = [on(J[5]), on(J[8])]; if (aim > 0.01) { sh[0] = add(sh[0], v(0, 0.02, 0.03), aim); sh[1] = add(sh[1], v(0.01, 0.03, 0.02), aim); }
    // ---- the rifle: across the chest, at the shoulder, on the back, or upright in one hand
    const g = this.gi, hold = v(lp(0.80, 0.64, S.mv) - run * 0.05, lp(0.20, 0.42, S.mv) + run * 0.16, 0.44), low = v(0.56, 0.14, 0.80); let d = unit(app(Rc, mix(hold, low, C))), G = on(v(-0.135, J[2][1] - 0.03 + 0.02 * run, 0.255)), up = v(0, 1, 0);
    const ad = v(0, Math.sin(pitch), Math.cos(pitch)), aG = add(add(sh[1], v(0.035, 0.085 - P * 0.02, 0.075)), ad, -g.butt), at = Math.max(aim, P * (1 - S.b)); if (at > 0) { const low2 = unit(v(0.05, Math.sin(pitch) - 0.02, 1)); d = unit(mix(d, P > 0.5 && aim < 0.5 ? low2 : ad, at)); G = mix(G, aG, at); }
    const sl = S.sh * (1 - at); if (sl > 0) { d = unit(mix(d, app(Rc, v(0.20, 0.93, 0.26)), sl)); G = mix(G, on(v(-0.235, J[2][1] - 0.10, 0.17)), sl); } const bk = Math.max(S.b, S.w); if (bk > 0) { d = unit(mix(d, app(Rc, v(-0.42, 0.90, 0.02)), bk)); G = mix(G, on(v(0.03, J[2][1] + 0.02, -0.215)), bk); up = mix(up, app(Rc, v(0, 0, -1)), bk); }
    if (kick) { d = unit(add(d, up, kick * 0.07)); G = add(G, d, -0.04 * kick); } const rt = unit(cross(d, up)); up = cross(rt, d); const e = this.gun.matrix.elements; e[0] = d[0]; e[1] = d[1]; e[2] = d[2]; e[3] = 0; e[4] = up[0]; e[5] = up[1]; e[6] = up[2]; e[7] = 0; e[8] = rt[0]; e[9] = rt[1]; e[10] = rt[2]; e[11] = 0; e[12] = G[0]; e[13] = G[1]; e[14] = G[2]; e[15] = 1; this.gun.matrixWorldNeedsUpdate = true;
    // ---- head: it looks where the friend looks; behind the scope the eye goes to the glass
    const look = v(0, Math.sin(pitch), Math.cos(pitch)), Rh = turn(cy * 0.12 * (1 - aim), -pitch * lp(0.75, 1, aim) - 0.10 * S.sh + 0.05 * (1 - aim), 0.16 * aim + Math.sin(T * 0.31) * 0.03 * still), hang = lp(0.35, 0.62, P); let hea = add(nec, app(turn(cy * 0.5, lp(cx, 0, hang), 0), sub(J[4], J[3]))); const eyeR = app(Rh, Human.eyeAt);
    if (aim > 0) hea = mix(hea, sub(add(add(G, d, (g.sx || -0.1) - 0.055), up, g.eye), eyeR), aim); const nd = sub(hea, nec), Rn = mul(frame(nd, app(Rh, v(0, 0, 1))), tr(frame(sub(J[4], J[3]), v(0, 0, 1))));
    // ---- arms
    const grip = add(add(G, d, -0.012), up, -0.058); let hold1 = g.hold; const reach = (L.arm + L.fore) * 0.985; const palmL = (x) => add(add(G, d, x), up, -0.052), hdL = unit(add(add(d, rt, 0.55), up, 0.30)), wrL = (x) => add(add(palmL(x), hdL, -0.082), up, -0.012); for (let k = 0; k < 7 && hold1 > 0.14 && size(sub(wrL(hold1), sh[0])) > reach; k++) hold1 -= 0.045;
    let tl = wrL(hold1), hl = hdL, thl = add(add(v(0, 0, 0), rt, -0.8), up, 0.6), el = mix(mix(v(0.65, -0.75, -0.25), v(0.25, -1, 0.05), aim), v(0.35, -1, 0.1), P), hr = unit(add(add(v(0, 0, 0), d, 0.72), up, -0.62)), tr1 = add(grip, hr, -0.082), thr = add(add(v(0, 0, 0), up, 0.8), d, 0.45), er = mix(mix(v(-0.7, -0.55, -0.45), v(-0.85, -0.6, -0.1), aim), v(-0.9, -0.5, 0), P);
    const face = add(hea, eyeR), side = app(Rh, v(1, 0, 0)), hup = app(Rh, v(0, 1, 0)); if (sl > 0) { const mo = add(add(add(hea, eyeR), hup, -0.085), look, 0.055); hl = unit(mix(hl, unit(add(add(v(0, 0, 0), hup, 0.7), side, -0.55)), sl)); tl = mix(tl, add(add(mo, side, 0.075), hl, -0.10), sl); thl = mix(thl, app(Rh, v(0, 0.2, -1)), sl); el = mix(el, v(0.9, -0.55, 0.1), sl); }
    this.spy.visible = S.b > 0.5; if (S.b > 0) { const mid = add(face, look, 0.062), up2 = cross(cross(look, v(0, 1, 0)), look), sd = unit(cross(up2, look)); for (const k of [1, -1]) { const h = unit(add(add(add(v(0, 0, 0), up2, 0.75), sd, -0.42 * k), look, 0.35)), t = add(add(add(mid, sd, 0.062 * k), up2, -0.012), h, -0.088), th = add(add(v(0, 0, 0), look, -0.8), up2, -0.3); if (k > 0) { hl = unit(mix(hl, h, S.b)); tl = mix(tl, t, S.b); thl = mix(thl, th, S.b); el = mix(el, v(0.75, -0.8, 0), S.b); } else { hr = unit(mix(hr, h, S.b)); tr1 = mix(tr1, t, S.b); thr = mix(thr, th, S.b); er = mix(er, v(-0.75, -0.8, 0), S.b); } }
      const x = this.spy.matrix.elements; x[0] = look[0]; x[1] = look[1]; x[2] = look[2]; x[4] = up2[0]; x[5] = up2[1]; x[6] = up2[2]; x[8] = -sd[0]; x[9] = -sd[1]; x[10] = -sd[2]; x[12] = mid[0]; x[13] = mid[1]; x[14] = mid[2]; this.spy.matrixWorldNeedsUpdate = true; }
    if (S.w > 0) for (const k of [1, -1]) { const u = S.wp, x = stroke(u, 0) * 1.05 + 0.03, y = 1.36 + (stroke(u, 1) + 0.205) * 1.1, z = 0.06 - stroke(u, 2) * 0.86, o = stroke(u, 3), h = unit(v(k * Math.sin(o), 0.02, Math.cos(o))), t = v(k * x, y, z); if (k > 0) { hl = unit(mix(hl, h, S.w)); tl = mix(tl, t, S.w); thl = mix(thl, v(-1, 0.2, 0), S.w); el = mix(el, v(0.8, 0.1, -0.3), S.w); } else { hr = unit(mix(hr, h, S.w)); tr1 = mix(tr1, t, S.w); thr = mix(thr, v(1, 0.2, 0), S.w); er = mix(er, v(-0.8, 0.1, -0.3), S.w); } }
    set(0, Rp, pel); set(1, Rs, spi); set(2, Rc, che); set(3, Rn, nec); set(4, Rh, hea);
    [[sh[0], tl, el, hl, thl], [sh[1], tr1, er, hr, thr]].forEach(([A, t, pole, hd, th], i) => { const [k, w2, E] = bend(A, t, L.arm, L.fore, pole), o = 5 + i * 3; set(o, mul(frame(sub(k, A), E), M.arm[i]), A); set(o + 1, mul(frame(sub(w2, k), E), M.fore[i]), k); set(o + 2, mul(frame(hd, th), M.hand[i]), w2); });
    // ---- legs
    const st = lp(0.55, 0.30, run), half = Math.min(this.step * st, 0.92); for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, u = (S.ph + (i ? 0.5 : 0)) % 1, A = add(pel, app(Rp, sub(J[11 + i * 3], J[0]))); let z, up1, pf; if (u < st) { const k = u / st; z = lp(0.42, -0.58, k) * half; up1 = 0.12 * ss(0.55, 1, k); pf = 0.28 * (1 - ss(0, 0.2, k)) - 0.85 * ss(0.55, 1, k); } else { const k = (u - st) / (1 - st); z = lp(-0.58, 0.42, k * k * (3 - 2 * k)) * half; up1 = 0.12 * (1 - k) + Math.sin(Math.PI * Math.pow(k, 0.85)) * lp(0.07, 0.30, run); pf = lp(-0.85 - run * 0.5, 0.28, ss(0.05, 0.85, k)); }
      // standing: feet apart, behind the rifle one foot forward; kneeling on the right knee; lying with the legs back
      const base = mix(v(s * 0.105, L.an, s * 0.02), v(i ? -0.15 : 0.10, L.an, i ? -0.17 : 0.20), aim * (1 - S.mv)), knl = i ? v(-0.125, 0.12, -0.23) : v(0.13, L.an, 0.27); let t = mix(base, knl, kneel); t = mix(t, v(s * 0.095 + S.dx * z, L.an + up1, S.dz * z + C * -0.02), mv); t = mix(t, v(s * (0.20 + 0.05 * Math.sin(w + i * 3)), 0.10, -1.68 + Math.max(0, Math.sin(w + i * Math.PI)) * 0.16 * S.mv), P);
      let toe = mix(v(s * 0.24 - (i ? aim * 0.75 : aim * 0.1) * still, 0, 1), i ? v(-0.05, -0.85, 0.5) : v(0.05, 0, 1), kneel), top = mix(v(0, 1, 0), i ? v(0, 0.5, 0.85) : v(0, 1, 0), kneel); const pk = pf * mv * (S.dz >= -0.2 ? 1 : -0.4); toe = add(toe, v(0, Math.tan(cl(pk, -1.1, 0.6)), 0)); top = add(top, v(0, 0, -Math.sin(pk)), 1); toe = unit(mix(unit(toe), v(s * 0.5, -0.3, -0.8), P)); top = mix(top, v(0, -1, 0.1), P);
      let gy = 0; if (ground && P < 0.9) gy = cl(ground(t[0], t[2]), -0.32, 0.32) * (1 - P); S.l[i] += (gy - S.l[i]) * (1 - Math.exp(-dt * 16)); t[1] += S.l[i]; const pole = mix(mix(v(s * 0.10, 0.1, 1), i ? v(-0.08, -0.45, 1) : v(0.05, 1, 0.6), kneel), v(s * 0.75, -0.8, 0.15), P), [k, w2, E] = bend(A, t, L.thigh, L.shin, pole), o = 11 + i * 3; set(o, mul(frame(sub(k, A), E), M.thigh[i]), A); set(o + 1, mul(frame(sub(w2, k), E), M.shin[i]), k); set(o + 2, mul(frame(toe, top), M.foot), w2);
    }
    this.under.material.uniforms.uSz.value.set(lp(0.44, 0.50, P), lp(lp(0.44, 0.6, C), 1.15, P)); this.under.position.z = -0.72 * P;
  }
  slope() { return this.sl || 0; }
  dispose() { this.E.scene.remove(this.node); this.node.traverse((o) => { if (o.material) o.material.dispose(); }); for (const m of this.gun.children) m.geometry.dispose(); this.gm.dispose(); this.gd.dispose(); }
}
