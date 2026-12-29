// Starts everything, keeps the screen, the sound and the save in step, and moves between camp and hunt.
import * as THREE from '../lib/three.module.js';
import { Engine } from './engine.js';
import { Sky } from './sky.js';
import { loadShared } from './world.js';
import { loadTexture } from './assets.js';
import { Save } from './save.js';
import { Sound } from './audio.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Hunt, hourOf } from './hunt.js';
import { Ui } from './ui.js';
import { MapView } from './mapview.js';
import { Studio } from './studio.js';
import { LEVELS } from './senses.js';
import { SEASONS } from './seasons.js';

const Q = new URLSearchParams(location.search), root = document.getElementById('root'), sleep = (t) => new Promise((k) => setTimeout(k, t));

export class App {
  constructor() {
    this.base = ''; this.save = new Save(); this.sound = new Sound(this.base); this.hud = new Hud(root); this.input = new Input(document.getElementById('touch'), document.getElementById('stick')); this.ui = new Ui(root, this); this.map = new MapView(root, this); this.state = 'camp'; this.hunting = false; this.ms = 16; this.busy = false; this.last = 0; this.studio = null; this.studioWant = false; this.hud.show(false);
    this.hud.on = (a, on) => { this.sound.start(); if (this.state === 'hunt') this.hunt.key(a, on); }; this.hud.onDrag = (dx, dy) => { const r = this.input.rot; this.input.look[0] += r ? dy : dx; this.input.look[1] += r ? -dx : dy; }; this.hud.onZoom = (k) => { if (this.state === 'hunt') this.hunt.setZoom(k); };
    this.input.onKey = (c, d) => { const K = { Space: 'fire', KeyF: 'aim', KeyB: 'bino', KeyR: 'reload', KeyC: 'stance', KeyM: 'map', Escape: 'menu', ShiftRight: 'breath', KeyE: 'breath', KeyX: 'call', KeyH: 'med', Minus: 'zm', Equal: 'zp' }; if (K[c] && this.state === 'hunt') this.hunt.key(K[c], d); };
    addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250)); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save.flush(true); this.sound.suspend(); if (this.state === 'hunt') this.pause(); } else this.sound.resume(); }); addEventListener('pagehide', () => this.save.flush(true));
    document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault()); root.addEventListener('touchmove', (e) => { if (!e.target.closest('.scroll,input') && e.cancelable) e.preventDefault(); }, { passive: false });
    this.save.on = () => { this.applyAll(); if (this.ui.open) this.ui.draw(); };
  }

  async boot() {
    const s = this.save.s; this.applyAll(); this.resize(); this.ui.show('camp');
    try { this.engine = new Engine(document.getElementById('gl'), this.quality()); } catch (e) { console.warn(e); this.ui.oops('Oyun açılamadı', 'Bu tarayıcı 3B görüntüyü desteklemiyor. iPhone’unu en yeni iOS sürümüne güncelleyip tekrar dene.', '', null); return; }
    this.engine.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.save.flush(true); this.ui.oops('Görüntü durdu', 'Telefon oyunun belleğini geri aldı. Oyun kayıtlı, yeniden açman yeterli.', 'Yeniden aç', () => location.reload()); });
    this.resize(); this.hunt = new Hunt(this); this.hunt.resize(this.w, this.h); this.shared = loadShared(this.engine, this.base).then(async (sh) => { if (!this.engine.sky) { this.engine.sky = new Sky(this.engine.r, this.engine.U, sh.noise); this.engine.scene.add(this.engine.sky.dome); } this.hunt.wood = await loadTexture(this.base + 'assets/walnut.webp', { srgb: true, repeat: true, aniso: 2 }); this.studio = new Studio(this.engine, this.hunt.wood); if (this.studioWant) this.studioOn(true, true); return sh; }); this.shared.catch((e) => { console.warn('dosyalar yüklenemedi', e); this.failed = true; });
    requestAnimationFrame((t) => this.loop(t)); this.save.link(); void s; window.__booted = true;
  }

  quality() { const q = Q.get('q') || this.save.s.set.quality; if (q !== 'auto') return q; return this.save.s.set.slow ? 'low' : 'mid'; }
  applyAll() { this.sound.setVolume(this.save.s.set.sound); root.classList.toggle('left', !!this.save.s.set.left); this.input.left = !!this.save.s.set.left; }
  applySet(k) { const S = this.save.s.set; if (k === 'sound') this.sound.setVolume(S.sound); else if (k === 'left') this.applyAll(); else if (k === 'wide') this.resize(); else if (k === 'level' && this.hunt?.fauna) this.hunt.fauna.level = LEVELS[S.level]; else if (k === 'quality') { if (this.engine) { this.engine.setQuality(this.quality()); this.engine.scale = 1; this.dirtyWorld = true; this.resize(); } } }
  resize() {
    const W = innerWidth, H = innerHeight, rot = !!this.save.s.set.wide && H > W; root.classList.toggle('rot', rot); this.input.rot = rot; const w = rot ? H : W, h = rot ? W : H; root.classList.toggle('land', w > h); this.w = w; this.h = h; this.input.place(); if (this.engine) { this.engine.resize(w, h, Math.min(3, devicePixelRatio || 1)); if (this.hunt) this.hunt.resize(w, h); } if (this.map.open) { this.map.size(); this.map.paint(); this.map.draw(); }
  }

  // ---- places
  async go() {
    if (this.busy) return; this.busy = true; const { season, time } = this.save.s.last; this.sound.start(); this.ui.load(season, SEASONS[season].name); this.ui.progress(0.02); this.ui.hide(); this.hud.uncard(); this.hud.unhint();
    try { await sleep(30); await this.shared; if (this.failed) throw new Error('dosya'); if (this.dirtyWorld) { this.hunt.close(); this.dirtyWorld = false; } await this.hunt.open(season, time, (k) => this.ui.progress(k)); this.hunting = true; this.field(); }
    catch (e) { console.error('av açılamadı', e && e.stack || e); this.ui.unload(); this.ui.show('camp'); this.ui.oops('Av açılamadı', 'Bağlantın kopmuş olabilir. Biraz sonra yeniden dene.', 'Tamam', () => { if (this.failed) location.reload(); }); }
    this.busy = false;
  }
  field() { this.ui.unload(); this.ui.unsheet(); this.map.hide(); this.ui.hide(); this.hud.show(true); this.input.on = true; this.input.clear(); this.hunt.active = true; this.state = 'hunt'; this.last = 0; this.slowT = 0; }
  leave(state) { this.state = state; this.input.on = false; this.input.clear(); if (this.hunt) { this.hunt.active = false; if (this.hunt.pl) this.hunt.pl.holding = false; } this.sound.hush(); }
  pause() { if (this.state !== 'hunt') return; this.leave('pause'); this.ui.pause(); this.save.flush(true); }
  async resume() { if (!this.hunting) return this.go(); if (this.dirtyWorld) { this.save.s.spot[this.hunt.world.S.id] = { x: Math.round(this.hunt.pl.x), z: Math.round(this.hunt.pl.z), yaw: this.hunt.pl.yaw }; this.save.s.last.season = this.hunt.world.S.id; return this.go(); } this.field(); }
  openMap() { if (this.state !== 'hunt') return; this.leave('map'); this.map.show(); }
  camp(tab = 'camp', end) { this.leave('camp'); this.hud.show(false); if (end) this.hunting = false; this.save.flush(true); this.ui.show(tab); }
  async cover(title, fn) { if (this.busy) return; this.busy = true; this.map.hide(); this.leave('load'); this.ui.load(this.hunt.world.S.id, title); await sleep(30); try { await fn((k) => this.ui.progress(k)); } catch (e) { console.error(e && e.stack || e); } this.busy = false; this.field(); }
  travel(x, z, yaw) { return this.cover('Yoldasın', (p) => this.hunt.travel(x, z, yaw, p)); }
  near() { const H = this.hunt; if (H.alarmed) { this.resume(); H.hud.note('Yakındaki hayvanlar tetikteyken yola çıkılmaz'); return; } const at = H.seek([H.pl.x, H.pl.z], false); return this.travel(at.x, at.z, at.yaw); }
  rest(time) { const T = { dawn: 'Şafak söküyor', noon: 'Güneş tepede', dusk: 'Akşam oluyor', night: 'Gece çöktü' }; return this.cover(T[time], (p) => this.hunt.rest(time, p)); }
  rescued(a) { const s = this.save.s, lost = Math.round(s.money * 0.1); s.money -= lost; this.leave('down'); this.hunt.fauna.clearAll(); s.spot = {}; this.save.flush(true); this.hunt.newDay(); this.ui.rescue(a.sp.name, lost); }
  kitChanged() { if (this.hunting && this.hunt?.world) this.hunt.outfit(); }
  wipe() { this.save.reset(); this.hunting = false; this.hunt?.close(); this.applyAll(); this.ui.show('camp'); }
  studioOn(v, force) { if (v === this.studioWant && !force) return; this.studioWant = v; if (!this.studio) return; if (v) this.studio.light(); else this.studio.done(); }

  // ---- every frame
  loop(t) {
    requestAnimationFrame((q) => this.loop(q)); if (this.lost || this.hold) return; const raw = this.last ? (t - this.last) / 1000 : 0.016; this.last = t; const dt = Math.min(0.05, Math.max(0.001, raw));
    if (this.state === 'hunt' && !this.busy) { this.hunt.frame(dt); this.pace(raw * 1000); }
    else if (this.studioWant && this.studio && this.ui.open) { if (this.stageGun) { this.studio.show(this.stageGun.gun, this.stageGun.kit); const el = root.querySelector('.stage'); if (el) { let x = el.offsetLeft, y = el.offsetTop, p = el.offsetParent; while (p && p !== root) { x += p.offsetLeft; y += p.offsetTop; p = p.offsetParent; } this.studio.render(dt, { x, y, w: el.offsetWidth, h: el.offsetHeight }, this.w, this.h); } } }
  }
  // keep the picture smooth: draw fewer pixels when the phone falls behind, more when it has time to spare
  pace(ms) {
    if (ms > 250 || Q.has('fix')) return; this.ms += (ms - this.ms) * 0.05; this.slowT = (this.slowT || 0) + ms; if (this.slowT < 1500) return; const E = this.engine, top = this.topScale || 1.5; let k = E.scale; if (this.ms > 24) { this.topScale = Math.max(0.5, k * 0.94); k *= this.ms > 36 ? 0.72 : 0.85; } else if (this.ms < 17.6 && k < top) k = Math.min(top, k * 1.1); else return; k = Math.max(0.34, Math.min(1.5, k)); this.slowT = 0; if (Math.abs(k - E.scale) < 0.01) { if (k <= 0.35 && this.ms > 34 && E.qName !== 'low' && this.save.s.set.quality === 'auto') { this.save.s.set.slow = true; this.save.touch(); E.setQuality('low'); E.scale = 0.8; E.resize(this.w, this.h, Math.min(3, devicePixelRatio || 1)); } return; } E.scale = k; E.resize(this.w, this.h, Math.min(3, devicePixelRatio || 1));
  }
}
export { hourOf, THREE };
