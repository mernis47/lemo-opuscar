// The game of staying alive: the hunter begins with nothing but an axe. Wood, stones, sand and plants are gathered by hand; from them come a fire, a shelter, in the end a bow, and only then the hunt.
import * as THREE from '../lib/three.module.js';
import { Woods, TREES, CUT_AT } from './woods.js';
import { Timber, Chips } from './timber.js';
import { Tools } from './tools.js';
import { Camp, PLANS, total, next } from './build.js';
import { PROP } from './tile-build.js';
import { Bullet, air } from './ballistics.js';
import { COMMON, SHADOW } from './glsl.js';
import { mulberry } from './noise.js';
import { LAYER } from './engine.js';
import { _, gems } from './i18n.js';
import { compassName } from './hud.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2, R = Math.random, CH = 256;
// what can be carried: name, how much of it, picture
export const BAG = { log: ['Kütük', 10, 'log'], stick: ['Dal', 30, 'stick'], fibre: ['Lif', 20, 'fibre'], stone: ['Taş', 20, 'stone'], sand: ['Kum', 10, 'sand'], hide: ['Deri', 10, 'hide'], raw: ['Çiğ et', 8, 'raw'], meat: ['Pişmiş et', 8, 'meat'], berry: ['Meyve', 12, 'berry'], arrow: ['Ok', 20, 'arrow'] };
export const CRAFT = {
  bow: { name: 'Yay', icon: 'bow', need: [['stick', 3], ['fibre', 3]], once: 1 },
  arrow: { name: '4 ok', icon: 'arrow', need: [['stick', 2], ['stone', 2], ['fibre', 1]], gives: 4 },
  flask: { name: 'Su matarası', icon: 'flask', need: [['hide', 2], ['fibre', 1]], once: 1 },
  coat: { name: 'Deri yelek', icon: 'hide', need: [['hide', 4], ['fibre', 2]], once: 1 }
};
// what comes next: picture, aim, what counts, how often, diamonds, how it is done
export const GOALS = [
  ['axe', 'Bir ağaç kes', 'tree', 1, 100, 'Bir ağaca yaklaş ve balta düğmesini basılı tut.'],
  ['stone', '4 taş topla', 'stone', 4, 100, 'Yerdeki taşlara yaklaş ve düğmeye bas. Beyaz halka alacağın şeyi gösterir.'],
  ['flame', 'Kamp ateşi yak', 'fire', 1, 200, 'Çekiç düğmesine dokun, kamp ateşini seç ve önüne kur. 4 taş ve 4 dal ister.'],
  ['drop', 'Gölden su iç', 'drink', 1, 100, 'Suya yürü ve düğmeye bas. Kışın önce baltayla buzu kır.'],
  ['berry', 'Kırmızı meyve topla', 'berry', 3, 150, 'Kırmızı meyveli çalıları ara. Yemek düğmesiyle yersin.'],
  ['camp', 'Bir çardak kur', 'lean', 1, 500, 'Çardak 3 kütük, 8 dal ve 6 lif ister. Lif, otlardan ve eğreltilerden çıkar.'],
  ['bed', 'Geceyi çardakta geçir', 'night', 1, 300, 'Hava kararınca çardağa gir ve uyu. Yanında ateş yanarsa üşümezsin.'],
  ['bow', 'Kendine bir yay yap', 'bow', 1, 300, 'Çekiç düğmesine dokun. Yay 3 dal ve 3 lif ister.'],
  ['arrow', '4 ok yap', 'made', 4, 200, 'Oklar dal, taş ve lifle yapılır. Attığın oku yanına gidince geri alırsın.'],
  ['paw', 'Yayla bir hayvan avla', 'kill', 1, 800, 'Çömelip 30 metreye kadar yaklaş. Düğmeyi basılı tutunca yay gerilir, bırakınca ok gider.'],
  ['meat', 'Eti ateşte pişir', 'cook', 1, 200, 'Avını baltayla parçala, sonra eti yanan ateşe götür.'],
  ['sand', '6 kum topla', 'sand', 6, 200, 'Kum göl kıyısında olur. Kulübe duvarlarının arası onunla kapanır.'],
  ['cabin', 'Bir kulübe kur', 'hut', 1, 3000, 'Kulübe 20 kütük, 10 dal, 8 taş ve 6 kum ister. Malzemeyi birkaç seferde taşıyabilirsin.'],
  ['hearth', 'Kulübene ocak yap', 'hearth', 1, 1000, 'Ocak yağmurda sönmez ve odunu çok daha yavaş yakar.'],
  ['sun', '7 gün hayatta kal', 'day', 7, 5000, '']
];
// the bow counts as the rifle of this game. cut: an arrow cuts, so its small force does as much as that of a bullet so many times stronger
export const BOW = { id: 'bow', name: 'Yay', v0: 64, g: 25, bc: 0.034, d: 7, kg: 0.8, mag: 1, loud: 40, range: 60, moa: 0, energy: 51, cut: 25 };
const NEAR = 25, FAR = 46; // metres at which the arrow meets the dot when nothing is there, and the farthest the hand allows for
const FULL = { stone: 'stone', stick: 'stick', fibre: 'fibre', berry: 'berry', sand: 'sand' }, MAKES = { fire: 1, lean: 1, bow: 1, made: 1, hut: 1, hearth: 1 };
export const fresh = (e) => ({ v: 1, e, seed: 100 + Math.floor(R() * 899000), d: 1, day: 1, dead: {}, h: null, w: '', b: 0, x: null, z: 0, y: 0, x0: 0, z0: 0, hp: 100, food: 84, water: 70, warm: 96, wet: 0, sips: 0, bag: {}, own: {}, hand: 'axe', cut: [], gone: {}, ate: {}, made: [], lie: [], stuck: [], did: {}, goal: 0, paid: 0, told: 0, guests: [], a: null });
export const paid = (S, i) => !!((S.paid >> i) & 1);
const CALL = { karaca: 'karaca', alageyik: 'geyik2', geyik: 'geyik', ren: 'geyik2', domuz: 'domuz' }, PREY = ['karaca', 'karaca', 'alageyik', 'tavsan'], PREY2 = ['karaca', 'alageyik', 'alageyik', 'geyik', 'ren', 'domuz', 'tavsan'];
const line = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[2] - a[2], t = cl(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a[0] + dx * t - x, a[2] + dz * t - z); };

// ---- red berries on some of the bushes
const BV = /* glsl */ `
in vec4 iA; out vec3 vP; out vec3 vN;
${COMMON}
void main(){ vec3 p = iA.xyz + position * iA.w; vP = p; vN = position; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const BF = /* glsl */ `
precision highp float; in vec3 vP; in vec3 vN; out vec4 o;
${COMMON}
${SHADOW}
void main(){ vec3 N = normalize(vN), v = normalize(uCam - vP); float r = fract(sin(dot(floor(vP.xz * 14.0), vec2(12.9, 78.2))) * 43758.5); vec3 a = mix(vec3(0.42, 0.020, 0.014), vec3(0.62, 0.075, 0.020), r); float sh = sunShadow(vP, N); vec3 c = a * (uSunCol * max(dot(N, uSun), 0.0) * sh + ambient(N) * 0.8 + fireOn(vP, N)) / PI + uSunCol * sh * pow(max(dot(reflect(-v, N), uSun), 0.0), 38.0) * 0.05 + ambient(reflect(-v, N)) / PI * 0.045; o = vec4(uThermal > 0.5 ? thermal(a, 0.0) : hazeOnly(c, vP), 1.0); }`;
const MOST = 380, bears = (x, z) => { const s = Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233) * 43758.5453; return s - Math.floor(s) < 0.42; };
class Fruit {
  constructor(E, W) {
    this.E = E; this.W = W; const s = new THREE.IcosahedronGeometry(1, 1), g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', s.attributes.position); this.A = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); g.setAttribute('iA', this.A); g.instanceCount = 0; this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BV, fragmentShader: BF, uniforms: E.U }); this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; this.m.matrixAutoUpdate = false; this.m.renderOrder = 5; this.m.visible = false; this.m.layers.set(LAYER.NOMIRROR); E.scene.add(this.m);
    const G = W.plants.kits[7].lod[0], p = G.attributes.position, q = G.attributes.aInfo, I = G.index, r = mulberry(9), L = []; let hi = 0; for (let k = 0; k < p.count; k++) hi = Math.max(hi, p.getY(k)); for (let i = 0; i < 1600 && L.length < 13; i++) { const t = Math.floor(r() * (I ? I.count : p.count) / 3) * 3, v = [0, 1, 2].map((j) => (I ? I.getX(t + j) : t + j)); if (v.some((k) => q.getX(k) <= 0.5)) continue; const c = ['getX', 'getY', 'getZ'].map((f) => v.reduce((s, k) => s + p[f](k), 0) / 3); if (c[1] < 0.35 || c[1] > hi * 0.80 || L.some((o) => Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2]) < 0.34)) continue; L.push([c[0] * 0.95, c[1] * 0.95, c[2] * 0.95]); } this.at = []; for (const o of L) for (let i = 0; i < 4; i++) this.at.push([o[0] + (r() - 0.5) * 0.075, o[1] - r() * 0.05, o[2] + (r() - 0.5) * 0.075, 0.013 + r() * 0.005]);
  }
  // full: whether a bush still has its berries
  lay(x, z, full) {
    const O = this.W.origin, a = this.A.array, L = []; this.W.plants.near(x, z, 34, (T, k, dx, dz) => { if (T[k + 5] === 7 && T[k + 3] > 0.5 && bears(T[k], T[k + 2]) && full(T[k], T[k + 2])) L.push([Math.hypot(dx, dz), T, k]); }); L.sort((p, q) => p[0] - q[0]); let n = 0; for (const [, T, k] of L) { if (n + this.at.length > MOST) break; const c = Math.cos(T[k + 4]), s = Math.sin(T[k + 4]), S = T[k + 3]; for (const p of this.at) { a[n * 4] = T[k] - O.x + (c * p[0] - s * p[2]) * S; a[n * 4 + 1] = T[k + 1] + p[1] * S; a[n * 4 + 2] = T[k + 2] - O.z + (s * p[0] + c * p[2]) * S; a[n * 4 + 3] = p[3]; n++; } } this.g.instanceCount = n; this.m.visible = n > 0; this.A.needsUpdate = true;
  }
  dispose() { this.E.scene.remove(this.m); this.g.dispose(); this.mat.dispose(); }
}

const D3 = [0, 0, 0], VA = new THREE.Vector3(), VB = new THREE.Vector3();
export class Wild {
  // S: how the game stands (fresh, above), part of the save
  constructor(H, S) {
    const E = H.E, W = H.world, snow = W.S.snow > 0, bark = W.plants.TU.uBark.value; Object.assign(this, { H, S, W, P: H.pl, snd: H.snd, snow, t: 0, act: null, blow: null, held: false, first: false, cool: 0, dr: 0, pull: false, site: null, flash: {}, said: {}, lie: [], stuck: [], holes: [], later: [], fresh: new Map(), h0: W.hour, dirty: true, zoom: 1, tk: 0, day0: S.d }); W.wildOn = true;
    this.tim = new Timber(E, W, bark, snow, 520); this.thin = new Timber(E, W, bark, snow, 760, 7); this.chips = new Chips(E, W); this.fruit = new Fruit(E, W); for (const k in S.gone) if (S.d - S.gone[k] > 3) delete S.gone[k]; for (const k in S.ate) if (S.d - S.ate[k] > 1) delete S.ate[k];
    this.camp = new Camp(H, S.made, this.tim, this.thin, this.chips); for (const k in S.gone) this.camp.gone.set(k, 1);
    this.woods = new Woods(H, S.cut, { keep: (x, z) => S.made.some((m) => Math.hypot(m.x - x, m.z - z) < 4.5), crack: (t) => this.crack(t), crash: (t, v) => this.crash(t, v), shed: (t, dt) => this.shed(t, dt), logs: (t) => this.logs(t) });
    const T = this.T = new Tools(E, H.wp.mat.uniforms.uWood.value, H.wp.mat.uniforms.uCamo); T.id = S.hand === 'bow' && S.own.bow ? 'bow' : 'axe'; for (const q of S.lie) this.lay(q); for (const q of S.stuck) this.stuck.push({ p: q.slice(0, 3), d: q.slice(3, 6) });
    const P = this.P; P.wall = (x, z) => { const p = this.woods.hold(x, z); return this.camp.hold(p[0], p[1], P.stance); }; P.heal = 0;
  }
  dispose() { const P = this.P; P.wall = null; P.heal = 1; this.snd.loop('ates', 0); this.woods.dispose(); this.camp.dispose(); for (const o of [this.tim, this.thin, this.chips, this.fruit, this.T]) o.dispose(); }

  // a dry, gentle place with water in sight and wood all around
  static place(W, seed) {
    const L = W.land, r = mulberry(seed + 5); let best = null, bv = -1e9; for (let i = 0; i < 4200; i++) {
      const a = i * 2.39996 + seed, D = 44 * Math.sqrt(i), x = Math.cos(a) * D, z = Math.sin(a) * D, h = L.height(x, z); if (h < 0.9 || h > 8) continue; const sl = Math.hypot(L.height(x + 6, z) - L.height(x - 6, z), L.height(x, z + 6) - L.height(x, z - 6)) / 12; if (sl > 0.16) continue; let w = 0, wa = 0; for (let k = 0; k < 14 && !w; k++) for (const d of [34, 52, 74]) if (L.height(x + Math.sin(k * 0.449) * d, z + Math.cos(k * 0.449) * d) < -0.7) { w = d; wa = k * 0.449; break; } if (!w) continue;
      let f = 0; for (let k = 0; k < 8; k++) { const q = 18 + (k & 1) * 20, X = x + Math.sin(k * 0.785) * q, Z = z + Math.cos(k * 0.785) * q, hh = L.height(X, Z); if (hh > 0.5) f += L.forest(X, Z, hh, 0.1) / 8; } const v = 2 - Math.abs(f - 0.42) * 3.2 - Math.abs(w - 52) / 70 - sl * 3 - D / 2600 + r() * 0.2; if (v > bv) { bv = v; best = { x, z, yaw: wa + 0.35 }; } if (bv > 1.72 && i > 200) break;
    } return best || { x: 0, z: 0, yaw: 0 };
  }

  // a new game: the first look goes to the water, past no tree right in front of the eyes
  clear() {
    const W = this.W, P = this.P, S = this.S, L = W.land, r = mulberry(S.seed); let b = null, bv = 1e9; for (let i = 0; i < 90; i++) {
      const a = r() * TAU, D = i ? 3 + r() * 20 : 0, x = S.x0 + Math.cos(a) * D, z = S.z0 + Math.sin(a) * D, h = L.height(x, z); if (h < 0.7) continue; let sea = 200, sa = 0; for (let k = 0; k < 20; k++) for (let d = 8; d < 130; d += 6) if (L.height(x + Math.sin(k * 0.314) * d, z + Math.cos(k * 0.314) * d) < -0.5) { if (d < sea) { sea = d; sa = k * 0.314; } break; }
      const yaw = sa + (r() - 0.5) * 0.7, f = [Math.sin(yaw), Math.cos(yaw)]; let v = Math.abs(sea - 42) * 0.02 + (sea > 150 ? 6 : 0); W.plants.near(x, z, 26, (T, k, dx, dz) => { const d = Math.hypot(dx, dz) || 1, c = (dx * f[0] + dz * f[1]) / d; if (d < 3.2) v += 5; if (c > 0.80) v += d < 9 ? 3.5 : d < 16 ? 1 : 0.3; }); if (v < bv) { bv = v; b = { x, z, yaw }; } } if (!b) return; P.place(b.x, b.z, b.yaw); P.pitch = -0.02; S.x0 = b.x; S.z0 = b.z;
  }

  // ---------------------------------------------------------------- the bag, the aims
  has(k) { return this.S.bag[k] || 0; }
  room(k) { return BAG[k][1] - this.has(k); }
  give(k, n = 1, count = true) { const B = this.S.bag, m = Math.min(n, this.room(k)); if (m < n) this.say('full', _('Çanta dolu: {0}', _(BAG[k][0])), 5); if (m <= 0) return 0; B[k] = this.has(k) + m; this.flash[k] = this.t; if (count) this.mark(k, m); return m; }
  use(k, n = 1) { this.S.bag[k] = Math.max(0, this.has(k) - n); this.flash[k] = this.t; }
  // k: which line; the same one does not come again within gap seconds
  say(k, text, gap = 4, sec = 3) { if (this.t - (this.said[k] ?? -99) < gap) return; this.said[k] = this.t; this.H.hud.note(text, sec); }
  mark(k, n = 1) { const D = this.S.did; D[k] = (D[k] || 0) + n; this.goalT = Math.max(this.goalT || 0, this.t + 0.5); }
  aims() {
    const S = this.S, h = this.H.hud; if (this.t < (this.goalT || 0)) return; const i = GOALS.findIndex((q, k) => !paid(S, k) && (S.did[q[2]] || 0) >= q[3]); if (i >= 0) { const G = GOALS[i]; S.paid |= 1 << i; S.goal = this.aim(); this.goalT = this.t + 2.6; const s = this.H.save.s; s.money += G[4]; s.stats.earned += G[4]; this.snd.play('coin', { vol: 0.6 }); h.unhint(); h.note(_('{0}: tamam, {1}', _(G[1]), gems(G[4], '+')), 3.2); this.H.save.touch(); return; }
    S.goal = this.aim(); const G = GOALS[S.goal]; if (G && !((S.told >> S.goal) & 1) && !h.hintEl && !h.cardEl && this.t > 1.2) { S.told |= 1 << S.goal; if (G[5]) h.hint(_(G[5]), _('Tamam'), null, 20); }
  }
  // the first aim that is still open; the night in the shelter is one only when it gets dark
  aim() { const S = this.S, H = this.W.hour, i = GOALS.findIndex((G, k) => !paid(S, k) && (G[2] !== 'night' || H > 16.5 || H < 5)); return i < 0 ? GOALS.length : i; }
  // game comes close when there is none left: quickly for somebody with a bow, now and then for the others
  game() {
    if ((this.gmT = (this.gmT ?? 5) - 0.09) > 0) return; this.gmT = 4; const P = this.P, H = this.H, S = this.S; if (S.d > 2 && !((S.told >> 20) & 1) && !H.hud.hintEl && !H.hud.cardEl) { S.told |= 1 << 20; H.hud.hint(_('Kurtlar ateşe yaklaşmaz. Saldırırlarsa ateşin yanına koş ya da baltayla vur.'), _('Tamam'), null, 20); } if (P.swim) return; if (H.fauna.list.some((a) => a.alive && !a.sp.bird && !a.sp.fierce && a.far < 260)) { this.idle = 0; return; }
    this.idle = (this.idle || 0) + 4; if (this.idle < (S.own.bow ? 28 : 200)) return; this.idle = 0; const h = H.fauna.visit(P.x, P.z, S.d < 3 ? PREY : PREY2, 85, 140, P.yaw), a = h?.lead; if (!a || !S.own.bow) return; this.after(1.5, () => { const k = CALL[a.sp.id]; if (!a.alive) return; this.snd.at(k || 'dal', a.x, a.z, H.ear, { ref: k ? 60 : 40, vol: 0.9, now: 1 }); this.say('game', _('Bir hışırtı duydun: {0}, {1} yönünde.', _(a.sp.name), compassName(Math.atan2(a.x - P.x, a.z - P.z))), 20, 4); });
  }

  // ---------------------------------------------------------------- buttons. True: nobody else needs to look at it
  key(a, on) {
    const P = this.P, T = this.T; if (['menu', 'mic', 'stance'].includes(a)) return false; if (a === 'fire') { this.held = on; if (on) { this.first = true; if (!this.act && !this.site && T.id === 'bow' && !T.next && !P.swim) { if (this.has('arrow')) { this.pull = true; this.snd.play('ger', { vol: 0.5, rate: 1.15 }); } else this.say('none', _('Okun kalmadı'), 2); } } else if (this.pull) { this.pull = false; if (this.dr > 0.45) this.loose(); } return true; }
    if (!on) return true; if (a === 'aim') { if (this.site) { this.site = this.camp.site = null; this.dirty = true; } else this.H.app.craft(); } else if (a === 'reload') { if (this.S.own.bow) this.swap(T.id === 'bow' ? 'axe' : 'bow'); } else if (a === 'med') this.eat(); return true;
  }
  swap(id) { if (this.T.id === id && !this.T.next) return; this.T.take(id); this.S.hand = id; this.pull = false; this.snd.play('grass1', { vol: 0.3, rate: 0.8 }); }
  // what would be eaten or drunk now
  get bite() { const S = this.S, f = S.own.flask && S.sips > 0; if (f && S.water < 72 && S.water <= S.food) return 'flask'; if (S.food < 93) { if (this.has('meat')) return 'meat'; if (this.has('berry')) return 'berry'; } return f && S.water < 90 ? 'flask' : null; }
  eat() {
    const k = this.bite, S = this.S; if (!k || this.t < (this.eatT || 0)) return; this.eatT = this.t + 0.7; if (k === 'flask') { S.sips--; S.water = Math.min(100, S.water + 30); this.snd.play('yut', { vol: 0.7 }); return; } this.use(k); S.food = Math.min(100, S.food + (k === 'meat' ? 36 : 9)); if (k === 'berry') S.water = Math.min(100, S.water + 3); else this.P.hp = Math.min(100, this.P.hp + 4); this.snd.play('ye', { vol: 0.6, rate: k === 'meat' ? 0.95 : 1.15 }); this.mark('eat');
  }

  // ---------------------------------------------------------------- what the hands can do here
  after(t, f) { this.later.push([this.t + t, f]); }
  seek() {
    const P = this.P, W = this.W, S = this.S, F = this.H.fauna, H = this.H, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), bow = (this.T.next || this.T.id) === 'bow', low = P.pitch < -0.22, df = P.pitch < -0.2 ? cl(P.eye / Math.tan(-P.pitch), 0.45, 2.1) : 1.35, X = P.x + fx * df, Z = P.z + fz * df; let best = null, bv = 1e9;
    const put = (v, o) => { const f = FULL[o.k]; if (f && this.room(f) <= 0) { v += 3; o.no = _('Çanta dolu: {0}', _(BAG[f][0])); } if (v < bv) { bv = v; best = o; } }, see = (x, z) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 1e-3; return [d, (dx * fx + dz * fz) / d]; }; if (P.swim || !P.alive) return null;
    for (const a of F.list) {
      if (a.sp.bird && a.alive) continue; const [d, c] = see(a.x, a.z), L = a.sp.h * a.scale; if (a.state === 'dead') { if (!a.skinned && d < 1.35 + L * 0.8 && (c > 0 || d < 0.8)) put(-1 + d * 0.3, { k: 'skin', icon: 'axe', word: 'Parçala', at: [a.x, a.y + L * 0.3, a.z], axe: 1, p: (a.skin || 0) / 3, hit: () => this.skin(a) }); }
      else if ((!bow || a.state === 'dying') && d < 2.1 + L * 0.7 && c > 0.5) put(-5, { k: 'hack', icon: 'axe', word: 'Vur', at: [a.x, a.y + L * 0.7, a.z], axe: 1, hit: () => this.hack(a) });
    }
    const roof = this.camp.roofed(P.x, P.z, P.stance > 0), night = W.hour > 17.4 || W.hour < 5; if (roof && (!bow || low || (night && !F.list.some((a) => a.alive && a.sp.fierce && a.far < 45)))) put(1.7, { k: 'bed', icon: 'bed', word: night ? 'Uyu' : 'Dinlen', at: null, t: 2, go: () => { if (this.first) this.H.app.nap(night); } });
    if (bow && !low) return best; // with the bow in hand only what lies at the feet, and the bed at night
    for (const m of S.made) {
      const [d, c] = see(m.x, m.z), q = PLANS[m.k], r = Math.hypot(...q.half); if (!this.camp.done(m)) { if (d < Math.max(r + 1.5, q.reach + 0.7) && (c > 0.1 || d < r)) { const k = next(m); put((this.has(k) ? -0.8 : 1.6) + d * 0.1, { k: 'build', icon: BAG[k][2], word: 'Kur', at: [m.x, m.y + (q.hot ? 0.3 : 1.1), m.z], p: m.n / total(m.k), t: 0.30, no: this.has(k) ? null : _('Gerekli: {0}', `${_(BAG[k][0])} ×${this.lack(m, k)}`), go: () => this.piece(m, k) }); } }
      else if (q.hot && d < 2.3 && c > 0.3) put(0.2 + d * 0.2, this.tend(m));
    }
    const t = bow ? null : this.woods.find(P.x, P.z, fx, fz, 1.75); if (t && this.T.next !== 'bow') { const [d, c] = see(t.x, t.z); put(d - t.r + (1 - c) * 3 + 0.2, { k: 'tree', icon: 'axe', word: 'Kes', at: [t.x, t.y + CUT_AT, t.z], axe: 1, p: t.hits / t.need, tree: t, hit: () => this.chop(t) }); }
    const far = (x, z) => { const [d, c] = see(x, z); return d < 2.15 && (c > 0.25 || d < 0.75) ? Math.hypot(x - X, z - Z) : 9; };
    for (const c of W.plants.chunks.values()) if (c.own && P.x > c.x - 3 && P.x < c.x + CH + 3 && P.z > c.z - 3 && P.z < c.z + CH + 3) {
      const A = c.props; for (let k = 0; k < c.own.length; k += 8) { const x = A[k], z = A[k + 2]; if (Math.abs(x - P.x) > 2.3 || Math.abs(z - P.z) > 2.3) continue; const kd = A[k + 5], s = A[k + 3], v = far(x, z); if (v > 8) continue; const at = [x, A[k + 1] + 0.12, z];
        if ((kd === PROP.ROCK_B && s < 0.46) || (kd === PROP.ROCK_C && s < 0.8)) put(v + 0.1, { k: 'stone', icon: 'stone', word: 'Al', at, t: 0.42, go: () => this.grab('stone', 1, c, k, 'tas' + (R() < 0.5 ? 0 : 1), 0.7) });
        else if (kd === PROP.BRANCH) put(v, { k: 'stick', icon: 'stick', word: 'Al', at, t: 0.42, go: () => this.grab('stick', 2, c, k, 'dal', 0.5) });
        else if (kd === PROP.FERN || kd === PROP.HERB || kd === PROP.REED) put(v + (t && !low ? 2 : 0.75), { k: 'fibre', icon: 'fibre', word: 'Topla', at: [x, A[k + 1] + 0.3, z], t: 0.42, go: () => this.grab('fibre', 1, c, k, 'grass' + Math.floor(R() * 4), 0.6) }); }
    }
    W.plants.near(P.x, P.z, 2.7, (T, k) => { if (T[k + 5] !== 7) return; const x = T[k], z = T[k + 2], [d, c] = see(x, z); if (d < 2.5 && c > 0.3 && bears(x, z) && this.ripe(x, z)) put(d * 0.35 - 0.3, { k: 'berry', icon: 'berry', word: 'Topla', at: [x, T[k + 1] + 0.8 * T[k + 3], z], t: 0.6, go: () => this.pluck(x, z) }); });
    // the shore: sand on the dry side, water on the other
    const h = W.land.height(X, Z); if (h < -0.02 && this.snow) { const q = this.holes.find((o) => Math.hypot(o.x - X, o.z - Z) < 1.0); if (q?.n >= 3) put(1.0, this.sip(q.x, q.z)); else put(1.3, { k: 'ice', icon: 'axe', word: 'Buzu kır', at: [q?.x ?? X, 0.15, q?.z ?? Z], axe: 1, p: (q?.n || 0) / 3, hit: () => this.ice(q, X, Z) }); }
    else if (h < -0.02) put(1.3, this.sip(X, Z)); else if (h < 0.85 && (low || h < 0.45)) put(1.9, { k: 'sand', icon: 'sand', word: 'Kum al', at: [X, h + 0.05, Z], t: 0.5, go: () => { this.T.reach(); this.after(0.18, () => { if (this.give('sand')) { this.snd.play('kum', { vol: 0.6, rate: 0.95 + R() * 0.1 }); for (let i = 0; i < 5; i++) H.fx.puff([X, h + 0.05, Z], [(R() - 0.5) * 0.8, 0.5 + R() * 0.7, (R() - 0.5) * 0.8], this.snow ? [0.85, 0.88, 0.92, 0.5] : [0.52, 0.42, 0.28, 0.5], [0.012, 0.05], 0.4, { g: 5, drag: 1 }); } }); } });
    return best;
  }
  lack(m, k) { let n = m.n; for (const [q, c] of PLANS[m.k].need) { if (q === k) return c - Math.max(0, n); n -= c; } return 0; }
  ripe(x, z) { return this.S.ate[this.camp.key(x, z)] === undefined; }
  sip(x, z) { return { k: 'drink', icon: 'drop', word: 'İç', at: [x, 0.05, z], t: 0.85, p: this.S.water / 100, go: () => { const S = this.S; this.T.reach(); this.snd.play('yut', { vol: 0.75, rate: 0.95 + R() * 0.1 }); this.H.fx.ripple(x, z, 0.7, 0.7, 1.5); this.after(0.3, () => { S.water = Math.min(100, S.water + 20); if (S.own.flask) S.sips = 3; this.mark('drink'); }); } }; }
  // small things: the hand goes down, then the thing is gone
  grab(k, n, c, i, sound, vol) { if (this.room(k) <= 0) { this.give(k, 1); return; } this.T.reach(); this.after(0.17, () => { if (c.props[i] > 1e6) return; const key = this.camp.pluck(c, i); if (k !== 'fibre') this.S.gone[key] = this.S.d; this.give(k, n); this.snd.play(sound, { vol, rate: 0.9 + R() * 0.2 }); this.act = null; this.tk = 0; }); }
  pluck(x, z) { if (this.room('berry') <= 0) { this.give('berry', 1); return; } this.T.reach(); this.after(0.2, () => { if (!this.ripe(x, z)) return; this.S.ate[this.camp.key(x, z)] = this.S.d; this.give('berry', 3); this.snd.play('grass2', { vol: 0.5, rate: 1.2 }); this.fk = 0; this.act = null; }); }
  // the fire: light it, keep it, cook on it
  tend(m) {
    const at = [m.x, m.y + 0.45, m.z], L = this.camp.room(m), p = (m.f || 0) / (m.k === 'fire' ? 9 : 14), raw = this.has('raw'), wood = L >= 2.4 && this.has('log') ? 'log' : this.has('stick') ? 'stick' : this.has('log') ? 'log' : null, feed = { k: 'feed', icon: wood || 'log', word: 'Odun at', at, p, t: 0.5, no: wood ? null : _('Dal ya da kütük lazım'), go: () => { this.T.reach(); this.after(0.18, () => { if (!this.has(wood)) return; this.use(wood); this.camp.feed(m, wood); this.snd.play('ates', { vol: 0.5, rate: 1.3 }); this.snd.play(wood === 'log' ? 'thud' : 'dal', { vol: 0.35, rate: 1.4 }); this.dirty = true; for (let i = 0; i < 12; i++) this.spark(m); }); } };
    if (!m.on) return (m.f || 0) > 0.05 ? { k: 'light', icon: 'flame', word: 'Yak', at, p, t: 1.6, go: () => { this.T.reach(); this.snd.play('cak', { vol: 0.8 }); for (const q of [0.25, 0.7, 1.05]) this.after(q, () => { for (let i = 0; i < 6; i++) this.spark(m); }); this.after(1.25, () => { this.camp.light(m); this.snd.play('ates', { vol: 0.8, rate: 1.1 }); this.mark(m.k === 'fire' ? 'fire' : 'hearth'); this.dirty = true; }); } } : feed;
    if (raw && (m.c?.length || 0) < 4) return { k: 'cook', icon: 'raw', word: 'Pişir', at, p, t: 0.5, go: () => { this.T.reach(); this.after(0.18, () => { if (!this.has('raw')) return; this.use('raw'); (m.c = m.c || []).push([0]); this.snd.play('cizir', { vol: 0.7 }); this.dirty = true; }); } };
    if (this.snow && this.S.water < 84) return { k: 'melt', icon: 'drop', word: 'Kar erit', at, p: this.S.water / 100, t: 1.2, go: () => { this.T.reach(); this.snd.play('cizir', { vol: 0.35, rate: 1.3 }); this.after(0.75, () => { this.S.water = Math.min(100, this.S.water + 20); if (this.S.own.flask) this.S.sips = 3; this.snd.play('yut', { vol: 0.7 }); this.mark('drink'); }); } };
    return L > 0.6 ? feed : { k: 'warm', icon: 'flame', word: 'Isın', at, p, t: 1, idle: 1, go: () => {} };
  }
  spark(m) { this.chips.fly([m.x + (R() - 0.5) * 0.2, m.y + 0.16, m.z + (R() - 0.5) * 0.2], [(R() - 0.5) * 1.1, 0.8 + R() * 1.8, (R() - 0.5) * 1.1], [3.6, 1.3, 0.26], 0.004 + R() * 0.003, 0.4 + R() * 0.6, { g: 1.5, drag: 1.2 }); }
  // one more piece of a building
  piece(m, k) {
    this.T.reach(); this.use(k); this.camp.add(m); this.dirty = true; const S = this.snd, v = () => 0.92 + R() * 0.16; if (k === 'log') { S.play('cekic', { vol: 0.8, rate: v() }); S.play('thud', { vol: 0.45, rate: 1.3 }); } else if (k === 'stick') S.play('dal', { vol: 0.6, rate: v() }); else if (k === 'stone') S.play('tas' + (R() < 0.5 ? 0 : 1), { vol: 0.75, rate: v() }); else if (k === 'sand') S.play('kum', { vol: 0.6, rate: v() }); else S.play('grass' + Math.floor(R() * 4), { vol: 0.6, rate: v() });
    if (this.camp.done(m)) { if (m.k !== 'fire') this.snd.play('cekic', { vol: 0.9, delay: 0.15 }); if (!PLANS[m.k].hot) this.mark(m.k); this.say('done', _('{0} hazır', _(PLANS[m.k].name)), 0); this.H.save.touch(); }
  }

  // ---------------------------------------------------------------- the axe
  chop(t) {
    const P = this.P; if (!this.woods.chop(t, P.x, P.z)) return; const K = TREES[t.kind], dx = P.x - t.x, dz = P.z - t.z, D = Math.hypot(dx, dz) || 1, nx = dx / D, nz = dz / D, x = t.x + nx * t.r, z = t.z + nz * t.r, y = t.y + CUT_AT; this.snd.play('balta' + Math.floor(R() * 3), { vol: 0.95, rate: 0.93 + R() * 0.12 });
    for (let i = 0; i < 9; i++) { const b = i < 2, c = b ? (K[2] === 2 ? [0.62, 0.58, 0.52] : [0.15, 0.10, 0.07]) : [0.52 + R() * 0.12, 0.34 + R() * 0.08, 0.17 + R() * 0.05]; this.chips.fly([x, y + (R() - 0.5) * 0.1, z], [nx * (0.8 + R() * 2.2) + (R() - 0.5) * 2.4, 1.0 + R() * 2.3, nz * (0.8 + R() * 2.2) + (R() - 0.5) * 2.4], c, 0.010 + R() * 0.020, 24); }
    P.kickV[0] += (R() - 0.5) * 0.10; P.kickV[1] += 0.10; if (this.snow) for (let i = 0; i < 7; i++) this.H.fx.puff([t.x + (R() - 0.5) * 3, t.y + 3.5 + R() * 3, t.z + (R() - 0.5) * 3], [0, -0.6, 0], [0.88, 0.91, 0.96, 0.4], [0.06, 0.35], 1.5, { g: 3.5, drag: 0.6 }); this.H.fauna.bang(t.x, t.z, 85, false);
  }
  crack(t) { const E = this.H.ear, w2 = 14.7 / Math.max(6, t.h) * 2.7; let th = 0.045, v = 0.16, n = 0; while (th < t.end && n < 8) { v += Math.sin(Math.min(th, 1.35)) * w2 * 0.02; th += v * 0.02; n += 0.02; } this.snd.at('catla', t.x, t.z, E, { ref: 30, vol: 1, now: 1 }); this.snd.at('devril', t.x, t.z, E, { ref: 70, vol: 1, now: 1, from: Math.max(0, 2.997 - n), delay: Math.max(0, n - 2.997) }); }
  crash(t) {
    const P = this.P, X = this.H.fx, d = Math.hypot(t.x - P.x, t.z - P.z); P.kickV[1] += 0.26 * cl(1.3 - d / 30, 0, 1); for (let i = 0; i < 18; i++) { const f = 0.2 + i / 18 * 0.75, x = t.x + t.w[0] * t.h * f + (R() - 0.5) * 2, z = t.z + t.w[1] * t.h * f + (R() - 0.5) * 2, y = this.W.heightAt(x, z); if (y < 0) { X.ripple(x, z, 2, 1, 2); continue; } X.puff([x, y + 0.2, z], [(R() - 0.5) * 2.4, 0.5 + R(), (R() - 0.5) * 2.4], this.snow ? [0.88, 0.91, 0.96, 0.42] : [0.34, 0.30, 0.22, 0.20], [0.25, 1.1 + R() * 0.7], 1.3 + R() * 0.6, { drag: 1.5 }); } this.H.fauna.bang(t.x, t.z, 240, false);
  }
  shed(t, dt) {
    this.sh = (this.sh || 0) + dt * (this.snow ? 26 : 46); const K = t.kind, y = this.W.S.id, c = this.snow ? null : K === 0 || K === 1 || K === 4 ? [0.05, 0.09, 0.035] : K === 6 ? [0.16, 0.12, 0.08] : y === 'autumn' ? [0.42, 0.24, 0.05] : [0.13, 0.22, 0.045];
    while (this.sh > 1) { this.sh--; const L = t.h * (0.35 + R() * 0.6), s = Math.sin(t.th), C = Math.cos(t.th), p = [t.x + t.w[0] * s * L + (R() - 0.5) * 3, t.y + C * L + (R() - 0.5) * 2 + 0.6, t.z + t.w[1] * s * L + (R() - 0.5) * 3]; if (c) this.chips.fly(p, [(R() - 0.5) * 2, R() * 0.8, (R() - 0.5) * 2], c.map((q) => q * (0.7 + R() * 0.7)), 0.018 + R() * 0.020, 5, { g: 3, drag: 1.6, float: 1.2 }); else this.H.fx.puff(p, [(R() - 0.5) * 1.2, -0.3, (R() - 0.5) * 1.2], [0.88, 0.91, 0.96, 0.35], [0.1, 0.7], 1.6, { g: 2, drag: 1 }); }
  }
  // it lies there: logs along the trunk, thick branches where the crown was
  logs(t) {
    const S = this.S, K = TREES[t.kind], l = this.woods.line(t), dry = t.kind === 6, n = dry ? 2 : cl(Math.floor(t.h * 0.55 / 2), 1, 5), at = (u) => l.a.map((v, k) => v + l.d[k] * u); for (let i = 0; i < n; i++) { const a = at(i * 2), b = at(i * 2 + 1.94), r = (f) => +Math.max(0.05, this.woods.girth(t, f / t.h)).toFixed(3); this.lay([a[0], a[2], b[0], b[2], r(i * 2), r(i * 2 + 1.94), K[2], 'log'], a[1], b[1]); }
    for (let i = 0; i < (dry ? 7 : 4); i++) { const u = Math.min(t.h * 0.85, n * 2 * 0.7 + R() * t.h * 0.35), p = at(u), a = R() * TAU, s = (R() - 0.5) * 3.2, x = p[0] - l.d[2] * s, z = p[2] + l.d[0] * s, L = 0.45 + R() * 0.25; this.lay([x - Math.sin(a) * L, z - Math.cos(a) * L, x + Math.sin(a) * L, z + Math.cos(a) * L, 0.022 + R() * 0.008, 0.012, K[2], 'stick'], p[1] + 0.3, p[1] + 0.5); }
    S.cut.push([+t.x.toFixed(2), +t.z.toFixed(2), t.kind, +t.s.toFixed(2)]); if (S.cut.length > 300) S.cut.shift(); this.fresh.set(this.camp.key(t.x, t.z), this.t); this.mark('tree'); this.dirty = true;
  }
  // q: [ax, az, bx, bz, radius at a, at b, bark, what it is]; y0 y1: from how high it falls
  lay(q, y0, y1) { const L = this.W.land, o = { q, a: [q[0], y0 ?? L.height(q[0], q[1]) + q[4], q[1]], b: [q[2], y1 ?? L.height(q[2], q[3]) + q[5], q[3]], k: q[7], va: 0, vb: 0, still: y0 === undefined, t: this.t, got: 0, seed: Math.abs(q[0] * 0.37 + q[1] * 0.71) % 1 }; this.lie.push(o); return o; }
  ice(q, X, Z) {
    if (!q) { q = { x: X, z: Z, n: 0 }; this.holes.push(q); if (this.holes.length > 12) this.holes.shift(); } q.n++; this.snd.play('balta' + Math.floor(R() * 3), { vol: 0.8, rate: 1.35 }); this.snd.play('catla', { vol: 0.35 + q.n * 0.15, rate: 1.7 }); for (let i = 0; i < 10; i++) this.chips.fly([q.x, 0.16, q.z], [(R() - 0.5) * 3, 1.2 + R() * 2.2, (R() - 0.5) * 3], [0.62, 0.72, 0.78], 0.010 + R() * 0.02, 12); this.P.kickV[1] += 0.1; if (q.n === 3) { this.snd.play('splash', { vol: 0.5, rate: 1.1 }); this.act = null; this.tk = 0; } this.dirty = true;
  }
  hack(a) {
    const P = this.P, H = this.H, n = (a.axe = (a.axe || 0) + 1), end = a.state === 'dying' || n >= Math.ceil(1 + cl(a.weight / 70, 0.2, 4)), y = a.y + a.sp.h * a.scale * 0.8, dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz) || 1; this.snd.play('hit', { vol: 0.9, rate: 0.9 + R() * 0.2 }); H.fx.flesh(a.x - dx / d * 0.25, y, a.z - dz / d * 0.25, [dx / d, 0, dz / d]); P.kickV[1] += 0.12; if (!a.hits.length) a.first = { x: a.x, z: a.z, unseen: false, t: this.W.time }; a.dist = 1; a.lastPart = 'flesh';
    if (a.state === 'dying') { a.agony = Math.min(a.agony || 0, 0.1); return; } a.shot({ part: 'flesh', die: end ? 0 : null, limp: -1, drop: end, pelt: 0.85, force: 1, blow: 1 }, { organs: {}, legHit: -1, rest: null }, P.x, P.z);
  }
  // meat and hide
  skin(a) {
    a.skin = (a.skin || 0) + 1; this.snd.play('hit', { vol: 0.5, rate: 0.75 }); this.snd.play('balta1', { vol: 0.25, rate: 0.8 }); for (let i = 0; i < 4; i++) this.chips.fly([a.x + (R() - 0.5) * 0.4, a.y + a.sp.h * a.scale * 0.35, a.z + (R() - 0.5) * 0.4], [(R() - 0.5) * 1.4, 0.8 + R(), (R() - 0.5) * 1.4], [0.22, 0.03, 0.02], 0.010 + R() * 0.010, 3); if (a.skin < 3) return; a.skinned = true;
    const H = this.H, w = a.weight, meat = Math.max(1, Math.round(0.55 * w ** 0.42)), hide = a.sp.bird || w < 2.5 ? 0 : w < 60 ? 1 : w < 200 ? 2 : 3; this.give('raw', meat); if (hide) this.give('hide', hide); if (a.arrows) this.give('arrow', Math.max(1, Math.round(a.arrows * 0.8)), false); if (a.hits.length) { this.mark('kill'); H.claim(a, false); } H.hud.note('', 0.01); this.after(0.05, () => { H.take(a); this.act = null; }); this.H.save.touch();
  }

  // ---------------------------------------------------------------- the bow
  // how far away is what the dot is on: the hand holds as much higher as that needs, as somebody does who has shot a bow for years
  range(e, f) {
    let best = 0, bo = 1; for (const a of this.H.fauna.list) { if (a.claimed || a.far > FAR + 14) continue; const x = a.x - e[0], y = a.y + a.sp.h * a.scale * 0.62 - e[1], z = a.z - e[2], d = x * f.x + y * f.y + z * f.z; if (d < 3) continue; const o = Math.hypot(x - f.x * d, y - f.y * d, z - f.z * d) / (a.sp.h * a.scale * 1.1); if (o < bo) { bo = o; best = d; } }
    if (!best) best = this.H.reach(FAR) || NEAR; return Math.max(9, Math.min(FAR, best));
  }
  loose() {
    const H = this.H, P = this.P, W = this.W, e = P.eyePos([]), f = H.fw, r = H.rt, N = this.range(e, f), v = BOW.v0 * (0.35 + 0.65 * this.dr), s = [e[0] + f.x * 0.4 + r.x * 0.02, e[1] + f.y * 0.4 - 0.075, e[2] + f.z * 0.4 + r.z * 0.02], q = (N / BOW.v0) ** 2 * 4.905 * 1.03, w = 0.0022 * (1 + P.pulse * 1.5) * (P.speed > 0.3 ? 2.6 : 1), j = () => (R() + R() - 1) * w * N, t = [e[0] + f.x * N + j(), e[1] + f.y * N + q + j(), e[2] + f.z * N + j()], d = [t[0] - s[0], t[1] - s[1], t[2] - s[2]], n = Math.hypot(...d);
    const b = new Bullet(s, d.map((x) => x / n * v), BOW, [W.weather.wx * W.weather.speed * 0.6, W.weather.wz * W.weather.speed * 0.6], air(W.temperature(), Math.max(0, P.y))); b.from = [...e]; b.near = null; b.seen = new Set(); b.arrow = true; H.bul.push(b); this.use('arrow'); this.T.shot = 0; this.T.has = 0; this.nockT = this.t + 0.55; this.dr = 0; this.snd.play('yay', { vol: 0.9, rate: 0.96 + R() * 0.08 }); P.kickV[1] += 0.16; H.shotT = W.time; H.fauna.bang(P.x, P.z, BOW.loud, true); H.save.s.stats.shots++; this.H.wasAware = null;
  }
  // an arrow stays where it went in and goes along with the body
  dart(a, hit) { const G = a.body?.rig; if (!G || !hit.way || hit.bone === undefined) return; (a.darts = a.darts || []).push({ k: hit.bone, p: hit.rest, d: G.unpoint(hit.bone, ...hit.way.d, [0, 0, 0], true), deep: Math.min(hit.way.len * a.scale + 0.06, 0.26 + R() * 0.12) }); this.dirty = true; }
  darts() {
    const O = this.W.origin; for (const a of this.H.fauna.list) { if (!a.darts || a.skinned || a.far > 95 || !a.body?.rig) continue; const G = a.body.rig, N = a.body.node, o = G.out; N.updateMatrixWorld(true); for (const q of a.darts) { const i = q.k * 12, d = q.d; G.point(q.k, ...q.p, D3); VA.set(...D3).applyMatrix4(N.matrixWorld); VB.set(o[i] * d[0] + o[i + 1] * d[1] + o[i + 2] * d[2], o[i + 4] * d[0] + o[i + 5] * d[1] + o[i + 6] * d[2], o[i + 8] * d[0] + o[i + 9] * d[1] + o[i + 10] * d[2]).transformDirection(N.matrixWorld); VA.addScaledVector(VB, q.deep); this.shaft([VA.x + O.x, VA.y, VA.z + O.z], [VB.x, VB.y, VB.z]); } }
  }
  // an arrow has met something that is no animal
  stick(b, what) { const [x, y, z] = b.at, s = b.speed() || 1, d = [b.v[0] / s, b.v[1] / s, b.v[2] / s], wood = what === 'wood'; if (what === 'water') { this.snd.at('splash', x, z, this.H.ear, { ref: 9, vol: 0.5, rate: 1.4 }); this.H.fx.ripple(x, z, 0.8, 1, 1.6); return; } this.snd.at(wood ? 'sapla' : 'dirt', x, z, this.H.ear, { ref: wood ? 16 : 8, vol: 0.8 }); if (!wood) this.H.fx.impact(x, y, z, this.W.snowAt(x, z) > 0.5 ? 'snow' : 'dirt', 0.35); this.stuck.push({ p: [x + d[0] * 0.06, y + d[1] * 0.06, z + d[2] * 0.06], d }); if (this.stuck.length > 24) this.stuck.shift(); this.dirty = true; }
  shaft(p, d) { const S = this.thin, L = 0.76, a = [p[0] - d[0] * L, p[1] - d[1] * L, p[2] - d[2] * L], o = { hewn: 1, snow: 0, seed: 0.35 }; S.put(a, p, 0.0048, 0.0044, o); S.put([a[0] + d[0] * 0.03, a[1] + d[1] * 0.03, a[2] + d[2] * 0.03], [a[0] + d[0] * 0.13, a[1] + d[1] * 0.13, a[2] + d[2] * 0.13], 0.017, 0.006, { ...o, layer: 7 }); }

  // ---------------------------------------------------------------- every picture
  step(dt, quiet, look) {
    const S = this.S, H = this.H, P = this.P, W = this.W, w = W.weather, T = this.T, hours = dt * W.speed / 3600, rain = w.now.rain || 0; this.t += dt; if (W.hour < this.h0 - 12) this.dawn(); this.h0 = W.hour; for (let i = 0; i < this.later.length; i++) if (this.later[i][0] <= this.t) { const f = this.later.splice(i--, 1)[0][1]; f(); }
    this.woods.step(dt, P); this.camp.around(P.x, P.z); const fire = this.camp.step(dt, hours, P, H.env, rain, { meat: (m) => this.ready(m), out: (m) => { if (Math.hypot(m.x - P.x, m.z - P.z) < 60) this.say('out', _('Ateş söndü'), 8); } }); { const d = fire ? Math.hypot(fire.x - P.x, fire.z - P.z) : 99, v = fire ? this.camp.c.get(fire).lit * cl(0.75 / (1 + d * 0.45), 0, 0.6) : 0; this.snd.loop('ates', v < 0.03 ? 0 : v); }
    if (!quiet) this.live(dt, rain);
    // hands
    const roof = this.roof = this.camp.roofed(P.x, P.z, P.stance > 0); this.tk -= dt; if (this.tk <= 0) { this.tk = 0.09; if (this.site) this.mark0(); this.act = quiet || this.site || this.pull ? null : this.seek(); this.collect(); this.aims(); this.scare(); if (!quiet) { this.game(); this.spring(); } } this.cool -= dt; if (this.held && !quiet && !this.pull) this.do(); if (quiet) { this.held = this.pull = false; }
    if (this.pull && P.alive && !P.swim) this.dr = Math.min(1, this.dr + dt / 0.75); else { this.pull = false; this.dr = Math.max(0, this.dr - dt * 5); } if (this.nockT && this.t > this.nockT) { T.has = this.has('arrow') ? 1 : 0; this.nockT = 0; } else if (!this.nockT) T.has = this.has('arrow') ? 1 : 0; this.zoom += (1 + 1.1 * this.dr * this.dr - this.zoom) * Math.min(1, dt * 12);
    T.show = !H.cine?.on; if (T.update(dt, P, look, !roof, this.dr) === 'hit') { const a = this.blow; this.blow = null; if (a) a.hit(); }
    // things that fall, fly or are being picked up
    let busy = this.camp.c.size > 0 && [...this.camp.c.values()].some((q) => q.pop.size); for (let i = this.lie.length - 1; i >= 0; i--) { const o = this.lie[i]; if (!o.still) { busy = true; let n = 0; for (const [e, v, r] of [[o.a, 'va', o.q[4]], [o.b, 'vb', o.q[5]]]) { o[v] += 9.8 * dt; e[1] -= o[v] * dt; const g = W.heightAt(e[0], e[2]) + r * 0.9; if (e[1] <= g) { e[1] = g; o[v] = 0; n++; } } if (n === 2) o.still = true; } if (o.got) { busy = true; o.got += dt * 4.4; const k = Math.min(1, dt * 7); for (const e of [o.a, o.b]) { e[0] += (P.x - e[0]) * k; e[1] += (P.y + 0.9 - e[1]) * k; e[2] += (P.z - e[2]) * k; } if (o.got >= 1) this.lie.splice(i, 1); } }
    if (H.bul.some((b) => b.arrow)) busy = true; for (const a of H.fauna.list) if (a.darts && a.far < 95 && !a.skinned) { if (a.state !== 'dead') a.dartT = this.t + 3; if (a.dartT > this.t) busy = true; } if (busy || this.busy || this.dirty || this.site || (this.dT = (this.dT || 0) - dt) <= 0 || this.ox !== W.origin.x || this.oz !== W.origin.z) { this.ox = W.origin.x; this.oz = W.origin.z; this.dT = 0.7; this.dirty = false; this.draw(); } this.busy = busy; this.chips.update(dt); if ((this.fk = (this.fk || 0) - dt) <= 0) { this.fk = 0.8; this.fruit.lay(P.x, P.z, (x, z) => this.ripe(x, z)); }
    const m = S.made.reduce((b, q) => { const d = Math.hypot(q.x - P.x, q.z - P.z); return d < 40 && (!b || d < b[0]) ? [d, q] : b; }, null); if (!H.dog) H.fauna.tread = m ? [m[1].x, m[1].z, Math.hypot(...PLANS[m[1].k].half) * (PLANS[m[1].k].hot ? 1.5 : 1.12), 1] : null;
  }
  do() {
    if (this.cool > 0 || this.T.busy || this.T.next) return; if (this.site) { if (this.first) this.settle(); this.first = false; return; } const a = this.act, first = this.first; if (!a) { if (first && this.T.id === 'axe') this.T.swing(); this.first = false; return; }
    if (a.no) { if (first) { this.H.hud.note(a.no, 2.5); this.snd.play('dry', { vol: 0.3 }); } this.first = false; this.cool = 0.4; return; } if (a.axe) { if (this.T.id !== 'axe') { this.swap('axe'); this.cool = 0.3; return; } if (this.T.swing()) this.blow = a; } else { this.cool = a.t; a.go(); } this.first = false;
  }
  // logs, branches and arrows are taken along in passing
  collect() {
    const P = this.P; if (P.swim) return; let n = 0; for (const o of this.lie) { if (o.got || !o.still || this.t - o.t < 0.5 || line(P.x, P.z, o.a, o.b) > (o.k === 'log' ? 1.75 : 1.5)) continue; if (this.room(o.k) <= 0) { this.say('full', _('Çanta dolu: {0}', _(BAG[o.k][0])), 9); continue; } o.got = 0.001; this.give(o.k); this.snd.play(o.k === 'log' ? 'thud' : 'dal', { vol: 0.4, rate: o.k === 'log' ? 1.5 : 1.1 }); if (++n > 0) break; }
    for (let i = this.stuck.length - 1; i >= 0; i--) { const q = this.stuck[i]; if (Math.hypot(q.p[0] - P.x, q.p[2] - P.z) < 1.5 && Math.abs(q.p[1] - P.y - 0.9) < 2 && this.room('arrow') > 0) { this.stuck.splice(i, 1); this.give('arrow', 1, false); this.snd.play('sapla', { vol: 0.35, rate: 1.5 }); this.dirty = true; } }
  }
  // meat that is done
  ready(m) { const P = this.P; if (Math.hypot(m.x - P.x, m.z - P.z) > 3.4 || this.room('meat') <= 0) return; let n = 0; m.c = m.c.filter((e) => { if (e[0] < 1 || this.room('meat') <= 0) return true; this.give('meat', 1); this.mark('cook'); n++; return false; }); if (n) { this.snd.play('cizir', { vol: 0.5, rate: 1.2 }); this.dirty = true; } }
  // beasts keep away from a fire
  scare() { if ((this.scT = (this.scT || 0) - 0.09) > 0) return; this.scT = 0.6; const L = this.S.made.filter((m) => m.on); if (L.length) for (const a of this.H.fauna.list) if (a.alive && a.sp.fierce && a.state !== 'flee') { const m = L.find((q) => Math.hypot(q.x - a.x, q.z - a.z) < 15); if (m) a.spook('shot', m.x, m.z); } }

  // hunger, thirst, cold
  live(dt, rain) {
    const S = this.S, P = this.P, W = this.W, w = W.weather, run = P.running ? 1.6 : 1, roof = this.camp.roofed(P.x, P.z, true), f = this.camp.warmth(P.x, P.z), sun = Math.max(0, 1 - W.night * 1.2) * (1 - (w.now.cover || 0) * 0.7) * 4; S.food = Math.max(0, S.food - dt * 0.100 * run); S.water = Math.max(0, S.water - dt * 0.130 * run * (W.S.id === 'summer' ? 1.15 : 1));
    S.wet = cl(P.swim ? S.wet + dt * 0.7 : S.wet + (roof ? 0 : rain) * dt / 55 - dt * (f * 0.09 + (W.temperature() > 12 ? 0.012 : 0.004)), 0, 1); const T = W.temperature(), felt = T + sun - w.speed * (roof ? 0.08 : 0.38) - (roof ? 0 : rain * 3) + f * 24 + (roof ? (roof.k === 'hut' ? 11 : 5) : 0) + (S.own.coat ? 8 : 0) + (P.running ? 6 : P.speed > 1 ? 3 : 1) - S.wet * 11; this.felt = felt; S.warm = cl(S.warm + dt * (cl((felt - 7) * 0.020, -0.36, 0.5) + f * 1.7), 0, 100);
    const bad = (S.food <= 0 ? 1 : 0) + (S.water <= 0 ? 1.3 : 0) + (S.warm <= 0 ? 1.3 : 0); if (P.alive) { if (bad) { P.hp = Math.max(0, P.hp - dt * 0.55 * bad); if (P.hp <= 0) { P.alive = false; this.faint(null); return; } } else if (P.hp < 100 && P.hurtT <= 0 && Math.min(S.food, S.water, S.warm) > 25) P.hp = Math.min(100, P.hp + dt * 0.45); }
    if (S.water < 22) this.say('dry', _('Susadın. Bir göl bul ve su iç.'), 70, 4); else if (S.food < 22) this.say('hungry', _('Acıktın. Meyve topla ya da et pişir.'), 70, 4); else if (S.warm < 25) this.say('cold', _('Donuyorsun. Ateş yak ya da barınağa gir.'), 60, 4); else if (W.hour > 17 && W.hour < 17.6) this.say('dusk', _('Hava kararıyor. Barınağına dön.'), 200, 4);
  }
  dawn() { const S = this.S; S.d++; S.day++; S.did.day = S.d; this.mark('day', 0); this.H.beasts?.(); this.H.save.touch(); }
  // by: the animal that did it, or nobody: hunger, thirst or cold
  faint(by) { const S = this.S, why = by ? _('{0} seni ağır yaraladı.', _(by.name)) : S.water <= 0 ? _('Susuzluktan bayıldın.') : S.warm <= 0 ? _('Soğuktan bayıldın.') : _('Açlıktan bayıldın.'); this.held = this.pull = false; this.H.app.fainted(why); }
  // what comes after: awake at home, with half of what was in the bag
  async wake(onP) {
    const S = this.S, P = this.P, W = this.W, H = this.H, D = (m) => Math.hypot(m.x - P.x, m.z - P.z), m = S.made.filter((q) => this.camp.done(q)).sort((a, b) => (PLANS[a.k].hot ? 1e5 : 0) - (PLANS[b.k].hot ? 1e5 : 0) + D(a) - D(b))[0], at = m ? this.camp.at(m, 0, 0, PLANS[m.k].hot ? 1.5 : m.k === 'lean' ? 0.6 : 0) : [S.x0, 0, S.z0]; for (const k in S.bag) S.bag[k] = Math.floor(S.bag[k] / 2); Object.assign(S, { food: Math.max(S.food, 55), water: Math.max(S.water, 55), warm: 75, wet: 0 }); P.hp = 60; P.alive = true; P.hurtT = 0; H.pain = 0; W.setOrigin(at[0], at[2]); P.place(at[0], at[2], m ? m.yaw : 0); P.pitch = 0; await this.pass(this.morning(), onP); this.H.save.flush(true);
  }
  morning() { return (this.W.S.startHour + 0.3 + 24 - this.W.hour) % 24; }
  // the night in a shelter, or a rest of three hours
  async nap(long, onP) {
    const S = this.S, P = this.P, W = this.W, hrs = long ? this.morning() : 3, m = this.camp.roofed(P.x, P.z, true), f = S.made.find((q) => q.on && Math.hypot(q.x - P.x, q.z - P.z) < 5), T = W.temperature() - (long ? 4 : 0), warm = T + (m?.k === 'hut' ? 12 : 6) + (f ? 10 + Math.min(10, f.f * 2) : 0) + (S.own.coat ? 8 : 0); S.food = Math.max(12, S.food - hrs * 2.4); S.water = Math.max(10, S.water - hrs * 2.8); P.hp = Math.min(100, P.hp + hrs * 5); P.stamina = 1; S.wet = 0; S.warm = cl(28 + warm * 4, 18, 100); await this.pass(hrs, onP); if (long) { this.mark('night'); this.H.hud.note(S.warm < 40 ? _('Gün {0}. Gece çok soğuktu, ateşi yanında yak.', S.d) : _('Gün {0}. Günaydın.', S.d), 4); }
  }
  // hours go by
  async pass(hrs, onP) {
    const W = this.W, H = this.H, F = H.fauna, h = W.hour + hrs; for (const m of this.S.made) if (m.on) { m.f = Math.max(0, m.f - hrs * (m.k === 'hearth' ? 0.36 : 1)); if (m.f <= 0) { m.on = 0; m.b = 1; this.camp.c.get(m).lit = 0; } if (m.c) for (const e of m.c) e[0] = 1; } if (h >= 24) this.dawn(); W.hour = h % 24; this.h0 = W.hour; W.weather.roll(W.hour); W.weather.set(W.weather.id, true); H.active = false; F.clearAll(); F.ci = undefined; H.tagged.clear(); H.spots.clear(); H.track = null; W.expo = 0; this.dirty = true; await H.settle(onP, 0, 1, 9000); H.active = true; H.inp.clear();
  }

  // ---------------------------------------------------------------- where something will stand
  plan(k) { this.site = { k, x: 0, y: 0, z: 0, yaw: 0, n: 0, no: null }; this.mark0(); if (this.T.id !== 'axe') this.swap('axe'); }
  mark0() { const s = this.site, P = this.P, r = PLANS[s.k].reach; s.x = P.x + Math.sin(P.yaw) * r; s.z = P.z + Math.cos(P.yaw) * r; s.yaw = P.yaw + Math.PI; s.y = this.W.land.height(s.x, s.z); s.no = this.camp.wrong(s.k, s.x, s.z, s.yaw); this.camp.site = s; this.dirty = true; }
  settle() { const s = this.site; if (s.no) { this.H.hud.note(_(s.no), 2.5); this.snd.play('dry', { vol: 0.3 }); return; } this.site = this.camp.site = null; const m = this.camp.begin(s.k, s.x, s.z, ((s.yaw % TAU) + TAU) % TAU); this.snd.play('cekic', { vol: 0.7 }); this.cool = 0.45; this.dirty = true; this.tk = 0; void m; this.H.save.touch(); }
  // things that are made at once. Returns whether it could be made
  can(k) { const c = CRAFT[k]; return !(c.once && this.S.own[k]) && c.need.every(([q, n]) => this.has(q) >= n) && (!c.gives || this.room('arrow') > 0); }
  // whether what the aim asks for could be begun now: then the hammer lights up
  may(k) { if (k === 'made') return this.can('arrow'); if (k === 'bow') return this.can('bow'); return !this.S.made.some((m) => m.k === k) && PLANS[k].need.every(([q, n]) => this.has(q) >= Math.min(n, 6)); }
  make(k) { const c = CRAFT[k], S = this.S; if (!this.can(k)) return false; for (const [q, n] of c.need) this.use(q, n); if (c.gives) { this.give('arrow', c.gives, false); this.mark('made', c.gives); } else { S.own[k] = 1; this.mark(k); if (k === 'bow') { this.T.take('bow'); S.hand = 'bow'; } if (k === 'flask') S.sips = 0; } this.snd.play(k === 'bow' ? 'ger' : k === 'arrow' ? 'tas1' : 'grass3', { vol: 0.8 }); this.H.save.touch(); return true; }
  // the building the hunter stands at, to take it down; half of it comes back
  get close() { const P = this.P; let b = null, bd = 9; for (const m of this.S.made) { const d = Math.hypot(m.x - P.x, m.z - P.z) - Math.hypot(...PLANS[m.k].half); if (d < 1.6 && d < bd) { bd = d; b = m; } } return b; }
  raze(m) { let n = m.n; for (const [k, q] of PLANS[m.k].need) { const c = Math.min(n, q); n -= c; if (c > 1) this.give(k, c >> 1, false); } this.camp.raze(m); this.snd.play('thud', { vol: 0.8 }); this.dirty = true; this.act = null; this.H.save.touch(); }

  // ---------------------------------------------------------------- what is drawn and shown
  draw() {
    const T = this.tim, S = this.thin, P = this.P, L = this.W.land; T.begin(); S.begin(); this.camp.draw(P); for (const o of this.lie) { const c = (o.a[0] - P.x) ** 2 + (o.a[2] - P.z) ** 2; if (c > 150 * 150) continue; const young = this.t - o.t < 900 && o.t > 0; (o.k === 'log' ? T : S).put(o.a, o.b, o.q[4], o.q[5], { layer: o.q[6], seed: o.seed, snow: young ? 0.12 : 0.75, pop: o.got ? Math.max(0.05, 1 - o.got) : 1, ground: Math.min(o.a[1], o.b[1]) - 0.12 }); }
    for (const [x, z, kind, s] of this.S.cut) { const d = Math.abs(x - P.x) + Math.abs(z - P.z); if (d > 130) continue; const K = TREES[kind], r = K[0] * s * 1.1, y = L.height(x, z), f = this.fresh.get(this.camp.key(x, z)); T.put([x, y - 0.12, z], [x, y + CUT_AT, z], r, r, { layer: K[2], foot: r * 0.7, seed: Math.abs(x * 0.37 + z * 0.71) % 1, ground: y, snow: f !== undefined && this.t - f < 900 ? 0.12 : 0.8 }); }
    for (const q of this.holes) T.put([q.x, 0.10, q.z], [q.x, 0.128 + q.n * 0.002, q.z], 0.10 + q.n * 0.07, 0.10 + q.n * 0.07, { layer: 6, seed: q.n / 3, snow: 0 }); for (const q of this.stuck) if (Math.abs(q.p[0] - P.x) + Math.abs(q.p[2] - P.z) < 90) this.shaft(q.p, q.d); for (const b of this.H.bul) if (b.arrow) { const s = b.speed() || 1; this.shaft(b.p, [b.v[0] / s, b.v[1] / s, b.v[2] / s]); } this.darts(); T.end(); S.end();
  }
  marks(L) { const P = this.P, D = (m) => Math.hypot(m.x - P.x, m.z - P.z), to = (x, z) => Math.atan2(x - P.x, z - P.z), S = this.S.made, home = S.filter((m) => !PLANS[m.k].hot && this.camp.done(m)).sort((a, b) => D(a) - D(b))[0] || S.filter((m) => PLANS[m.k].hot).sort((a, b) => D(a) - D(b))[0]; if (home && D(home) > 9) L.push({ a: to(home.x, home.z), c: '#ffb35c', k: 'home' }); const a = this.body; if (a) L.push({ a: to(a.x, a.z), c: '#e23a26', k: 'drop' }); const w = this.wat; if (w && D(w) > 6) L.push({ a: to(w.x, w.z), c: '#58b6ff', k: 'drop' }); }
  // the nearest water, looked for one direction at a time: on the compass once the throat gets dry
  spring() {
    const S = this.S, P = this.P, L = this.W.land; if (S.water > 45 && GOALS[S.goal]?.[2] !== 'drink') { this.wat = this.wq = null; return; } const q = this.wq || (this.wq = { k: 0, d: 1e9, p: null }), a = q.k * 0.19635, s = Math.sin(a), c = Math.cos(a);
    for (let d = 3; d < Math.min(900, q.d); d += d < 60 ? 3 : 9) if (L.height(P.x + s * d, P.z + c * d) < -0.12) { q.d = d; q.p = { x: P.x + s * d, z: P.z + c * d }; break; }
    if (++q.k >= 32) { this.wat = q.p; this.wq = null; }
  }
  // the dead animal that has not been taken yet
  get body() { const P = this.P; let b = null, bd = 900; for (const a of this.H.fauna.list) if (a.state === 'dead' && a.hits.length && !a.skinned) { const d = Math.hypot(a.x - P.x, a.z - P.z); if (d < bd) { bd = d; b = a; } } return b; }
  // o(x, y, z): place on the screen, or nothing
  labels(L, o) { const a = this.act; if (a?.at && !this.pull) { const q = o(...a.at); if (q) L.push({ x: q[0], y: q[1], text: '', cls: a.no ? 'wt no' : 'wt', d: -3 }); } const b = this.body; if (b && b.far > 3) { const q = o(b.x, b.y + b.sp.h * b.scale * 0.9 + 0.2, b.z); if (q) L.push({ x: q[0], y: q[1], text: '', cls: 't3', d: b.far }); } }
  view() {
    const S = this.S, a = this.act, G = GOALS[S.goal], bow = (this.T.next || this.T.id) === 'bow', b = this.bite, s = this.site, warm = (this.felt ?? 10) + (this.camp.warmth(this.P.x, this.P.z) > 0.2 ? 20 : 0);
    return { food: S.food, water: S.water, warm: S.warm, chill: warm < 7, wet: S.wet > 0.4, icon: s ? PLANS[s.k].icon : a ? a.icon : bow ? 'bow' : 'axe', word: s ? 'Buraya kur' : a ? a.word : '', p: s ? 0 : a?.p || 0, dim: s ? !!s.no : a ? !!a.no : bow && !this.has('arrow'), bow, own: !!S.own.bow, site: !!s, draw: this.dr, bite: b, left: b === 'flask' ? S.sips : b ? this.has(b) : 0, bag: Object.keys(BAG).filter((k) => S.bag[k]).map((k) => [k, S.bag[k], this.t - (this.flash[k] ?? -9) < 0.5, S.bag[k] >= BAG[k][1]]), open: !bow || Object.values(this.flash).some((t) => this.t - t < 3.5), arrows: this.has('arrow'), make: !s && !!G && !!MAKES[G[2]] && this.may(G[2]), day: S.d, goal: G ? { icon: G[0], text: _(G[1]), n: Math.min(G[3], S.did[G[2]] || 0), of: G[3] } : null };
  }

  // what has to be saved
  pack() { const S = this.S, P = this.P, W = this.W, f = (x) => +x.toFixed(2); Object.assign(S, { h: +W.hour.toFixed(3), w: W.weather.id, b: f(W.weather.dir), x: f(P.x), z: f(P.z), y: +P.yaw.toFixed(3), hp: Math.round(P.hp), lie: this.lie.filter((o) => !o.got).slice(-60).map((o) => o.q.map((v) => (typeof v === 'number' ? f(v) : v))), stuck: this.stuck.slice(-24).map((q) => [...q.p, ...q.d].map(f)), a: this.H.fauna.keep(900) }); for (const k of ['food', 'water', 'warm', 'wet']) S[k] = +S[k].toFixed(2); const g = Object.keys(S.gone); if (g.length > 400) for (const k of g.slice(0, g.length - 400)) delete S.gone[k]; return S; }
}
