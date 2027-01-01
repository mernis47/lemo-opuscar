// A picture of a shot to send to friends: the animal as it stood when the bullet came, the bullet on its way to it, and beside it what the bullet met.
import * as THREE from '../lib/three.module.js';
import { _, U, dir } from './i18n.js';
import { PART } from './anatomy.js';
import { SPECIES, MEDALS } from './species.js';
import { SEASONS } from './seasons.js';
import { weapon } from './guns.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x), LOOK = 25, HALF = Math.tan(LOOK * Math.PI / 360), WIDE = 16 / 9;
// how far a plant reaches out near the ground, by kind: pines and birches stand on a bare stem, firs and bushes are thick down to the grass
const GIRTH = [2.1, 2.3, 0.9, 1.5, 2.1, 0.8, 1.6, 1.2];

// kept when a bullet arrives: how the animal and those around it stood
export function moment(H, a, b, dirn) {
  const one = (q) => { const B = q.body; if (!B) return null; const n = B.node.rotation; return { q, x: q.x, y: q.y, z: q.z, r: [n.x, n.y, n.z], o: B.rig ? Float32Array.from(B.rig.out) : null, f: B.rig ? null : { state: q.state, alt: q.alt, vy: q.vy, speed: q.speed, bank: q.bank, onWater: q.onWater, roll: q.roll, yaw: q.yaw, aware: q.aware, peck: q.peck, t: q.t, goal: q.goal }, swim: q.swim }; }, me = one(a); if (!me) return null;
  const all = [me]; for (const q of H.fauna.list) if (q !== a && q.alive && q.body && all.length < 8 && Math.hypot(q.x - a.x, q.z - a.z) < 60) { const s = one(q); if (s) all.push(s); } return { a, all, at: [...b.at], d: [...dirn] };
}

const font = (s, w = 700) => `${w} ${s}px BC, "Helvetica Neue", Arial, sans-serif`;
// a line of text that becomes smaller until it fits; returns its width
const pen = (g, t, x, y, s, w, c, max) => { let z = s; g.font = font(z, w); while (z > 16 && g.measureText(t).width > max) { z -= 2; g.font = font(z, w); } g.fillStyle = c; g.shadowColor = 'rgba(0, 0, 0, .55)'; g.shadowBlur = 10; g.fillText(t, x, y); g.shadowBlur = 0; return g.measureText(t).width; };
const mark = (g, x, y, k) => { g.lineWidth = 4 * k; g.strokeStyle = '#ff6f22'; g.beginPath(); g.arc(x, y, 15 * k, 0, 7); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + i * 7 * k, y + j * 7 * k); g.lineTo(x + i * 22 * k, y + j * 22 * k); } g.stroke(); };
const dress = (B, o) => { const b = B.bones; for (let i = 0; i < b.length; i++) { const k = i * 4; b[i].set(o[k], o[k + 1], o[k + 2], o[k + 3]); } };

export class Post {
  // one finished picture of an animal, made once and kept while it is the last one. Returns { blob, url, file }
  async make(a) {
    const k = a.facts; if (this.last?.a === a && this.last.lang === _('Dört Mevsim Avcı')) return this.last; const cv = await this.take(a.stood); if (!cv) return null; return this.pack(await this.sheet(cv, k), a, `${_(SPECIES[k.sp].name)} ${U.m(k.d)}`);
  }
  async pack(cv, a, name) { const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.92)); if (!blob) return null; if (this.last) URL.revokeObjectURL(this.last.url); const t = _('Dört Mevsim Avcı'); return (this.last = { a, cv, lang: t, blob, url: URL.createObjectURL(blob), file: `${t} - ${name}`.replace(/[\u200b-\u200f\u00ad]+/g, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim() + '.jpg' }); }
  // can this animal still be photographed where it stood?
  can(a) { const H = this.app.hunt, S = a?.stood; return !!(S && a.facts && H?.world && a.world === H.world && H.fauna?.hides[a.sp.id] && Math.hypot(S.all[0].x - H.pl.x, S.all[0].z - H.pl.z) < 700); }
  constructor(app) { this.app = app; this.eye = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); }

  // ---- everything back to how it stood
  put(H, S) {
    const W = H.world, O = W.origin; this.back = []; for (const s of S.all) { const a = s.q, had = !!a.body, B = H.fauna.body(a); if (!B) continue; const n = B.node, out = B.rig?.out; const w = ['uW0', 'uW1', 'uW2'].map((k) => { const v = B.u?.[k]?.value, r = v ? v.w : 0; if (v) v.w = 0; return r; }); this.back.push([a, B, had, out, w]); n.position.set(s.x - O.x, s.y, s.z - O.z); n.scale.setScalar(a.scale); n.rotation.set(s.r[0], s.r[1], s.r[2], 'YXZ'); B.show(true);
      if (B.rig) { B.rig.out = s.o; dress(B, s.o); } else { const f = Object.assign(Object.create(a), s.f, { eff: 5 }); B.pose(0, f, H.fauna.time); if (B.w.visible) { const F = B.fu.uF.value; this.back.at(-1).push([F.y, F.z, F.w]); F.set(F.x, s === S.all[0] ? S.beat ?? 1.15 : F.y, a.sp.id === 'kaz' ? 0.62 : 0.72, 0.08); } } n.updateMatrixWorld(true); } // a bird in the air: wings raised
  }
  free(H) { for (const [a, B, had, out, w, f] of this.back) { if (B.rig) { B.rig.out = out; dress(B, out); } if (f) { const F = B.fu.uF.value; F.set(F.x, ...f); } ['uW0', 'uW1', 'uW2'].forEach((k, i) => { const v = B.u?.[k]?.value; if (v) v.w = w[i]; }); if (!had && !this.guests) H.fauna.drop(a); else if (!had) this.guests.add(a); } this.back = null; }
  // nothing of the hunt in the picture: no blood, no neon, no dog, no seed heads before the lens, no glass. Returns how to undo it
  bare(H) {
    const X = H.E.C, U = H.E.U, fx = H.fx, hid = [], gu = H.world.grass.gu, st = gu.uStalk.value, sat = X.uSat.value, gr = X.uGrade.value.toArray(), was = [X.uExp.value, U.uThermal.value, X.uTherm.value, X.uScope.value.w]; for (const m of [fx.pm, fx.dm, fx.om, fx.dg, fx.og, H.dog?.body?.node]) if (m?.visible) { m.visible = false; hid.push(m); }
    gu.uStalk.value = 0; X.uExp.value = this.expo; X.uScope.value.set(0, 0, 1, 0); X.uTherm.value = 0; U.uThermal.value = 0; X.uHurt.value.x = 0; X.uWhite.value = 0; X.uFade.value = 1; X.uPhase.value = 0;
    return () => { for (const m of hid) m.visible = true; gu.uStalk.value = st; X.uRush.value.set(0.5, 0.5, 0, 0); X.uWhite.value = 0; X.uPhase.value = 0; X.uSat.value = sat; X.uGrade.value.fromArray(gr); [X.uExp.value, U.uThermal.value, X.uTherm.value, X.uScope.value.w] = was; H.film.node.visible = false; H.film.uLamp.value = 0; };
  }
  // from the drawing surface of the game onto a canvas of 16:9
  copy(H, g, W, h2) { const c = H.E.canvas, h = Math.min(c.height, c.width / WIDE) - 8, w = h * WIDE; g.imageSmoothingQuality = 'high'; g.drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, 0, 0, W, h2); }
  // and back to the hunter, before anybody sees it
  home(H, W) { if (this.guests) { for (const a of this.guests) H.fauna?.drop(a); this.guests = null; } if (H.world !== W || this.app.state === 'hunt') return; for (let k = 0; k < 6; k++) { H.look(0); W.update(H.eye, 0.001, 1, 60); if (!W.grass.left) break; } H.frame(0.001, true); }
  // an upright phone sees less at the sides: the picture is cut out of the middle
  lens(H, half) { const C = H.E.cam; C.fov = 2 * Math.atan(half / Math.min(1, C.aspect / WIDE)) / Math.PI * 180; C.updateProjectionMatrix(); }

  // corners of the body in the land
  shape(H, S) {
    const B = S.a.body, n = B.node, O = H.world.origin, L = []; if (B.rig) for (const p of H.film.ray.box(B).pts) { const v = new THREE.Vector3(...p).applyMatrix4(n.matrixWorld); v.x += O.x; v.z += O.z; L.push(v); } else { const h = B.kit.head, k = S.a.scale, w = B.w.visible, s = w ? h.fly.span / 2 : h.head * 0.5, f = Math.sin(S.all[0].r[1]), g = Math.cos(S.all[0].r[1]); for (const [x, y, z] of w ? [[-s, 0, 0], [s, 0, 0], [0, 0.1, s * 0.8], [0, -0.1, -s * 0.8]] : [[0, 0, -s], [0, 0, s], [0, h.head, s], [0, h.head, 0]]) L.push(new THREE.Vector3(S.all[0].x + (x * g + z * f) * k, S.all[0].y + y * k, S.all[0].z + (z * g - x * f) * k)); }
    const c = new THREE.Box3().setFromPoints(L), m = c.getCenter(new THREE.Vector3()); return { L, m, h: c.max.y - c.min.y, y: c.min.y };
  }

  // where the camera stands: close behind the way of the bullet, with the light on the animal and nothing in between
  stand(H, S, F) {
    const W = H.world, P = W.plants, d = S.d, sun = H.E.U.uSun.value, base = Math.atan2(-d[0], -d[2]), v = new THREE.Vector3(), e = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), yaw = S.all[0].r[1], air = !!S.a.body.w?.visible; let best = null;
    const T = []; P.near(F.m.x, F.m.z, 34, (t, k) => { const g = GIRTH[t[k + 5]] ?? 1.2; T.push([t[k], t[k + 2], g * Math.min(1.5, t[k + 3])]); });
    for (const side of [1, -1]) for (const ang of [0.16, 0.30, 0.46, 0.64, 0.84, 1.06, 1.3, 1.6, 2.0]) for (const tilt of air ? [0.34, 0.2, -0.18] : [0.045, 0.12]) {
      const az = base + ang * side; e.set(Math.sin(az), tilt, Math.cos(az)).normalize(); r.crossVectors(up, e).normalize(); u.crossVectors(e, r);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of F.L) { v.copy(p).sub(F.m); const x = v.dot(r), y = v.dot(u); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const D = Math.max((y1 - y0) / (2 * HALF * 0.47), (x1 - x0) / (2 * HALF * WIDE * 0.42), 2.2), cx = F.m.x + e.x * D, cz = F.m.z + e.z * D, g = Math.max(0, W.heightAt(cx, cz)); let y = F.m.y + e.y * D; y = Math.max(y, g + 0.42); if (y > F.m.y + D * 0.42) continue;
      let sc = -0.55 * Math.abs(ang - 0.24) - (air ? 0.5 * Math.abs(tilt - 0.3) : tilt); const l = Math.hypot(sun.x, sun.z) || 1; sc += 0.55 * (sun.x * e.x + sun.z * e.z) / l * Math.min(1, l * 1.6); { const back = -(Math.sin(yaw) * e.x + Math.cos(yaw) * e.z); sc -= air ? 1.5 * Math.max(0, back + 0.1) : 0.75 * Math.max(0, back - 0.35); } // rather the side of an animal than its tail
      for (const t of T) { const tx = t[0] - cx, tz = t[1] - cz, f = -(tx * e.x + tz * e.z), s = Math.abs(tx * r.x + tz * r.z); if (Math.hypot(tx, tz) < t[2] + 0.7) sc -= 6; else if (f > 0 && f < D - 0.4 && s < t[2] + f * HALF * WIDE * 0.62) sc -= s < t[2] + (x1 - x0) * 0.35 ? 4 : 1.4; else if (f > D && f < D + 7 && s < t[2] + (x1 - x0) * 0.5) sc -= 0.35; }
      for (let k = 1; k < 9; k++) { const q = k / 9, h = W.heightAt(cx - e.x * D * q, cz - e.z * D * q), a = y + (F.y + F.h * 0.18 - y) * q; if (h > a) sc -= 1.2 + (h - a) * 2; }
      if (g < 0.05 && W.heightAt(cx, cz) < 0) sc -= 0.3; if (!best || sc > best.sc) best = { sc, side, ang, D, x: cx, y, z: cz, az };
    } return best;
  }

  aim(H, F, K) {
    const C = H.E.cam, W = H.world, O = W.origin; this.lens(H, HALF); const to = this.v.copy(F.m), e = this.eye.set(K.x, K.y, K.z), r = new THREE.Vector3(e.z - to.z, 0, to.x - e.x).normalize(); // the animal stands a little off the middle, the bullet has the other side
    const w = 2 * HALF * K.D; to.addScaledVector(r, -K.side * w * WIDE * 0.115); to.y -= w * 0.075; this.m.lookAt(e, to, new THREE.Vector3(0, 1, 0)); this.q.setFromRotationMatrix(this.m); C.quaternion.copy(this.q); void O;
  }

  // ---- the picture itself, drawn unseen. Returns a canvas
  async take(S) {
    const A = this.app, H = A.hunt, W = H.world, E = H.E, C = E.cam, keep = [W.shade, W.shadeTo, W.expo]; const t0 = performance.now(); let cv = null, back = null; this.guests = new Set();
    const lay = () => { this.put(H, S); const F = this.shape(H, S); const K = this.place || (this.place = this.stand(H, S, F)); this.aim(H, F, K); return F; }; this.place = null; this.back = null;
    try {
      // the land around the animal in full shape
      for (let k = 0; k < 14; k++) { const F = lay(); W.shT = 0; W.focus = null; W.update(this.eye, 1, 1, 60); this.free(H); void F; if ((W.ready() >= 1 && k > 1) || performance.now() - t0 > 1500) break; await new Promise((q) => setTimeout(q, 30)); if (!H.world || H.world !== W) return null; }
      // from here on nothing else may run in between
      this.expo = W.sky.targetExposure * (1 + 0.80 * W.shade) * (1 + 0.5 * W.night); const F = lay(), K = this.place; W.update(this.eye, 0.001, 1, 60);
      back = this.bare(H);
      W.grass.around(S.all.slice(0, 5).map((s) => [s.x, s.z, 0.5 + (s.q.length || 1) * 0.62]).concat([[K.x + (F.m.x - K.x) * 0.55, K.z + (F.m.z - K.z) * 0.55, Math.max(0.8, K.D * 0.22), 0.45]]));
      for (const s of S.all) { const B = s.q.body, d = Math.hypot(s.x - K.x, s.z - K.z); if (B?.rig) { B.detail(d, E.qName !== 'low', s.swim, d); } }
      W.grass.gu.uNearCut.value = Math.max(1.4, K.D * 0.34); E.C.uRush.value.set(0.5 - K.side * 0.02, 0.50, 0.030, 0); this.bullet(H, S, F, K); C.updateMatrixWorld(); W.render({ viewModel: false }); cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900; this.copy(H, cv.getContext('2d'), 1600, 900);
    } finally {
      if (this.back) this.free(H); back?.(); [W.shade, W.shadeTo, W.expo] = keep; this.home(H, W);
    } this.ms = Math.round(performance.now() - t0); return cv;
  }

  // the finished sheet: the picture, a dark foot with name and figures, the look inside the body at the side.
  // k: { sp, m, w, d, part, g, s, pic, head }
  async sheet(cv, k) {
    const W = 1600, H = 900, g = cv.getContext('2d'), rtl = dir() === 'rtl', T = font, name = _(SPECIES[k.sp].name), lines = [k.part ? _(PART[k.part]) : '', U.kg(k.w)].filter(Boolean).join(' · '), far = U.m(k.d), sub = [weapon(k.g) ? _(weapon(k.g)) : '', SEASONS[k.s] ? _(SEASONS[k.s].name) : ''].filter(Boolean).join(' · '), title = k.head || _('Dört Mevsim Avcı');
    try { await Promise.all([document.fonts.load(T(90), name + far + title), document.fonts.load(T(40, 500), lines + sub)]); } catch { /* the phone's own letters will do */ }
    const shade = (y0, y1, a) => { const q = g.createLinearGradient(0, y0, 0, y1); for (let i = 0; i <= 8; i++) { const u = i / 8; q.addColorStop(u, `rgba(8, 12, 9, ${(a * u * u * (3 - 2 * u)).toFixed(3)})`); } g.fillStyle = q; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }; shade(470, H, 0.90); shade(150, 0, 0.50);
    const M = 62, pw = 430, ph = 258, X = (x) => (rtl ? W - x : x), room = W - 2 * M - (k.pic ? pw + 50 : 0); g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = rtl ? 'right' : 'left'; g.textBaseline = 'alphabetic';
    const say = (t, x, y, s, w, c, max = room) => pen(g, t, X(x), y, s, w, c, max);
    let x = M; const md = MEDALS[k.m]; if (md?.id) { const r = 27, c = ['', '#c07c43', '#c9d0d6', '#f1c04c', '#9fe6f5'][md.id], cx = X(x + r), cy = 716, q = g.createRadialGradient(cx - 9, cy - 10, 3, cx, cy, r); q.addColorStop(0, '#ffffff'); q.addColorStop(0.35, c); q.addColorStop(1, c); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = q; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(0, 0, 0, .28)'; g.stroke(); x += r * 2 + 20; }
    say(name, x, 746, 92, 700, '#f4f5ec', room - (x - M)); const a = say(far, M, 812, 58, 700, '#ecc062', room * 0.5); say(lines, M + a + 26, 812, 46, 500, '#f4f5ec', room - a - 26); say(sub, M, 858, 31, 500, '#b4bda9'); { mark(g, X(M + 21), 65, 1); say(title, M + 58, 78, 38, 700, '#f4f5ec', 800); } if (k.badge) { g.textAlign = rtl ? 'left' : 'right'; say(k.badge, W - M, 78, 38, 700, '#ecc062', 600); }
    if (k.pic) { const px = rtl ? M : W - M - pw, py = H - M + 14 - ph, box = () => { g.beginPath(); if (g.roundRect) g.roundRect(px, py, pw, ph, 20); else g.rect(px, py, pw, ph); }; g.save(); box(); g.clip(); const q = g.createRadialGradient(px + pw / 2, py + ph * 0.45, 20, px + pw / 2, py + ph * 0.45, pw * 0.62); q.addColorStop(0, '#2f4046'); q.addColorStop(1, '#0f1719'); g.fillStyle = q; g.fillRect(px, py, pw, ph); g.imageSmoothingQuality = 'high'; const s = Math.min(pw / k.pic.width, ph / k.pic.height) * 0.98; g.drawImage(k.pic, px + (pw - k.pic.width * s) / 2, py + (ph - k.pic.height * s) / 2, k.pic.width * s, k.pic.height * s); g.restore(); box(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(238, 240, 230, .42)'; g.stroke(); }
    return cv;
  }

  // ---- a few seconds of film: the last stretch of the flight, the way through the body, and the finished picture
  kind() { return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch { return false; } }) || ''; }
  get films() { return !this.noFilm && !!(globalThis.MediaRecorder && HTMLCanvasElement.prototype.captureStream && this.kind()); }

  // everything for the replay is laid out here; step(dt) draws the next picture onto cv and says false when it is over
  async reel(a, cv, last) {
    const H = this.app.hunt, S = a.stood, k = a.facts, W = H.world, E = H.E, C = E.cam, X = E.C, N = H.film, g = cv.getContext('2d'), VW = cv.width, VH = cv.height, up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(...S.d), half = 0.235, h = a.sp.h * a.scale, rtl = dir() === 'rtl', name = _(SPECIES[k.sp].name), title = _('Dört Mevsim Avcı'), organs = (S.parts || []).map((q) => _(PART[q])); this.guests = this.guests || new Set();
    // as much of the way as the land leaves free
    let L = cl(S.dist * 0.8, 14, 74); for (let s = 6; s < L; s += 2) if (S.at[1] - d.y * s < Math.max(0, W.heightAt(S.at[0] - d.x * s, S.at[2] - d.z * s)) + 0.22) { L = Math.max(s - 2, 8); break; }
    const want = Math.max(h * 1.7 / (2 * half * 0.8), h * 2.3 / (2 * half * WIDE * 0.92), 1.9); let keep = Math.min(want, L * 0.6); for (const q of [1, 0.82, 1.22, 0.66, 1.5]) { const s = want * q; if (s < L * 0.75 && !H.leafy(S.at[0] - d.x * s, S.at[2] - d.z * s)) { keep = s; break; } }
    const from = [S.at[0] - d.x * L, S.at[1] - d.y * L, S.at[2] - d.z * L], b = { p: [...from], replay: true, on: true }, eye = new THREE.Vector3(S.at[0] - d.x * keep, S.at[1] - d.y * keep, S.at[2] - d.z * keep), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), d, up)), lod = new THREE.Vector3();
    const see = (budget, whole) => { W.focus = null; W.zoom = 1; W.terrain.update(eye, C, 1, budget); W.plants.update(eye, C, 1, null, whole); W.rocks.update(eye, C, 1, whole); W.grass.update(eye, C, 1, budget + 1); };
    // the land along the way, seen from its beginning
    const t0 = performance.now(), aim = () => { this.lens(H, half); C.position.set(from[0] - W.origin.x, from[1], from[2] - W.origin.z); C.quaternion.copy(q); C.updateMatrixWorld(); }; W.shT = 0; W.update(eye, 1, 1, 60); this.expo = W.sky.targetExposure * (1 + 0.80 * W.shade * 0.6) * (1 + 0.5 * W.night); for (let i = 0; i < 20; i++) { aim(); see(60, true); if ((W.ready() >= 1 && !W.grass.left && i > 0) || performance.now() - t0 > 1500) break; await new Promise((ok) => setTimeout(ok, 25)); if (H.world !== W) return null; }
    try { await document.fonts.load(font(60), name + title + organs.join('') + U.m(S.dist)); } catch { /* as before */ }
    // what is written over it, once for the flight and once for the body
    const over = (big, gold, small) => { const c = document.createElement('canvas'); c.width = VW; c.height = VH; const o = c.getContext('2d'), z = VW / 1600, X0 = (x) => (rtl ? 1600 - x : x), n = o.createLinearGradient(0, 640, 0, 900); n.addColorStop(0, 'rgba(8, 12, 9, 0)'); n.addColorStop(1, 'rgba(8, 12, 9, .78)'); o.scale(z, z); o.fillStyle = n; o.fillRect(0, 640, 1600, 260); o.direction = rtl ? 'rtl' : 'ltr'; o.textAlign = rtl ? 'right' : 'left'; mark(o, X0(83), 65, 1); pen(o, title, X0(120), 78, 38, 700, '#f4f5ec', 900); const y = small ? 800 : 836, w = pen(o, big, X0(62), y, 84, 700, '#f4f5ec', 1000); if (gold) pen(o, gold, X0(62 + w + 30), y, 60, 700, '#ecc062', 400); if (small) pen(o, small, X0(62), 850, 38, 500, '#d7ddcb', 1470); return c; };
    const o0 = over(name, U.m(S.dist)), o1 = S.way && a.sp && !a.sp.bird ? over(_(PART[S.part]) || '', '', organs.length > 1 ? organs.join(' › ') : '') : null, vmax = Math.max((L - keep * 1.4) / 0.95, keep); let act = 0, t = 0, s = 0, white = 0, mine = false; Object.assign(N, { b, a, from, far: L, keep, half, mach: S.mach || 2.1, s: 0, part: 0, t: 0, hold: 0 }); N.dress(S.gun?.id === 'bow');
    const shut = () => { if (mine) { N.ray.close(); mine = false; } N.part = 0; };
    const draw = (paint, o) => {
      this.put(H, S); const undo = this.bare(H); try { this.lens(H, half); N.dir.copy(d); if (!act) { N.q.copy(q); } paint(); const p = C.position, e = lod.set(eye.x - W.origin.x, eye.y, eye.z - W.origin.z); C.updateMatrixWorld(); W.terrain.update(eye, C, 1, 2); W.plants.update(eye, C, 1, null, false); W.rocks.update(eye, C, 1, false); W.grass.update(eye, C, 1, 2); for (const v of S.all) { const B = v.q.body; if (B?.rig) { const D = Math.hypot(v.x - W.origin.x - p.x, v.z - W.origin.z - p.z); B.detail(D, E.qName !== 'low', v.swim, D); } } X.uWhite.value = white; W.render({ viewModel: false, lod: e }); this.copy(H, g, VW, VH); if (o) g.drawImage(o, 0, 0); } finally { undo(); this.free(H); }
    };
    const step = (dt) => {
      if (H.world !== W) return false; t += dt; white = Math.max(0, white - dt * 5);
      if (act === 0) { const left = L - s; s = Math.min(L, s + dt * (left > keep * 1.4 ? vmax : Math.min(vmax, 10 * Math.max(0.14 * keep, left)))); if (s >= L) { act = o1 ? 1 : 2; t = 0; if (o1) this.app.sound.play('hit', { vol: 1 }); } else { b.p = [from[0] + d.x * s, from[1] + d.y * s, from[2] + d.z * s]; N.t = t; S.beat = 0.2 + Math.min(1.1, t); draw(() => { C.quaternion.copy(q); C.position.set(0, 0, 0); C.updateMatrixWorld(); N.place(H, dt); }, o0); return true; } }
      if (act === 1) { if (!mine) { this.put(H, S); this.lens(H, half); N.open(H, a, S.way, S.force); this.free(H); mine = true; white = 0.55; t = 0; } if (t > 1.62) { shut(); act = 2; t = 0; } else { N.t = t; draw(() => N.place(H, dt), o1); return true; } }
      if (act === 2) { if (t <= dt) { white = 1; t = 0; act = 3; this.app.sound.play('cek', { vol: 0.8 }); } }
      const u = cl(t / 1.9, 0, 1), z = 1.07 - 0.07 * (1 - (1 - u) ** 3), w = VW * z, v = VH * z; g.drawImage(last, (VW - w) / 2, (VH - v) / 2, w, v); if (white > 0) { g.fillStyle = `rgba(255, 255, 255, ${white.toFixed(3)})`; g.fillRect(0, 0, VW, VH); } return t < 1.9;
    };
    return { step, begin: () => { if (S.gun?.id === 'bow') this.app.sound.play('yay', { vol: 0.9 }); else this.app.sound.shot(S.gun, S.supp); }, end: () => { shut(); delete S.beat; N.node.visible = false; this.home(H, W); }, get act() { return act; }, info: { L, keep } };
  }

  // records the replay while it runs on cv. Returns { blob, url, file } or null
  async film(a, cv) {
    if (this.reelOf?.a === a) return this.reelOf; const K = await this.make(a), me = (this.run = {}), type = this.kind(), snd = this.app.sound; if (!K || !type) return null;
    const go = async (loud) => {
      const R = await this.reel(a, cv, K.cv); if (!R) return null; let tap = null, st = null; try {
        if (this.run !== me) return null; R.step(0); st = cv.captureStream(30); tap = loud ? snd.tap() : null; if (tap) st.addTrack(tap.track); const rec = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 7e6, audioBitsPerSecond: 128e3 }), L = []; rec.ondataavailable = (e) => { if (e.data?.size) L.push(e.data); }; const over = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = (e) => no(e.error || new Error('kayıt')); }); over.catch(() => {}); rec.start(); R.begin();
        let was = performance.now(); await new Promise((ok) => { const f = () => { const now = performance.now(), dt = Math.min(0.1, (now - was) / 1000); if (dt < 0.024) return requestAnimationFrame(f); was = now; let on = false; try { on = this.run === me && this.app.state === 'share' && !document.hidden && R.step(dt); } catch (e) { console.warn('video', e && e.stack || e); this.run = null; } if (on) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
        await new Promise((ok) => setTimeout(ok, 120)); if (rec.state !== 'inactive') rec.stop(); await Promise.race([over, new Promise((ok) => setTimeout(ok, 6000))]); if (this.run !== me) return null; return new Blob(L, { type: type.split(';')[0] });
      } finally { tap?.end(); st?.getTracks().forEach((q) => q.stop()); R.end(); }
    };
    for (const loud of snd.ctx?.state === 'running' ? [true, false] : [false]) { let blob = null; try { blob = await go(loud); } catch (e) { console.warn('video', e?.name || e); } if (this.run !== me) return null; if (blob && blob.size > 20000 && await this.plays(blob)) { if (this.reelOf) URL.revokeObjectURL(this.reelOf.url); return (this.reelOf = { a, blob, url: URL.createObjectURL(blob), file: K.file.replace(/\.jpg$/, blob.type.includes('mp4') ? '.mp4' : '.webm') }); } }
    this.noFilm = true; return null;
  }
  // does the phone itself accept what it has recorded?
  plays(blob) { return new Promise((ok) => { const v = document.createElement('video'), u = URL.createObjectURL(blob), end = (r) => { clearTimeout(t); v.removeAttribute('src'); URL.revokeObjectURL(u); ok(r); }, t = setTimeout(() => end(false), 5000); v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.onloadedmetadata = () => end(v.videoWidth > 0); v.onerror = () => end(false); v.src = u; v.load(); }); }

  // the round in front of the camera, pointing at the animal
  bullet(H, S, F, K) {
    const N = H.film, C = H.E.cam, m = (C.updateMatrixWorld(), C.matrixWorld.elements), f = new THREE.Vector3(-m[8], -m[9], -m[10]), r = new THREE.Vector3(m[0], m[1], m[2]), u = new THREE.Vector3(m[4], m[5], m[6]), g = K.D * 0.24, H2 = 2 * HALF * g, x = -0.47 * K.side * WIDE * 0.5 * 1.12, o = H.world.origin, to = new THREE.Vector3(S.at[0] - o.x, S.at[1], S.at[2] - o.z).sub(C.position), z = to.dot(f) || 1, hx = to.dot(r) / z / (2 * HALF), hy = cl(to.dot(u) / z / (2 * HALF), -0.16, 0.30), y = hy - 0.075, n = N.node; // a little below the place it is going to hit
    const ar = S.gun?.id === 'bow'; if (ar) n.scale.set(1.5 * H2, 1.5 * H2, 0.82 * H2); else n.scale.setScalar(0.155 * H2 / 0.042); n.position.copy(C.position).addScaledVector(f, g).addScaledVector(r, x * H2).addScaledVector(u, y * H2); const q = 0.98, s = new THREE.Vector3().addScaledVector(r, hx - x).addScaledVector(u, hy - y).normalize(); n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), f.clone().multiplyScalar(Math.cos(q)).addScaledVector(s, Math.sin(q)).normalize());
    N.round.material.depthTest = N.trail.material.depthTest = true; N.dress(ar); N.bow.visible = N.stern.visible = N.trail.visible = !ar; N.trail.scale.set(1, 1, 1); N.uLamp.value = 0; N.uA.value = 0.9; const mu = Math.tan(Math.asin(1 / 2.1)); N.bow.scale.set(mu / 0.469, mu / 0.469, 1); N.stern.scale.set(mu / 0.423, mu / 0.423, 1); N.round.rotation.z = 0.6; n.visible = true; n.updateMatrixWorld(true); void F;
  }
}
