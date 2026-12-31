// The hunting cabin: the hunter's best animals on the wall, the rifles below them, the dog by the fire.
// The room is one picture laid on the walls it shows, seen from the place it was taken from: the eye may move a little and it stays a room.
import * as THREE from '../lib/three.module.js';
import { COMMON, SHADOW } from './glsl.js';
import { LAYER } from './engine.js';
import { loadTexture } from './assets.js';
import { Hide, Beast, SHF } from './beast.js';
import { BirdKit, Bird } from './bird.js';
import { Hound } from './dog.js';
import { rigDef } from './rigdef.js';
import { hornGeo } from './horns.js';
import { SPECIES, IDS } from './species.js';
import { GUN } from './guns.js';
import { buildGun, gunMaterial, gunSet } from './gunmodel.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, soft = (dt, r) => 1 - Math.exp(-dt * r);
const F = 1050, PW = 1536, PH = 768, TV = 0.3474; // the picture: how far the eye was from it, its size, and the share of it that is seen (all in its own points)
const BACK = 5, LEFT = -2.32, RIGHT = 1.6, TOP = 1.69, FLOOR = -0.91; // the room in metres, the eye at 0
// where things hang: the best in the middle
const SLOTS = [[-0.39, 0.80, 0.74, 1], [-1.16, 0.80, 0.70, 1], [0.38, 0.80, 0.74, 1], [-1.92, 0.80, 0.56, 1], [1.14, 0.80, 0.74, 1], [-1.88, -0.19, 0.58, 1], [1.12, -0.19, 0.58, 1]], RACK = [[-0.98, -0.02], [-0.98, -0.27], [-0.98, -0.52]], ROOM = 7;
// the light of the hour: how much of the day is in the room, its colour, and what is seen through the window
const HOUR = { dawn: [0.74, [1.02, 0.97, 0.94], [0.92, 0.76, 0.70]], noon: [0.88, [1, 1, 1], [1.12, 1.14, 1.18]], dusk: [0.50, [1.05, 0.93, 0.84], [0.80, 0.50, 0.36]], night: [0.22, [1.02, 0.90, 0.80], [0.055, 0.085, 0.16]] };
const MEDAL = [[0.10, 0.11, 0.09], [0.52, 0.21, 0.065], [0.58, 0.63, 0.67], [0.86, 0.52, 0.09], [0.36, 0.78, 0.92]];
// how each animal is mounted: where the wall cuts it (behind the root of the neck, share of its height), the bend of neck, middle and head, its size on the wall (m), and how far it sits below the middle of its shield
const MOUNT = { tavsan: { size: 0.36 }, tilki: { size: 0.46 }, cakal: { size: 0.47 }, karaca: { size: 0.50 }, kurt: { size: 0.56 }, keci: { size: 0.58 }, alageyik: { size: 0.58 }, domuz: { size: 0.64 }, ayi: { size: 0.68 }, misk: { size: 0.70 }, sigin: { size: 0.76 }, bizon: { size: 0.74 } };
const COMMON_MOUNT = { cut: 0.02, neck: [0.42, 0.10, -0.42], size: 0.62, low: 0.09, turn: 1.02, yaw: 0.30 };

const ROOM_V = /* glsl */ `
in float aK; out vec3 vP; out vec3 vN; flat out float vK; void main(){ vP = position; vN = normal; vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const SOFT = /* glsl */ `
// shadow of a broad lamp: sharp where things touch the wall, wide further away
float lamp(vec3 p, float r){ vec3 c = (uShM0 * vec4(p, 1.0)).xyz; if (c.x < 0.01 || c.y < 0.01 || c.x > 0.99 || c.y > 0.99) return 1.0; float s = 0.0; for (int i = 0; i < 14; i++) { float a = float(i) * 2.39996, q = sqrt((float(i) + 0.5) / 14.0) * r; s += texture(uSh0, vec3(c.xy + vec2(cos(a), sin(a)) * q, c.z)); } return s / 14.0; }`;
const ROOM_F = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; flat in float vK; out vec4 o;
uniform sampler2D uPic; uniform sampler2D uBits; uniform sampler2D uView; uniform sampler2D uNoise; uniform highp sampler2DShadow uSh0; uniform mat4 uShM0;
uniform vec3 uEye; uniform vec3 uTint; uniform vec3 uOut; uniform vec4 uK; // day, flicker, seconds, how close the eye is to the wall
${SOFT}
void main(){
  vec2 uv = 0.5 + vec2(vP.x, -vP.y) / -vP.z * vec2(${(F / PW).toFixed(6)}, ${(F / PH).toFixed(6)}), px = uv * vec2(${PW}.0, ${PH}.0); vec3 c = texture(uPic, uv).rgb; float t = uK.z;
  if (vK < 0.5) { float g = texture(uNoise, vec2(vP.x * 0.9, vP.y * 15.0)).g * 0.6 + texture(uNoise, vec2(vP.x * 2.6 + 0.3, vP.y * 47.0)).b * 0.4; c *= 1.0 + (g - 0.5) * mix(0.22, 0.95, uK.w); } // the grain of the wood, for an eye that comes close
  float fire = distance(px, vec2(1335.0, 520.0)), warm = exp(-fire * fire / 160000.0);
  c *= mix(vec3(0.30, 0.25, 0.22), vec3(1.0), uK.x) * uTint; c += texture(uPic, uv).rgb * vec3(1.25, 0.62, 0.26) * warm * (0.30 + 0.75 * (1.0 - uK.x)) * uK.y; c *= 1.0 + (uK.y - 1.0) * warm;
  if (vK < 0.5 || vK > 2.5) { float r = vK > 2.5 ? 0.0060 : 0.0030, s = lamp(vP + vN * 0.004, r) * 0.62 + lamp(vP + vN * 0.004, r * 4.5) * 0.38; c *= mix(vec3(0.20, 0.165, 0.15), vec3(1.0), s); }
  if (vK > 0.5 && vK < 1.5) { // through the panes: the season outside, far away, so it slides behind the frame when the eye moves
    vec2 w = px - vec2(56.0, 88.0); if (w.x > 0.0 && w.y > 0.0 && w.x < 128.0 && w.y < 312.0) { float m = texture(uBits, (w + vec2(240.0, 0.0)) / vec2(384.0, 320.0)).r; vec3 d = normalize(vP - uEye); vec2 e = vec2(atan(d.x, -d.z), asin(d.y)), s = vec2(0.5 + (e.x + 0.556) * 2.94, 0.40 - (e.y - 0.10) * 2.25);
      vec3 q = textureLod(uView, s, 1.6).rgb; q = (q * 1.15 + 0.06) * uOut; c = mix(c, q + texture(uPic, uv).rgb * 0.05, m); } }
  if (vK > 1.5 && vK < 2.5) { // the flames of the picture, set moving; sparks
    vec2 q = (px - vec2(1212.0, 392.0)) / vec2(224.0, 208.0); if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) {
      float up = clamp((0.90 - q.y) / 0.72, 0.0, 1.0), n1 = texture(uNoise, vec2(q.x * 0.55 + 0.1, q.y * 0.42 + t * 0.62)).r - 0.5, n2 = texture(uNoise, vec2(q.x * 1.35 + 0.5, q.y * 0.80 + t * 1.05)).g - 0.5, n3 = texture(uNoise, vec2(q.x * 0.7 + 0.8, t * 0.45)).b - 0.5;
      vec2 s = q + vec2((n1 * 0.50 + n2 * 0.26) * up, (n3 * 0.60 + n2 * 0.34) * up * up); s = clamp(s, vec2(0.01), vec2(0.99)); vec3 f = texture(uBits, s * vec2(224.0, 208.0) / vec2(384.0, 320.0)).rgb; f = pow(f, vec3(2.2)); c += f * vec3(1.75, 1.18, 0.62) * (0.75 + 0.45 * uK.y) * smoothstep(0.0, 0.07, q.x) * smoothstep(1.0, 0.93, q.x);
      for (int i = 0; i < 5; i++) { float k = float(i), l = fract(t * (0.34 + 0.05 * k) + k * 0.37), x = 0.54 + 0.10 * sin(k * 2.4) + 0.07 * sin(l * 7.0 + k * 1.9) * l, y = 0.72 - l * 0.66; vec2 d = (q - vec2(x, y)) * vec2(224.0, 208.0); c += vec3(2.4, 1.0, 0.25) * smoothstep(1.7, 0.3, length(d)) * (1.0 - l) * step(0.35, fract(sin(k * 9.7 + floor(t * (0.34 + 0.05 * k) + k * 0.37)) * 43.7)); }
    } }
  o = vec4(c, 1.0);
}`;
// wood and brass that hang on the wall
const WOOD_V = /* glsl */ `out vec3 vP; out vec3 vN; out vec3 vO; void main(){ vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(transpose(inverse(mat3(modelMatrix))) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const WOOD_F = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; in vec3 vO; out vec4 o;
${COMMON}
${SHADOW}
${SOFT}
uniform sampler2D uWood; uniform vec4 uTone; // colour; 1: metal
void main(){ vec3 N = normalize(vN), v = normalize(uCam - vP), h = normalize(v + uSun); float s = lamp(vP + N * 0.006, 0.0026) * 0.60 + lamp(vP + N * 0.006, 0.012) * 0.40, nl = max(dot(N, uSun), 0.0); vec3 c;
  if (uTone.w > 0.5) { vec3 r = reflect(-v, N); float n = texture(uNoise, vO.xy * 9.0).g; c = uTone.rgb * (skyLut(r) * 1.5 + ambient(N) * 0.10 + uSunCol * s * (nl * 0.12 + pow(max(dot(N, h), 0.0), 60.0) * 0.8)) * (0.8 + 0.4 * n); }
  else { vec3 w = texture(uWood, vec2(vP.y * 1.3 + vP.z, (vP.x + vP.z) * 3.1)).rgb; float g = texture(uNoise, vec2(vP.y * 2.0, vP.x * 41.0)).g; vec3 a = w * uTone.rgb * (0.78 + 0.44 * g); c = a * (uSunCol * nl * s + ambient(N) * (0.35 + 0.65 * s)) / PI + uSunCol * s * pow(max(dot(N, h), 0.0), 46.0) * 0.022 + skyLut(reflect(-v, N)) * 0.05 * pow(1.0 - max(dot(N, v), 0.0), 3.0); }
  o = vec4(c, 1.0); }`;
const CAST_V = 'void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }';

function room() { // five sides, each knows which one it is
  const P = [], N = [], K = [], I = [], x1 = 2.42, z1 = -2.3, quad = (a, b, c, d, n, k) => { const o = P.length / 3; for (const q of [a, b, c, d]) { P.push(...q); N.push(...n); K.push(k); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  quad([LEFT, FLOOR, -BACK], [RIGHT, FLOOR, -BACK], [RIGHT, TOP, -BACK], [LEFT, TOP, -BACK], [0, 0, 1], 0); quad([LEFT, FLOOR, z1], [LEFT, FLOOR, -BACK], [LEFT, TOP, -BACK], [LEFT, TOP, z1], [1, 0, 0], 1); quad([RIGHT, FLOOR, -BACK], [x1, FLOOR, z1], [x1, TOP, z1], [RIGHT, TOP, -BACK], [-0.957, 0, 0.29], 2);
  quad([LEFT, FLOOR, z1 + 0.4], [x1 + 0.2, FLOOR, z1 + 0.4], [RIGHT, FLOOR, -BACK], [LEFT, FLOOR, -BACK], [0, 1, 0], 3); quad([LEFT, TOP, -BACK], [RIGHT, TOP, -BACK], [x1 + 0.2, TOP, z1 + 0.4], [LEFT, TOP, z1 + 0.4], [0, -1, 0], 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
}
function board() { // the wooden shield, 1 wide
  const s = new THREE.Shape(); s.moveTo(0, -0.66); s.bezierCurveTo(-0.20, -0.56, -0.47, -0.36, -0.47, 0.02); s.bezierCurveTo(-0.47, 0.18, -0.43, 0.30, -0.45, 0.42); s.bezierCurveTo(-0.33, 0.44, -0.20, 0.50, 0, 0.62); s.bezierCurveTo(0.20, 0.50, 0.33, 0.44, 0.45, 0.42); s.bezierCurveTo(0.43, 0.30, 0.47, 0.18, 0.47, 0.02); s.bezierCurveTo(0.47, -0.36, 0.20, -0.56, 0, -0.66);
  return new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.05, bevelOffset: -0.02, bevelSegments: 4, curveSegments: 14 });
}
// what the eyes and the metal mirror indoors: a warm room, brighter toward the lamp
function indoors() { const w = 32, h = 16, d = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = i / (w - 1), v = j / (h - 1), k = Math.exp(-((u / 0.30) ** 2)) * Math.exp(-(((v - 0.70) / 0.17) ** 2)), b = v > 0.5 ? 1 - (v - 0.5) * 0.9 : 0.5, win = Math.exp(-(((u - 0.72) / 0.10) ** 2)) * Math.exp(-(((v - 0.64) / 0.09) ** 2)); d.set([(0.13 * b + 0.62 * k + 0.30 * win) * 255, (0.080 * b + 0.49 * k + 0.36 * win) * 255, (0.045 * b + 0.34 * k + 0.44 * win) * 255, 255], (j * w + i) * 4); } const t = new THREE.DataTexture(d, w, h); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

export class Cabin {
  constructor(app) {
    this.app = app; this.E = app.engine; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 1, 0.05, 40); this.cam.layers.enable(LAYER.NOMIRROR); this.shCam = new THREE.OrthographicCamera(-2.6, 2.6, 2.6, -2.6, 0.5, 14); this.shCam.layers.set(LAYER.SHADOW);
    this.wall = 0; this.list = []; this.items = []; this.t = 0; this.eye = new THREE.Vector3(); this.pan = 0; this.drag = [0, 0]; this.near = 0; this.focus = -1; this.fl = 1; this.poke = 0; this.ready = false; this.on = false; this.job = 0; this.sun = new THREE.Vector3(0.46, 0.42, 0.80).normalize(); this.kits = new Set(); this.v = new THREE.Vector3(); this.stir = true;
    const M = (v, f, u, o) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: u, ...o }), U = this.E.U;
    this.ru = { uPic: { value: null }, uBits: { value: null }, uView: { value: null }, uNoise: U.uNoise, uSh0: U.uSh0, uShM0: U.uShM0, uEye: { value: this.cam.position }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uOut: { value: new THREE.Vector3(1, 1, 1) }, uK: { value: new THREE.Vector4(1, 1, 0, 0) } };
    this.room = new THREE.Mesh(room(), M(ROOM_V, ROOM_F, this.ru)); this.room.frustumCulled = false; this.scene.add(this.room);
    this.wood = (r, g, b, m = 0) => M(WOOD_V, WOOD_F, { ...U, uWood: { value: app.hunt.wood }, uTone: { value: new THREE.Vector4(r, g, b, m) } }); this.mCast = M(CAST_V, SHF, {}, { side: THREE.DoubleSide, colorWrite: false });
    this.gBoard = board(); this.mBoard = this.wood(0.62, 0.44, 0.30); this.mBare = this.wood(0.30, 0.21, 0.15); this.mPeg = this.wood(0.85, 0.62, 0.42); this.gPeg = new THREE.CylinderGeometry(0.011, 0.014, 0.10, 12); this.gPeg.rotateX(Math.PI / 2); this.gTip = new THREE.CylinderGeometry(0.010, 0.010, 0.045, 12); this.gDisc = new THREE.CylinderGeometry(0.026, 0.028, 0.012, 28); this.gDisc.rotateX(Math.PI / 2); this.mDisc = MEDAL.map((c) => this.wood(...c, 1));
    this.lut = indoors();
  }
  // the order on the walls: what was hunted, the best first, then what is still missing, the easy ones first
  static order(s) { const worth = (k) => SPECIES[k].pay * (1 + s.best[k].score); return [...IDS.filter((k) => s.best[k]).sort((a, b) => worth(b) - worth(a)), ...IDS.filter((k) => !s.best[k])]; }
  get walls() { return Math.max(Math.ceil(IDS.length / ROOM), Math.ceil(this.app.save.s.guns.length / RACK.length)); }

  async enter() {
    if (this.on) return; this.on = true; this.t = 0; this.focus = -1; this.near = 0; this.pan = this.drag[0] = this.drag[1] = 0; const E = this.E, C = E.C, U = E.U, s = this.app.save.s, base = this.app.base; this.old = { therm: C.uTherm.value, bloom: C.uBloom.value, fog: U.uFog.value.clone(), cs: U.uCs.value.clone(), sh: U.uShP.value.clone(), lut: U.uSkyLut.value };
    const h = HOUR[s.last.time] || HOUR.noon; this.day = h[0]; this.ru.uTint.value.fromArray(h[1]); this.ru.uOut.value.fromArray(h[2]);
    try {
      if (!this.pics) this.pics = Promise.all([loadTexture(base + 'assets/menu/kulube.webp', { srgb: true, aniso: 4 }), loadTexture(base + 'assets/menu/kulube2.webp', { mip: false })]); const [a, b] = await this.pics; this.ru.uPic.value = a; this.ru.uBits.value = b;
      if (this.season !== s.last.season) { const t = await loadTexture(`${base}assets/menu/${s.last.season}.webp`, { srgb: true }); this.ru.uView.value?.dispose(); this.ru.uView.value = t; this.season = s.last.season; }
    } catch (e) { this.pics = null; console.warn('kulübe', e); }
    if (!this.on) return; this.ready = !!this.ru.uPic.value; this.hang(Math.min(this.wall, this.walls - 1)); this.hound();
  }
  leave() {
    if (!this.on) return; this.on = false; this.ready = false; this.job++; this.clear(true); this.dog?.dispose(); if (this.dog) this.scene.remove(this.dog.node); this.dog = null; const E = this.E, C = E.C, U = E.U, o = this.old; C.uTherm.value = 0; C.uBloom.value = o.bloom; U.uFog.value.copy(o.fog); U.uCs.value.copy(o.cs); U.uShP.value.copy(o.sh); U.uSkyLut.value = o.lut; if (E.sky) E.sky.lastKey = ''; E.shNew = true; this.app.sound.loop('ates', 0);
    // pictures and shapes that no hunt uses go out of the graphics memory; they come back by themselves when they are needed again
    const used = this.app.hunt?.fauna?.hides || {}; for (const k of this.kits) if (!Object.values(used).includes(k)) { k.tex?.dispose(); k.fly?.dispose(); k.shell?.dispose(); k.dense?.dispose(); k.wing?.dispose(); for (const l of k.lod) l.g.dispose(); } this.kits.clear();
  }
  clear(all) { for (const q of this.items) { if (q.kind === 'dog' && !all) continue; for (const n of q.nodes) this.scene.remove(n); q.body?.dispose(); q.free?.(); q.el = null; } this.items = all ? [] : this.items.filter((q) => q.kind === 'dog'); }

  // ---- one wall
  hang(i) {
    const s = this.app.save.s, L = Cabin.order(s).slice(i * ROOM, i * ROOM + ROOM), G = s.guns.filter((k) => GUN[k]).sort((a, b) => GUN[b].price - GUN[a].price).slice(i * RACK.length, (i + 1) * RACK.length), job = ++this.job; this.wall = i; this.focus = -1; this.clear(); this.stir = true;
    L.forEach((sp, k) => { const [x, y] = SLOTS[k], b = s.best[sp], q = { kind: b ? 'trophy' : 'gap', sp, best: b, x, y, w: 0.36, h: 0.42, nodes: [], at: k }; this.items.push(q); this.shield(q); });
    G.forEach((id, k) => { const [x, y] = RACK[k]; this.items.push({ kind: 'gun', id, x: x + 0.61, y, w: 0.66, h: 0.10, nodes: [] }); });
    this.app.ui.cabinWall?.(); this.fill(job);
  }
  mesh(g, m, x, y, z, cast = true) { const a = new THREE.Mesh(g, m); a.position.set(x, y, z); this.scene.add(a); if (!cast) return [a]; const b = new THREE.Mesh(g, this.mCast); b.position.copy(a.position); b.layers.set(LAYER.SHADOW); b.frustumCulled = false; this.scene.add(b); return [a, b]; }
  shield(q) { const L = this.mesh(this.gBoard, q.best ? this.mBoard : this.mBare, q.x, q.y - 0.02, -BACK + 0.012); for (const m of L) m.scale.set(0.36, 0.38, 0.36); q.nodes.push(...L); if (q.best) { const d = this.mesh(this.gDisc, this.mDisc[q.best.m] || this.mDisc[0], q.x, q.y - 0.228, -BACK + 0.044); q.nodes.push(...d); } }
  // the bodies come one after the other, the room is there at once
  async fill(job) {
    const base = this.app.base, live = () => this.on && this.job === job, turns = this.items.map((q) => (async () => { if (q.kind === 'trophy') { const S = SPECIES[q.sp]; q.kit = await (S.bird ? BirdKit : Hide).load(q.sp, base); } })().catch((e) => { console.warn('kupa', q.sp, e); }));
    for (let i = 0; i < this.items.length; i++) { const q = this.items[i]; await turns[i]; if (!live()) return; if (q.kind === 'gun') this.rifle(q); else if (q.kit) { this.kits.add(q.kit); if (SPECIES[q.sp].bird) this.bird(q); else this.head(q); } this.stir = true; await new Promise((k) => requestAnimationFrame(k)); if (!live()) return; }
    this.full = job;
  }
  look(sp, score) { const s = SPECIES[sp], t = (s.tone[this.season] || s.tone.any).slice(); return { fur: s.fur, grain: s.grain, scale: 1, shells: 18, deep: s.deep, hue: s.hue, even: s.even, tone: t }; }
  // an animal as far as the shoulders, coming out of its shield
  head(q) {
    const s = SPECIES[q.sp], H = q.kit, j = H.j, def = rigDef(s, H), look = this.look(q.sp), rack = q.best.score, m = { ...COMMON_MOUNT, ...MOUNT[q.sp] };
    if (s.horn) { const p = j.poll, lv = rack > 0.72 ? 2 : rack > 0.38 ? 1 : 0; look.horn = { geo: hornGeo(s.horn.kind, lv), size: mix(0.62, 1.12, rack) * (s.horn.scale || 1), at: [0, p[1] + s.horn.at[1] * s.h, p[2] + s.horn.at[2] * s.h], a: s.horn.a, b: s.horn.b }; }
    const span = Math.hypot(j.muz[1] - j.poll[1], j.muz[2] - j.poll[2]) + Math.hypot(j.poll[1] - j.neck[1], j.poll[2] - j.neck[2]); look.scale = 1;
    const b = new Beast(this.E, H, def, look), side = SLOTS[q.at][3], al = m.yaw * side, ca = Math.cos(al), sa = Math.sin(al); this.E.scene.remove(b.node); this.scene.add(b.node); b.under.visible = false;
    b.pose(20, { speed: 0, graze: 0, alert: 0, lie: 0, dead: 0, roll: 1, lookYaw: m.turn * side, lookPitch: 0, bend: 0, limp: -1, seed: 0.3, foot: [0, 0, 0, 0], hunch: 0, dog: { sit: 0, paw: 0, wag: 0, tail: 0, neck: m.neck } });
    // where the neck leaves the body goes to the middle of the shield; what lies behind the wall is hidden by it, the legs shrink to a point inside
    const O = b.rig.point(3, 0, j.neck[1], j.neck[2], [0, 0, 0]), zc = O[2] + m.cut * s.h, e = 1e-3, p = [0, 0, 0]; let hi = O[1] + span * 0.7, wide = 0; if (look.horn) { const h = look.horn; h.geo.computeBoundingBox(); const B = h.geo.boundingBox; for (const x of [B.min.x, B.max.x]) for (const y of [B.min.y, B.max.y]) for (const z of [B.min.z, B.max.z]) { b.rig.point(5, x * h.size + h.at[0], y * h.size + h.at[1], z * h.size + h.at[2], p); hi = Math.max(hi, p[1]); wide = Math.max(wide, Math.abs(p[0] * ca + (p[2] - zc) * sa)); } }
    // antlers must not reach the ceiling or the neighbour
    const k = Math.min(m.size / (span * 1.12), SLOTS[q.at][2] / (hi - O[1]), wide ? (q.sp === 'sigin' ? 0.52 : 0.42) / wide : 9); b.scale = k; b.node.scale.setScalar(k); q.reach = Math.max(0.70, (hi - O[1]) * k + 0.42, wide * k * 1.5); for (let i = 7; i < 23; i++) { b.bones[i * 3].set(e, 0, 0, 0); b.bones[i * 3 + 1].set(0, e, 0, O[1] - 0.10 * s.h); b.bones[i * 3 + 2].set(0, 0, e, zc - 0.25 * s.h); }
    b.node.rotation.y = al; b.node.position.set(q.x - sa * zc * k, q.y - m.low - O[1] * k + 0.02, -BACK + 0.02 - ca * zc * k); { b.rig.point(5, j.muz[0], j.muz[1], j.muz[2], p); const mx = (p[0] * ca + (p[2] - zc) * sa) * k; q.cx = q.x + (Math.min(-0.17, mx, -wide * k * 0.7) + Math.max(0.17, mx, wide * k * 0.7)) / 2; } b.detail(1, false, true, 1); b.u.uFur.value = (s.fur || 0.012) * 0.62; q.body = b; q.nodes.push(b.node); q.size = m.size;
  }
  // a bird with open wings, its back to the room
  bird(q) {
    const s = SPECIES[q.sp], span = q.kit.head.fly.span, sc = 0.80 / span, a = { state: 'fly', alt: 5, eff: 1, yaw: 0, bank: 0, vy: 0, speed: 10, seed: 0.3, goal: 1, t: 0, scale: sc, aware: 0, roll: 1, onWater: false, peck: false }, b = new Bird(this.E, q.kit, s, a), g = new THREE.Group(); this.E.scene.remove(b.node); g.add(b.node); this.scene.add(g); for (let i = 0; i < 40; i++) b.pose(0.1, a, 0); b.node.rotation.set(0, 0, 0);
    const t = q.x > 0 ? -0.55 : 0.55, f = new THREE.Vector3(Math.sin(t) * 0.94, Math.cos(t) * 0.94, 0.34).normalize(), up = new THREE.Vector3(0, 0, 1).addScaledVector(f, -f.z).normalize(), x = new THREE.Vector3().crossVectors(up, f); g.matrixAutoUpdate = false; g.matrix.makeBasis(x, up, f).setPosition(q.x, q.y, -BACK + 0.15); g.matrixWorldNeedsUpdate = true; q.body = b; q.nodes.push(g);
  }
  rifle(q) {
    const s = this.app.save.s, g = GUN[q.id], { geo, info } = buildGun(g, { scope: s.scope[q.id] || 'pu', bipod: !!s.gear.bipod && s.use.bipod !== false, supp: !!s.gear.supp && s.use.supp !== false }), m = gunMaterial(this.E, this.app.hunt.wood); gunSet(m, info); geo.computeBoundingBox(); const b = geo.boundingBox, L = this.mesh(geo, m, q.x - (b.min.x + b.max.x) / 2, q.y, -BACK + 0.075); L[0].frustumCulled = false; L[0].updateMatrixWorld(true); m.uniforms.uRoot.value.copy(L[0].matrixWorld).invert(); m.uniforms.uEye.value = this.cam.position; q.mat = m; q.nodes.push(...L); q.free = () => { geo.dispose(); m.dispose(); };
    for (const x of [q.x - 0.27, q.x + 0.23]) { q.nodes.push(...this.mesh(this.gPeg, this.mPeg, x, q.y - 0.055, -BACK + 0.05), ...this.mesh(this.gTip, this.mPeg, x, q.y - 0.040, -BACK + 0.098)); }
  }
  async hound() {
    const K = await Hound.load(this.app.base); if (!K || !this.on || this.dog) return;
    this.want = { speed: 0, graze: 0, alert: 0, lie: 1, dead: 0, roll: 1, lookYaw: 0, lookPitch: 0, bend: 0, limp: -1, seed: 0.4, foot: [0, 0, 0, 0], hunch: 0, dog: { sit: 0, paw: 0, wag: 0.15, tail: 0, neck: null } }; this.redress(); this.items.push({ kind: 'dog', x: 0.05, y: FLOOR + 0.25, z: -3.2, w: 0.55, h: 0.30, nodes: [] }); this.stir = true;
  }
  // the coat was changed
  redress() { const c = this.app.save.s.dog?.coat || 'kahve'; if (this.dog) { if (c === this.coat) return; this.dog.dispose(); this.scene.remove(this.dog.node); } this.coat = c; const b = this.dog = Hound.dress(this.E, c); this.E.scene.remove(b.node); this.scene.add(b.node); b.node.position.set(0.02, FLOOR, -3.28); b.node.rotation.y = 0.95; b.detail(1, this.E.qName !== 'low', false, 1); b.under.visible = true; b.pose(20, this.want); this.stir = true; }

  // ---- the finger
  // where a point of the room lies on the page
  spot(x, y, z = -BACK) { const v = this.v.set(x, y, z).project(this.cam); return [(v.x * 0.5 + 0.5) * this.W, (0.5 - v.y * 0.5) * this.H]; }
  hit(px, py) { let best = null, bd = 1; for (const q of this.items) { const a = this.spot(q.x - q.w, q.y + q.h, q.z), b = this.spot(q.x + q.w, q.y - q.h, q.z), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, d = Math.max(Math.abs(px - cx) / Math.max(20, (b[0] - a[0]) / 2), Math.abs(py - cy) / Math.max(18, (b[1] - a[1]) / 2)); if (d < bd) { bd = d; best = q; } } if (best) return best; const f = this.spot(1.55, -0.38, -3.02); return Math.hypot(px - f[0], py - f[1]) < 70 ? { kind: 'fire' } : null; }
  // the names follow what they belong to
  tag(now) { if (!this.W || !this.on) return; for (const q of this.items) if (q.el) { const p = this.spot(q.x, q.y - 0.335), x = Math.round(p[0] * 2) / 2, y = Math.round(p[1] * 2) / 2; if (now || q.px !== x || q.py !== y) { q.px = x; q.py = y; q.el.style.transform = `translate(${x}px, ${y}px) translateX(-50%)`; } } }
  turn(dx, dy) { const k = this.focus >= 0 ? 0.0016 : 0.0011; this.drag[0] = cl(this.drag[0] - dx * k, -0.34, 0.34); this.drag[1] = cl(this.drag[1] + dy * k, -0.12, 0.16); this.pan = cl(this.pan - dx / Math.max(1, this.W), -1, 1); }
  see(q) { this.focus = q ? this.items.indexOf(q) : -1; this.drag[0] = this.drag[1] = 0; }

  // ---- every frame
  render(dt, W, H) {
    if (!this.ready || !this.E.rt) return; const E = this.E, C = E.C, U = E.U, c = this.cam, r = E.r; this.t += dt; this.W = W; this.H = H; const t = this.t, q = this.items[this.focus], D = this.drag;
    // the eye: it breathes a little, follows the finger, and steps up to what is looked at
    this.near += ((q ? 1 : 0) - this.near) * soft(dt, 7); const n = this.near, a = W / H, tv = Math.min(TV, (0.7314 * 0.95) / a); if (q) this.aim = q.kind === 'dog' ? [0.04, FLOOR + 0.33, 1.06 / (2 * tv), q.z] : [q.cx ?? q.x, q.y + 0.05, Math.min(2.3, Math.max(1.42, (q.reach || 0.92) / (2 * tv))), -BACK]; const A = this.aim || [0, 0, 1.4, -BACK], side = W > H ? 0.42 * tv * a * A[2] : 0;
    const x0 = 0.07 * Math.sin(t * 0.21) + (n < 0.5 ? D[0] * 0.75 : D[0] * 1.3), y0 = 0.02 * Math.sin(t * 0.27 + 1) + D[1]; c.position.set(mix(x0, A[0] + side + x0 * 0.8, n), mix(y0, A[1] + y0 * 0.8, n), mix(0, A[3] + A[2], n)); c.fov = (Math.atan(tv) * 360) / Math.PI; c.aspect = a;
    const more = Math.max(0, 0.7314 * 0.97 - tv * a); this.wide = more > 0.12; const sh = this.pan * more * (1 - n) - (c.position.x / 4.2) * (1 - n); c.setViewOffset(W, H, (sh / (2 * tv * a)) * W, (c.position.y / 4.2 / (2 * tv)) * H * (1 - n), W, H); c.updateMatrixWorld(); if (n < 0.4) this.tag(); // the wall stays where it is while the eye moves
    if (!this.hold) for (const k of [0, 1]) D[k] *= 1 - soft(dt, 0.9);
    // the fire
    const f0 = Math.sin(t * 9.1) * 0.35 + Math.sin(t * 13.7 + 1.3) * 0.25 + Math.sin(t * 5.3 + 0.4) * 0.4; this.poke = Math.max(0, this.poke - dt * 0.8); this.fl = 1 + f0 * 0.09 + this.poke * 0.35; this.ru.uK.value.set(this.day, this.fl, t, n); this.app.sound.loop('ates', 0.34 + this.poke * 0.3);
    // its light and the light of the room on what hangs there
    const d = this.day, k = mix(0.66, 1, d), w = 1 + f0 * 0.018; U.uSun.value.copy(this.sun); U.uSunCol.value.set(3.9 * k * w, 3.2 * k * w, 2.42 * k * w); U.uAmbUp.value.set(1.05 * k, 0.92 * k, 0.78 * k); U.uAmbSide.value.set(1.0 * k * w, 0.80 * k * w, 0.60 * k * w); U.uAmbDown.value.set(0.52 * k * w, 0.34 * k * w, 0.20 * k * w); U.uFog.value.set(0, 1, 0, 0); U.uCs.value.z = 0; U.uSkyLut.value = this.lut; U.uThermal.value = 0; U.uCam.value.copy(c.position); U.uExposure.value = 1; U.uTime.value += dt; U.uShP.value.z = 1;
    C.uExp.value = 1; C.uTherm.value = -1; C.uScope.value.w = 0; C.uHurt.value.x = 0; C.uRush.value.z = 0; C.uWhite.value = 0; C.uShaft.value.set(0, 0, 0); C.uBloom.value = 0.11; C.uFade.value = Math.min(1, t * 3);
    if (this.dog) this.rest(dt); for (const i of this.items) if (i.mat) { i.mat.uniforms.uKey.value.set(0.9 * k, 0.86 * k, 0.8 * k); i.mat.uniforms.uShade.value = 1; }
    const fur = E.qName !== 'low', b = q?.body; for (const i of this.items) if (i.body?.shell) i.body.shell.visible = fur && i.body === b;
    r.info.reset(); if (this.stir || this.shFor !== E.sh[0]) this.shade(); r.setRenderTarget(E.rt); r.clear(true, true, false); r.render(this.scene, c); E.glow(); E.show(); C.uFade.value = 1;
  }
  // the dog lies by the fire, looks about, and wags when it is spoken to
  rest(dt) { const w = this.want, D = w.dog, t = this.t; this.joy = Math.max(0, (this.joy || 0) - dt); D.wag += ((this.joy > 0 ? 1 : 0.06) - D.wag) * soft(dt, 5); const look = Math.sin(t * 0.23) + 0.6 * Math.sin(t * 0.61 + 2); w.lookYaw = this.joy > 0 ? -0.22 : cl(look * 0.75, -0.9, 0.7); w.lookPitch = this.joy > 0 ? 0.25 : 0.04 * Math.sin(t * 0.5); w.alert = this.joy > 0 ? 0.6 : 0; this.dog.pose(dt, w); }
  pet() { this.joy = 3.2; const S = this.app.sound; S.play('kopek', { vol: 0.5, rate: 1.04 }); }
  crackle() { this.poke = 1; this.app.sound.play('ates', { vol: 0.7, rate: 1.15 }); }
  // shadows are drawn again only when something was hung up
  shade() {
    const E = this.E, c = this.shCam, s = this.sun, m = new THREE.Matrix4().lookAt(s, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.stir = false; this.shFor = E.sh[0]; c.position.set(-0.3, 0.25, -BACK + 0.6).addScaledVector(s, 6); c.quaternion.setFromRotationMatrix(m); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const B = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), M = E.U.uShM0.value.multiplyMatrices(B, c.projectionMatrix).multiply(c.matrixWorldInverse); M.elements[14] -= 0.0011; this.scene.updateMatrixWorld(true); E.r.setRenderTarget(E.sh[0]); E.r.clear(true, true, false); E.r.render(this.scene, c); E.U.uShP.value.x = 1 / E.q.sh[0];
  }
}
