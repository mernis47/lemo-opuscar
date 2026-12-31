// The shooting range: steel from 100 to 1000 metres, a deer that turns, a boar that runs and flags for the wind.
// After every shot it shows where the round went, and says why.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { LAYER } from './engine.js';
import { wear } from './share.js';
import { LIT } from './human.js';
import { castBeast, verdict, PART } from './anatomy.js';
import { ahead } from './xray.js';
import { SPECIES } from './species.js';
import { SCOPES } from './guns.js';
import { icon } from './icons.js';
import { tap } from './hud.js';
import { _, U, gems, dec, n0, dir } from './i18n.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
// an open slope in the land of every hunt; the stand looks up it with the sun behind
export const SPOT = { x: 548.4, z: 5697.9, yaw: 2.157 };
// distance, side of the lane (radians, left is more), width of the plate, what the first hit pays
const STEEL = [[100, 0.32, 0.45, 60], [200, 0.28, 0.5, 90], [300, 0.20, 0.6, 130], [400, 0.10, 0.7, 180], [500, 0.26, 0.8, 240], [600, 0.16, 0.9, 320], [800, -0.12, 1.1, 480], [1000, 0.12, 1.3, 700]];
const STAG = { d: 150, o: 0.14, pay: 200 }, PIG = { d: 110, a: -0.39, b: -0.15, pay: 250, v: 4.2, w: 1.76, h: 1.25, vx: -0.096, vy: -0.044, good: 0.24 }, FLAGS = [[60, 0.065, 3.2, 1.25], [200, -0.03, 4.4, 1.9], [450, 0.045, 6.5, 3.0]];
const len = (v) => (Math.abs(v) < 0.995 ? _('{0} cm', n0(Math.abs(v) * 100)) : U.m(dec(Math.abs(v)))); // a small length in words

// ------------------------------------------------------------------ how it is painted
const VS = /* glsl */ `
in float aM; in vec2 aT; out vec3 vP; out vec3 vN; out vec3 vR; out vec2 vT; flat out float vM;
void main(){ vR = position; vM = aM; vT = aT; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
// cloth on a pole: it hangs at rest and stands the more level the harder the wind blows
const CS = /* glsl */ `
in float aM; in vec2 aT; uniform vec4 uCloth; out vec3 vP; out vec3 vN; out vec3 vR; out vec2 vT; flat out float vM;
${COMMON}
vec3 at(vec2 q){
  vec2 d = normalize(uWind.xy + 1e-4); float v = uWind.z * 8.0, a = radians(clamp(v * 9.0, 5.0, 86.0)), L = uCloth.x, s = q.x, p = uTime * (2.6 + v * 0.9) - s * 5.5 + uCloth.w;
  float w = s * L * (0.05 + 0.11 * smoothstep(0.0, 6.0, v)); vec3 side = vec3(-d.y, 0.0, d.x);
  return vec3(0.0, uCloth.z - (1.0 - q.y) * uCloth.y, 0.0) + (vec3(d.x, 0.0, d.y) * max(sin(a), 0.13) - vec3(0.0, cos(a), 0.0)) * (L * s) + side * (sin(p) * w + sin(p * 1.7 + q.y * 2.0) * w * 0.35) + vec3(0.0, sin(p * 0.8 + 1.0) * w * 0.3, 0.0);
}
void main(){ vec2 q = position.xy; vec3 a = at(q), b = at(q + vec2(0.02, 0.0)) - a, c = at(q + vec2(0.0, 0.02)) - a; vR = vec3(q, 0.0); vM = aM; vT = aT; vec4 w = modelMatrix * vec4(a, 1.0); vP = w.xyz; vN = normalize(cross(b, c) + vec3(0.0, 1e-5, 0.0)); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vR; in vec2 vT; flat in float vM; out vec4 outColor;
${COMMON}
${SHADOW}
uniform sampler2D uPaint; uniform vec4 uHit[8]; uniform vec4 uFace; // height of the centre, radius, sum of the picture's sides when it is mirrored, snow
${LIT}
void main(){
  vec3 N = normalize(vN), v = normalize(uCam - vP); if (dot(N, v) < 0.0) N = -N; int m = int(vM + 0.5);
  float n = texture(uNoise, vR.xy * vec2(1.3, 0.9) + vR.z * 1.7).g, f = texture(uNoise, vR.zy * 7.0 + vR.x * 5.0).b, shine = 0.012, rough = 24.0; vec3 alb;
  if (m == 0) { float g = texture(uNoise, vec2(vR.y * 0.30, (vR.x + vR.z) * 5.0)).r; alb = mix(vec3(0.13, 0.088, 0.050), vec3(0.34, 0.245, 0.150), g) * (0.72 + 0.5 * f); } // sawn wood
  else if (m == 1) { alb = vec3(0.060, 0.057, 0.055) * (0.7 + 0.6 * n) + vec3(0.05, 0.02, 0.008) * smoothstep(0.55, 0.8, f); shine = 0.06; rough = 36.0; } // old iron
  else if (m == 2) { // painted steel
    vec2 q = vec2(vR.x, vR.y - uFace.x) / uFace.y; float r = length(q), w = max(fwidth(r), 1e-3); alb = mix(vec3(0.82, 0.81, 0.77), vec3(0.86, 0.19, 0.020), smoothstep(0.36 - w, 0.36 + w, r)); alb = mix(alb, vec3(0.045), smoothstep(0.87 - w, 0.87 + w, r)); alb *= 0.84 + 0.3 * n; shine = 0.045; rough = 30.0;
  }
  else if (m == 3) { vec2 t = vT; if (uFace.z > 0.0) t.x = uFace.z - t.x; alb = texture(uPaint, t).rgb * (0.90 + 0.18 * n); } // boards with something on them
  else if (m == 4) alb = vec3(0.60, 0.035, 0.022) * (0.86 + 0.24 * n); // red cloth
  else if (m == 5) { alb = vec3(0.040, 0.058, 0.030) * (0.75 + 0.5 * f); shine = 0.006; } // the mat
  else alb = vec3(0.09, 0.10, 0.055) * (0.8 + 0.4 * n);
  vec2 at = vR.xy; if (uFace.z > 0.0) at.x = -at.x;
  if (m == 2 || m == 3) for (int i = 0; i < 8; i++) { vec4 h = uHit[i]; if (h.z <= 0.0) continue; vec2 d = at - h.xy; float k = length(d) / h.z; if (k > 2.2) continue;
    if (m == 3) { alb = mix(alb, vec3(0.012), 1.0 - smoothstep(0.75, 1.1, k)); continue; } // a hole in a board
    float a = atan(d.y, d.x), s = 1.0 + 0.30 * sin(a * 7.0 + h.w * 20.0) + 0.18 * sin(a * 13.0 + h.w * 50.0), bare = 1.0 - smoothstep(0.62, 0.80, k / s); alb = mix(alb, vec3(0.05), (1.0 - smoothstep(0.95, 1.5, k / s)) * 0.85); alb = mix(alb, vec3(0.50, 0.51, 0.53), bare); shine = mix(shine, 0.22, bare); } // lead has blown the paint away
  alb = mix(alb, vec3(0.80, 0.84, 0.90), uFace.w * smoothstep(0.60, 0.90, N.y + n * 0.2 - 0.1));
  if (uThermal > 0.5) { outColor = vec4(thermal(alb, 0.12), 1.0); return; }
  outColor = vec4(air(lit(alb, N, v, shine, rough)), 1.0);
}`;
const SS = 'void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }', SF = 'precision highp float; out vec4 o; void main(){ o = vec4(1.0); }';

// one shape out of many. parts: [geometry, paint, x, y, z, rx, ry, rz]
// paint 3: a board with a picture on its front, bare wood on the other sides
function melt(parts) {
  const P = [], N = [], T = [], A = []; for (const [g0, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); const a = g.attributes, n = a.position.count; for (let i = 0; i < n * 3; i++) { P.push(a.position.array[i]); N.push(a.normal.array[i]); } for (let i = 0; i < n * 2; i++) T.push(a.uv.array[i]); for (let i = 0; i < n; i++) A.push(m === 3 ? (i >= 24 && i < 30 ? 3 : 0) : m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(A, 1)); g.computeBoundingSphere(); return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), rod = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n), sheet = (w, h, [u0, v0, u1, v1]) => { const g = new THREE.BoxGeometry(w, h, 0.03), t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, u0 + (u1 - u0) * t.getX(i), v0 + (v1 - v0) * t.getY(i)); return g; };

// the boards with the distances and the picture of the boar, all on one sheet
let art = null; const CELL = (i) => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 8, (i % 4 + 1) / 4, 1 - Math.floor(i / 4) / 8], BOARD = [0, 1 - 983 / 1024, 1, 0.75];
export async function loadArt(base) {
  if (art) return art; const img = new Image(); img.src = base + 'assets/menu/domuz.webp'; await img.decode(); const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#efeadb'; g.fillRect(0, 0, 1024, 1024); g.textAlign = 'center'; g.textBaseline = 'middle';
  STEEL.forEach(([d], i) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 128; g.fillStyle = '#f4f1e6'; g.fillRect(x, y, 256, 128); g.strokeStyle = '#191b17'; g.lineWidth = 7; g.strokeRect(x + 9, y + 9, 238, 110); g.fillStyle = '#15170f'; g.font = '700 104px BC, "Arial Narrow", Arial, sans-serif'; g.fillText(String(d), x + 128, y + 69, 218); });
  const k = 1024 / PIG.w, w = 1.6 * k, h = w * img.height / img.width, cx = 512, cy = 256 + 363.5; g.imageSmoothingQuality = 'high'; g.drawImage(img, cx - w / 2, cy - h / 2, w, h); g.strokeStyle = 'rgba(245,240,225,.62)'; g.lineWidth = 3.2; for (const r of [0.06, 0.12, PIG.good]) { g.beginPath(); g.arc(cx + PIG.vx * k, cy - PIG.vy * k, r * k, 0, TAU); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return (art = { c, t, board: [0, 256, 1024, 727] });
}

export class Yard {
  // o: { gun: a rifle on loan, or nothing for the hunter's own }
  constructor(hunt, o = {}) {
    this.H = hunt; this.W = hunt.world; this.E = hunt.E; this.S = hunt.save.s; this.S.yard = this.S.yard || { hit: {} }; this.gun = o.gun || null; this.t = 0; this.sel = null; this.goal = null; this.bits = []; this.list = []; this.shots = 0; this.wind(1.6, 1);
    const E = this.E, W = this.W, snow = W.S.id === 'winter' ? 0.75 : 0, own = { uClear: { value: 0.25 }, uWetB: { value: 0 }, uPaint: { value: art.t } }, none = Array.from({ length: 8 }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { ...E.U, ...own, uHit: { value: none }, uFace: { value: new THREE.Vector4() } }, side: THREE.DoubleSide }); this.dark = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SS, fragmentShader: SF, side: THREE.DoubleSide }); this.dark.colorWrite = false;
    const flat = () => ({ uHit: { value: none }, uFace: { value: new THREE.Vector4(0, 1, 0, snow) } }), put = (node, g, u = flat(), cast = true) => { const m = wear(new THREE.Mesh(g), this.mat, u); m.renderOrder = 4; node.add(m); if (cast) { const s = new THREE.Mesh(g, this.dark); s.layers.set(LAYER.SHADOW); node.add(s); } this.bits.push(g); return m; }, stand = (T, up = 0) => { T.node = new THREE.Group(); T.up = up; E.scene.add(T.node); return T.node; };
    const at = (d, o) => { const a = SPOT.yaw + o, x = SPOT.x + Math.sin(a) * d, z = SPOT.z + Math.cos(a) * d; return { d, x, z, y: W.heightAt(x, z), a, fx: Math.sin(a), fz: Math.cos(a), rx: -Math.cos(a), rz: Math.sin(a) }; };
    this.props = [];
    // steel plates that hang from a bar, each with a board that tells its distance
    STEEL.forEach(([d, o, D, pay], i) => {
      const T = { ...at(d, o), id: String(d), kind: 'steel', r: D / 2, pay, sw: 0, wv: 0, n: 0 }, top = 0.75 + D + 0.26, px = D / 2 + 0.20, q = 0.030 + d * 0.00003, sw = 0.62 + d * 0.0025, sh = sw / 2; T.cy = T.y + 0.75 + D / 2; T.top = T.y + top; T.arm = D / 2 + 0.26; const sx = px + 0.35 + sw / 2, sy = W.heightAt(T.x + T.rx * sx, T.z + T.rz * sx) - T.y, lean = 0.24, leg = (top + 1) / Math.cos(lean), strap = T.arm - D * 0.42 + 0.04, n = stand(T); n.rotation.y = T.a + Math.PI;
      put(n, melt([[rod(q, top + 1.2), 1, -px, (top - 1.2) / 2, 0], [rod(q, top + 1.2), 1, px, (top - 1.2) / 2, 0], [rod(q * 0.85, leg), 1, -px, (top - 1) / 2, -Math.tan(lean) * (top + 1) / 2, lean], [rod(q * 0.85, leg), 1, px, (top - 1) / 2, -Math.tan(lean) * (top + 1) / 2, lean], [rod(q, px * 2 + 0.16), 1, 0, top, 0, 0, 0, Math.PI / 2], [sheet(sw, sh, CELL(i)), 3, sx, sy + 0.45 + sh / 2, 0], [box(0.07, 1.6 + sh, 0.06), 0, sx - sw * 0.32, sy + sh / 2 - 0.35, -0.05], [box(0.07, 1.6 + sh, 0.06), 0, sx + sw * 0.32, sy + sh / 2 - 0.35, -0.05]]));
      T.u = { uHit: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uFace: { value: new THREE.Vector4(-T.arm, D / 2, 0, snow) } }; T.hang = new THREE.Group(); T.hang.position.y = top; n.add(T.hang); put(T.hang, melt([[new THREE.CylinderGeometry(D / 2, D / 2, 0.022, 44), 2, 0, -T.arm, 0, Math.PI / 2], [box(0.035, strap, 0.012), 1, -D * 0.27, 0.02 - strap / 2, 0.018], [box(0.035, strap, 0.012), 1, D * 0.27, 0.02 - strap / 2, 0.018]]), T.u); this.list.push(T);
    });
    // a deer on a turning floor
    { const T = this.deer = { ...at(STAG.d, STAG.o), id: 'geyik', kind: 'deer', r: 0.5, pay: STAG.pay, turn: 0 }; T.cy = T.y + 0.13 + 1.08; T.top = T.y + 2.35; const n = stand(T); n.rotation.y = T.a + Math.PI; put(n, melt([[rod(1.12, 0.09, 40), 0, 0, 0.05, 0], [rod(0.95, 1.2, 24), 1, 0, -0.60, 0]])); this.beast = { sp: SPECIES.geyik, male: true, tint: 1, scale: 1, rack: 0.55, seed: 0.3, state: 'feed', marks: [], hits: [], x: T.x, z: T.z, y: T.y + 0.10, yaw: T.a + Math.PI / 2, pitch: 0, rollG: 0, alive: false, swim: false, eff: 99, want: { speed: 0, graze: 0, alert: 0.5, lie: 0, dead: 0, roll: 0, lookYaw: 0, lookPitch: 0, bend: 0, limp: -1, seed: 0.3, foot: [0, 0, 0, 0], hunch: 0 } }; this.beast.goal = this.beast.yaw; this.list.push(T); }
    // a boar on a cable between two walls
    { const A = at(PIG.d, PIG.a), B = at(PIG.d, PIG.b), dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; let lift = 0; for (let k = 0; k <= 12; k++) { const x = A.x + dx * k / 12, z = A.z + dz * k / 12; lift = Math.max(lift, W.heightAt(x, z) - (A.y + (B.y - A.y) * k / 12)); } const a = Math.atan2(-uz, ux), T = this.pig = { id: 'domuz', kind: 'pig', d: PIG.d, r: PIG.good, pay: PIG.pay, A, B, L, ux, uz, lift: lift + 0.55 + PIG.h / 2, s: 0, way: 1, rest: 2, v: 0 }; // the side to the stand: right as it is seen from there is against the way from A to B
      T.a = a; T.fx = -uz; T.fz = ux; if ((T.A.x - SPOT.x) * T.fx + (T.A.z - SPOT.z) * T.fz < 0) { T.fx = -T.fx; T.fz = -T.fz; } T.rx = -T.fz; T.rz = T.fx; const n = stand(T); n.rotation.y = Math.atan2(-T.fx, -T.fz); T.sum = BOARD[0] + BOARD[2]; T.u = { uHit: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uFace: { value: new THREE.Vector4(0, 1, 0, snow) } };
      put(n, melt([[sheet(PIG.w, PIG.h, BOARD), 3], [box(0.03, 0.42, 0.03), 1, -0.6, PIG.h / 2 + 0.1, 0], [box(0.03, 0.42, 0.03), 1, 0.6, PIG.h / 2 + 0.1, 0], [box(1.36, 0.05, 0.05), 1, 0, PIG.h / 2 + 0.30, 0]]), T.u); this.list.push(T);
      const planks = (w, h) => { const L2 = []; for (let i = 0; i < 9; i++) L2.push([box(w / 9 - 0.012, h + 1.2 + ((i * 37) % 7) * 0.012, 0.035), 0, (i - 4) * w / 9, h / 2 - 0.6, ((i * 13) % 3) * 0.004]); L2.push([box(w, 0.09, 0.05), 0, 0, h * 0.25, -0.04], [box(w, 0.09, 0.05), 0, 0, h * 0.80, -0.04], [rod(0.055, h + 2.2), 0, -w / 2, h / 2 - 0.4, -0.10], [rod(0.055, h + 2.2), 0, w / 2, h / 2 - 0.4, -0.10]); return melt(L2); };
      for (const Q of [A, B]) { const w = { x: Q.x - T.fx * 0.35, z: Q.z - T.fz * 0.35 }; w.y = W.heightAt(w.x, w.z); const g = stand(w); g.rotation.y = n.rotation.y; put(g, planks(2.5, T.lift + PIG.h / 2 + 0.22)); this.props.push(w); }
      const c = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, y: (A.y + B.y) / 2 + T.lift + PIG.h / 2 + 0.32 }, g = stand(c); g.rotation.set(0, Math.atan2(ux, uz), 0); put(g, melt([[rod(0.012, Math.hypot(L, B.y - A.y) + 1.5, 6), 1, 0, 0, 0, Math.PI / 2 - Math.atan2(B.y - A.y, L)]])); this.props.push(c); T.slope = (B.y - A.y) / L; }
    // flags
    const cloth = () => { const g = new THREE.PlaneGeometry(1, 1, 14, 5); g.translate(0.5, 0.5, 0); return melt([[g, 4]]); }; this.cloth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CS, fragmentShader: FS, uniforms: { ...E.U, ...own, uHit: { value: none }, uFace: { value: new THREE.Vector4(0, 1, 0, 0) }, uCloth: { value: new THREE.Vector4() } }, side: THREE.DoubleSide });
    FLAGS.forEach(([d, o, h, l], i) => { const F = at(d, o), n = stand(F); put(n, melt([[rod(0.022 + d * 0.00006, h + 1.3), 1, 0, (h - 1.3) / 2, 0]])); const g = cloth(), m = wear(new THREE.Mesh(g), this.cloth, { uCloth: { value: new THREE.Vector4(l, l * 0.58, h, i * 2.1) } }); m.frustumCulled = false; m.renderOrder = 4; n.add(m); this.bits.push(g); this.props.push(F); });
    { const M = { x: SPOT.x, z: SPOT.z, y: W.heightAt(SPOT.x, SPOT.z) }, n = stand(M), h = (a, r) => W.heightAt(SPOT.x + Math.sin(SPOT.yaw + a) * r, SPOT.z + Math.cos(SPOT.yaw + a) * r); n.rotation.set(-Math.atan2(h(0, 1) - h(Math.PI, 1), 2), SPOT.yaw, Math.atan2(h(Math.PI / 2, 0.5) - h(-Math.PI / 2, 0.5), 1), 'YXZ'); put(n, melt([[box(0.95, 0.03, 2.3), 5, 0, 0.03, -0.55]])); this.props.push(M); }
    this.show(); this.step(0);
  }
  dispose() { for (const T of [...this.list, ...this.props]) this.E.scene.remove(T.node); for (const g of this.bits) g.dispose(); this.mat.dispose(); this.cloth.dispose(); this.dark.dispose(); this.beast.body?.dispose(); this.beast.body = null; this.row?.remove(); this.res?.remove(); clearTimeout(this.rT); this.W.weather.hold = null; this.W.speed = 30; this.H.fauna && (this.H.fauna.tread = null); if (this.W.grass?.gu) this.W.grass.gu.uMown.value = 0; }

  // the hour with the sun low behind the stand
  get hour() { return 12.5 + this.W.S.dayLen * 0.20; }
  // a new wind: mostly across the lane, where it counts
  wind(v, side) { const s = side ?? (Math.random() < 0.5 ? -1 : 1), a = SPOT.yaw + s * (Math.PI / 2 + (Math.random() - 0.5) * 0.9); this.W.weather.hold = { v: v ?? [0.4, 2, 3.5, 5, 6.5, 8][Math.floor(Math.random() * 6)] * (0.9 + Math.random() * 0.2), a: Math.atan2(Math.cos(a), Math.sin(a)) }; }

  // ---------------------------------------------------------------- the row of targets and the report
  show() {
    const h = this.H.hud.el, r = (this.row = document.createElement('div')); r.id = 'yard'; const base = this.H.base, pic = (k) => `<img src="${base}assets/menu/${k}.webp" alt="">`; for (const T of this.list) { const b = document.createElement('button'); b.innerHTML = (T.kind === 'steel' ? `<b>${T.id}</b>` : pic(T.id)) + `<i>${icon('check', 13)}</i>`; b.setAttribute('aria-label', this.name(T)); tap(b, () => this.pick(T)); T.chip = b; r.append(b); }
    const w = document.createElement('button'); w.className = 'wd'; w.innerHTML = icon('wind', 22); w.setAttribute('aria-label', _('Rüzgârı değiştir')); this.H.hud.cache.ydh = undefined; tap(w, () => { const old = this.W.weather.hold.v; let k = 0; do this.wind(); while (Math.abs(this.W.weather.hold.v - old) < 0.8 && k++ < 9); this.H.snd.play('tick', { vol: 0.35 }); this.H.hud.note(_('Yeni rüzgâr: {0}', U.ms(this.W.weather.hold.v, 1))); }); r.append(w); h.append(r); this.marks();
  }
  name(T) { return T.kind === 'steel' ? U.m(+T.id) : _(SPECIES[T.id].name); }
  marks() { for (const T of this.list) { T.chip.classList.toggle('ok', !!this.S.yard.hit[T.id]); T.chip.classList.toggle('on', T === this.sel); } }
  get left() { return this.list.filter((T) => !this.S.yard.hit[T.id]).length; }
  // turn to a target
  pick(T) { this.sel = T; this.goal = T; this.goalT = 0; this.H.snd.play('tick', { vol: 0.35 }); this.marks(); this.clearRes(); if (T === this.pig && T.rest > 0) T.rest = Math.min(T.rest, 0.8); }
  clearRes() { clearTimeout(this.rT); this.res?.remove(); this.res = null; }

  // ---------------------------------------------------------------- every picture
  keep(P) { const dx = P.x - SPOT.x, dz = P.z - SPOT.z, d = Math.hypot(dx, dz), R = 7; if (d > R) { P.x = SPOT.x + dx * R / d; P.z = SPOT.z + dz * R / d; } }
  step(dt) {
    const H = this.H, W = this.W, O = W.origin, P = H.pl, e = H.eye; this.t += dt; if (this.gT > 0) this.gT -= dt;
    for (const T of this.list) {
      if (T.kind === 'steel' && (T.sw || T.wv)) { T.wv += (-Math.sin(T.sw) * 9.81 / T.arm - T.wv * 0.75) * dt; T.sw += T.wv * dt; if (T.sw > 1.35) { T.sw = 1.35; T.wv *= -0.3; } if (Math.abs(T.sw) < 0.002 && Math.abs(T.wv) < 0.01) T.sw = T.wv = 0; T.hang.rotation.x = T.sw; }
      if (T.kind === 'pig') { if (T.rest > 0) { T.rest -= dt; T.v = 0; if (T.rest <= 0) { T.way = T.s > T.L / 2 ? -1 : 1; T.u.uFace.value.z = T.way > 0 ? 0 : T.sum; } } else { T.v = PIG.v; T.s += T.way * T.v * dt; if (T.s < 0 || T.s > T.L) { T.s = cl(T.s, 0, T.L); T.rest = 2.5 + Math.random() * 2; T.v = 0; } } T.x = T.A.x + T.ux * T.s; T.z = T.A.z + T.uz * T.s; T.y = T.cy = T.A.y + T.slope * T.s + T.lift + Math.sin(this.t * 7) * 0.008 * (T.v ? 1 : 0); T.top = T.y + PIG.h / 2 + 0.4; }
      T.node.position.set(T.x - O.x, T.y, T.z - O.z);
    }
    for (const Q of this.props) Q.node.position.set(Q.x - O.x, Q.y, Q.z - O.z);
    // the deer
    const a = this.beast, F = H.fauna; if (F && !a.body && F.kit('geyik')) { F.body(a); a.born = this.t; }
    if (a.body && dt > 0) { const b = a.body, z = H.m || 1; a.far = Math.hypot(a.x - e.x, a.z - e.z); a.eff = a.far / Math.max(1.2, z * 1.02); const q = wrap(a.goal - a.yaw), m = dt * 3.2; if (q) a.yaw = Math.abs(q) < m ? a.goal : a.yaw + Math.sign(q) * m; b.show(true); b.node.scale.setScalar(1); b.node.position.set(a.x - O.x, a.y, a.z - O.z); b.node.rotation.set(0, a.yaw, 0, 'YXZ'); if (this.t - a.born < 2.5) b.pose(Math.min(0.1, dt), a.want); b.detail(a.eff, this.E.qName !== 'low' && !this.E.lean, false, a.far); b.u.uHeat.value = 0.4; b.u.uSnowB.value.x = W.S.id === 'winter' ? 0.06 : 0; if (!b.hide.xr && H.calm > 0.3) ahead(b.hide, 1.5); }
    if (F) F.tread = [SPOT.x + Math.sin(SPOT.yaw) * 1.7, SPOT.z + Math.cos(SPOT.yaw) * 1.7, 2.7]; const G = W.grass?.gu; if (G) { G.uMow.value.set(SPOT.x - O.x, SPOT.z - O.z, Math.sin(SPOT.yaw), Math.cos(SPOT.yaw)); G.uMown.value = 0.74; } // the lane is mown
    // turn to the chosen target, unless the finger does
    if (this.goal) { this.goalT += dt; const T = this.goal, tx = T === this.pig ? (T.A.x + T.B.x) / 2 : T.x, tz = T === this.pig ? (T.A.z + T.B.z) / 2 : T.z, dx = tx - P.x, dz = tz - P.z, q = wrap(Math.atan2(dx, dz) - P.yaw), g = Math.atan2(T.cy - (P.y + P.eye), Math.hypot(dx, dz)) - P.pitch, k = 1 - Math.exp(-dt * 9); if ((this.goalT > 0.1 && H.calm === 0) || this.goalT > 1.2) this.goal = null; else { P.yaw += q * k; P.pitch += g * k; if (Math.abs(q) + Math.abs(g) < 0.0008) this.goal = null; } }
  }
  watch(dt) {
    const H = this.H, T = this.S.tips, h = H.hud; this.wT = (this.wT || 0) + dt; H.sense = null; if (h.hintEl || H.glass) return; const say = (k, t) => { T[k] = 1; H.save.touch(); h.hint(t, _('Tamam')); };
    if (!T.y1 && this.wT > 0.6) say('y1', _('Yukarıdan bir hedef seç, oraya dönersin. Dürbünle nişan al ve ateş et: çelik çınlarsa vurdun.')); else if (!T.y2 && T.y1 && this.shots > 2) say('y2', _('Bayraklar ne kadar dik açılırsa rüzgâr o kadar sert. Rüzgâr düğmesine dokun, başka rüzgârda dene.'));
  }
  // names over the targets, for the naked eye
  labels(L, full) {
    const H = this.H, O = this.W.origin, C = this.E.cam, v = H.v; if (H.glass || full) return; for (const T of this.list) { v.set(T.x - O.x, T.top + 0.1 + T.d * 0.0012, T.z - O.z).project(C); if (v.z > 1 || Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.97) continue; L.push({ x: (v.x * 0.5 + 0.5) * H.w, y: (0.5 - v.y * 0.5) * H.h, text: this.name(T), cls: (T === this.sel ? 't2' : 't1') + ' yd', d: T.d }); }
  }
  // the laser finds the target before the hill behind it
  ranged() { const T = this.near(0.012); return T && Math.abs(this.off) < (T.r + 0.6) / T.d ? Math.hypot(T.x - this.H.pl.x, T.z - this.H.pl.z) : 0; }

  // ---------------------------------------------------------------- shots
  // the target the sight is on: the chosen one if it is close, otherwise the nearest
  near(most = 9) {
    const e = this.H.eyeA, f = this.H.fw; let best = null, bs = most; for (const T of this.list) { const dx = T.x - e[0], dy = T.cy - e[1], dz = T.z - e[2], d = Math.hypot(dx, dy, dz), side = Math.atan2(dx * -f.z + dz * f.x, dx * f.x + dz * f.z), up = Math.asin(cl(f.y, -1, 1)) - Math.asin(dy / d), q = Math.hypot(side, up * 0.7) * (T === this.sel ? 0.45 : 1); if (q < bs) { bs = q; best = T; } } this.off = bs; return best;
  }
  shot(b) {
    const H = this.H, T = (b.T = this.near()), e = H.eyeA, f = H.fw, W = this.W.weather; this.shots++; this.clearRes(); if (!T) return; const s = ((T.x - e[0]) * T.fx + (T.z - e[2]) * T.fz) / Math.max(1e-3, f.x * T.fx + f.z * T.fz), x = e[0] + f.x * s - T.x, z = e[2] + f.z * s - T.z; // where the sight stood on it
    b.aim = { x: x * T.rx + z * T.rz, y: e[1] + f.y * s - T.cy, d: s }; b.tab = H.wp.tab.at(cl(s, 25, 2400)); b.push = (W.wx * T.rx + W.wz * T.rz) * W.speed * b.tab.w; b.zero = H.wp.zero;
  }
  // what the round meets on the way from q to p, before the share tEnd of it
  cast(q, p, tEnd, b) {
    let best = null; const O = this.W.origin; for (const T of this.list) {
      const a = (q[0] - T.x) * T.fx + (q[2] - T.z) * T.fz, c = (p[0] - T.x) * T.fx + (p[2] - T.z) * T.fz; if (T.kind === 'deer' && c > -3 && a < 3 && this.beast.body && Math.abs(p[1] - T.cy) < 4) { this.beast.body.node.updateMatrixWorld(true); const r = castBeast(this.beast.body, [q[0] - O.x, q[1], q[2] - O.z], [p[0] - O.x, p[1], p[2] - O.z]); if (r && r.t <= tEnd) { tEnd = r.t; best = { t: r.t, T, wound: r }; continue; } }
      if (a > 0 || c <= 0) continue; const t = a / (a - c); if (t > tEnd) continue; const x = q[0] + (p[0] - q[0]) * t - T.x, z = q[2] + (p[2] - q[2]) * t - T.z, side = x * T.rx + z * T.rz, up = q[1] + (p[1] - q[1]) * t - T.cy; if (T === b.T) { b.pass = { x: side, y: up }; b.passT = b.t; }
      if (T.kind === 'steel' ? Math.hypot(side, up) <= T.r : T.kind === 'pig' && Math.abs(side) < PIG.w / 2 && Math.abs(up) < PIG.h / 2 && T.s > 1.2 && T.s < T.L - 1.2) { tEnd = t; best = { t, T, x: side, y: up }; }
    }
    if (b.pass && !best && !b.told) { b.told = true; if (b.T.kind !== 'deer') this.tell(b, b.T, b.pass, false); else b.late = this.t; } return best;
  }
  hit(b, r) {
    const T = r.T, H = this.H, [x, y, z] = b.at, d = Math.hypot(x - H.pl.x, z - H.pl.z), sp = b.speed(), dir3 = [b.v[0] / sp, b.v[1] / sp, b.v[2] / sp], big = 0.8 + d / 260; b.told = true;
    if (T.kind === 'steel') { T.wv += cl(b.gun.g * 0.001 * sp * 0.30 / (T.r * 2.2), 0.7, 4.2); const u = T.u.uHit.value[T.n++ % 8], q = r.y; u.set(r.x, -T.arm + q, Math.max(0.026, b.gun.d * 0.0042), Math.random()); H.snd.at('celik', x, z, H.ear, { ref: 90, fall: 0.55, vol: 1, rate: 1.25 - T.r * 0.55 + Math.random() * 0.04 }); for (let k = 0; k < 9; k++) { const a = Math.random() * TAU, s = (1 + Math.random() * 2.2) * big; H.fx.puff([x - dir3[0] * 0.05, y, z - dir3[2] * 0.05], [T.rx * Math.cos(a) * s - dir3[0] * 0.6, Math.sin(a) * s, T.rz * Math.cos(a) * s - dir3[2] * 0.6], [0.55, 0.55, 0.56, 0.6], [0.03 * big, (0.12 + Math.random() * 0.14) * big], 0.45 + Math.random() * 0.4, { g: 1.5, drag: 5 }); } }
    else if (T.kind === 'pig') { T.u.uHit.value[(T.n = (T.n || 0) + 1) % 8].set(T.u.uFace.value.z ? -r.x : r.x, r.y, 0.016, 0); H.snd.at('dirt', x, z, H.ear, { ref: 60, vol: 0.9, rate: 1.7 }); H.fx.impact(x, y, z, 'wood', 0.7); }
    else { H.snd.at('hit', x, z, H.ear, { ref: 60, vol: 0.9 }); H.fx.impact(x, y, z, 'wood', 0.5); }
    this.tell(b, T, r, true);
  }
  // it fell into the ground before it reached the target: how far under it would have passed
  ended(b) { if (!b.told && b.T) { b.told = true; const T = b.T, s = -((b.p[0] - T.x) * T.fx + (b.p[2] - T.z) * T.fz), v = b.v[0] * T.fx + b.v[2] * T.fz, t = v > 1 ? s / v : 0; if (s < 0) return; const x = b.p[0] + b.v[0] * t - T.x, z = b.p[2] + b.v[2] * t - T.z; b.t += t; this.tell(b, T, { x: x * T.rx + z * T.rz, y: Math.min(-T.r, b.p[1] + b.v[1] * t - 4.9 * t * t - T.cy) }, false); } if (b.late && b.T) { this.tell(b, b.T, b.pass, false); } }

  // the report. r: { x, y } metres right of and above the centre
  tell(b, T, r, hit) {
    const H = this.H, own = T === b.T, pig = T.kind === 'pig', deer = T.kind === 'deer'; let x = r.x, y = r.y, good = hit, title = '', sub = '', cv = null, tip = '';
    if (pig) { const f = T.way > 0 ? 1 : -1; x -= PIG.vx * f; y -= PIG.vy; good = hit && Math.hypot(x, y) <= PIG.good; }
    if (deer && hit) { const w = r.wound, v = verdict(w, b.energy(), this.beast.sp, b.gun, () => 0.5); good = v.part === 'heart' || v.part === 'lung' || v.part === 'neck' || v.part === 'spine' || v.part === 'brain'; title = _(PART[v.part]); const names = [...new Set((w.way?.list || []).map((o) => o.k))]; sub = names.length > 1 ? names.map((k) => _(PART[k])).join(' › ') : ''; if (w.way) cv = H.film.ray.photo(this.beast.body, w.way, v.force); tip = good ? _('Temiz atış') : _('Yaralı kaçardı. Akciğer ön bacağın hemen arkasındadır; hayvan çapraz duruyorsa öbür ön bacağa doğru nişan al.'); clearTimeout(this.dT); this.dT = setTimeout(() => { const a = this.beast, o = [Math.PI / 2, -Math.PI / 2, 0.8, -0.8, Math.PI - 0.8, Math.PI + 0.8, 1.2, -1.2]; let g; do g = T.a + o[Math.floor(Math.random() * o.length)]; while (Math.abs(wrap(g - a.goal)) < 0.3); a.goal = g; }, 1900); }
    if (!cv) cv = pig ? this.boardPic(T, r) : deer ? null : this.platePic(T, r); if (!deer || !hit) tip = own ? this.why(b, T, x, y, good) : '';
    const arrow = (k) => `<svg viewBox="0 0 16 16" style="transform:rotate(${k}deg)"><path d="M8 14V3M3.500 7.500 8 3l4.500 4.500"/></svg>`, off = deer && hit ? '' : `<b>${arrow(y >= 0 ? 0 : 180)}${len(y)}</b><b>${arrow(x >= 0 ? 90 : 270)}${len(x)}</b>`, t = b.tab, row = (n, v) => `<p>${n}<span>${v}</span></p>`;
    this.clearRes(); const e = (this.res = document.createElement('div')); e.id = 'yres'; e.dir = dir(); e.className = (hit ? 'hit' : 'miss') + (deer && hit ? ' xr' : '') + (H.h < 372 ? ' sm' : ''); e.innerHTML = `<div class="tp"><div class="of">${title ? `<b class="nm">${title}</b>` : off}</div></div>${sub ? `<small>${sub}</small>` : ''}${t && own && !deer ? row(_('Düşüş'), arrow(t.y > 0 ? 0 : 180) + len(t.y)) + row(_('Rüzgâr'), arrow(b.push > 0 ? 90 : 270) + len(b.push)) : ''}${row(this.name(T), _('{0} sn', dec(b.t, 2)))}`; if (cv) { cv.classList.add('pic'); e.firstChild.prepend(cv); } H.hud.el.append(e); this.rT = setTimeout(() => this.clearRes(), deer && hit ? 6500 : 9000);
    if (hit && good) { const D = this.S.yard.hit; if (!D[T.id]) { D[T.id] = 1; const s = this.S; s.money += T.pay; s.stats.earned += T.pay; H.save.touch(); H.save.flush(true); this.marks(); H.snd.play('coin', { vol: 0.5, delay: 0.5 }); H.hud.note(this.left ? _('{0}: ilk isabet ödülü {1}', this.name(T), gems(T.pay, '+')) : _('Bütün hedefleri vurdun! Son ödül {0}', gems(T.pay, '+')), 3.6); return; } }
    if (tip) H.hud.note(tip, deer && hit && !good ? 6 : good ? 2.4 : 5);
  }
  // why it did not land where the sight stood: the drop, the wind, the running target, or the hand
  why(b, T, x, y, good) {
    const t = b.tab; if (!t || (good && Math.hypot(x, y) < T.r * 0.55)) return ''; const H = this.H, R = T.r, lead = T.kind === 'pig' ? PIG.v * b.t : 0, z = H.zeroFor(T.d); if (Math.abs(t.y) > R * 0.45 && Math.sign(t.y) === Math.sign(y) && Math.abs(y) > Math.abs(x) * 0.8) return z === b.zero ? _('Bu mesafede mermi {0} düşer. O kadar yukarı nişan al.', len(t.y)) : t.y < 0 ? _('Bu mesafede mermi {0} düşer. Sıfırı {1} yap.', len(t.y), U.m(z)) : _('Sıfırın uzak kaldı, mermi {0} yukarı vurur. Sıfırı {1} yap.', len(t.y), U.m(z));
    if (T.kind === 'pig' && Math.abs(x) > 0.2) return _('Hedef koşuyor. {0} önüne nişan al.', len(lead)); if (Math.abs(b.push) > R * 0.4 && Math.sign(b.push) === Math.sign(x) && Math.abs(x) > R * 0.4) return b.push > 0 ? _('Rüzgâr mermiyi {0} sağa itti. Nişanı o kadar sola al.', len(b.push)) : _('Rüzgâr mermiyi {0} sola itti. Nişanı o kadar sağa al.', len(b.push)); return good ? '' : _('Nişanın kaydı. Nefesini tut, gerekirse yere yat.');
  }
  // the target as it looked, with the place of the hit
  platePic(T, r) {
    const c = document.createElement('canvas'), S = (c.width = c.height = 192), g = c.getContext('2d'), m = S / 2, far = Math.hypot(r.x, r.y), R = cl((m - 16) / Math.max(1, (far / T.r) * 1.08), 13, m - 20), k = R / T.r, disc = (q, f) => { g.fillStyle = f; g.beginPath(); g.arc(m, m, R * q, 0, TAU); g.fill(); }; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; disc(1, '#1d1e1c'); g.shadowBlur = 0; disc(0.87, '#e0521a'); disc(0.36, '#ece9de'); this.dot(g, m + r.x * k, m - r.y * k, S, S); return c;
  }
  boardPic(T, r) {
    const c = document.createElement('canvas'), W = (c.width = 260), Hh = (c.height = 186), g = c.getContext('2d'), B = art.board, far = Math.max(Math.abs(r.x) / (PIG.w / 2), Math.abs(r.y) / (PIG.h / 2)), k = Math.min(1, 0.92 / Math.max(0.92, far)) * (W / PIG.w), q = Math.max(k, 44), w = PIG.w * q, h = PIG.h * q; g.save(); g.translate(W / 2, Hh / 2); if (T.way < 0) g.scale(-1, 1); g.drawImage(art.c, ...B, -w / 2, -h / 2, w, h); g.restore(); this.dot(g, W / 2 + r.x * q, Hh / 2 - r.y * q, W, Hh); return c;
  }
  dot(g, x, y, w, h) { const px = cl(x, 13, w - 13), py = cl(y, 13, h - 13); g.lineWidth = 4; g.strokeStyle = '#fff'; g.fillStyle = '#e11d0c'; g.beginPath(); g.arc(px, py, 9, 0, TAU); g.fill(); g.stroke(); }
}
// a rifle on loan comes with a glass that suits it
export const loanScope = (gun) => { const L = SCOPES.filter((c) => !c.thermal && c.zoom[1] <= (gun.range >= 1400 ? 36 : gun.range >= 900 ? 25 : 14)); return L[L.length - 1] || SCOPES[0]; };
