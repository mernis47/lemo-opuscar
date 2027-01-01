// Starts everything, keeps the screen, the sound and the save in step, and moves between camp and hunt.
import * as THREE from '../lib/three.module.js';
import { Engine } from './engine.js';
import { Sky } from './sky.js';
import { loadShared } from './world.js';
import { loadTexture } from './assets.js';
import { Save } from './save.js';
import { Sound } from './audio.js';
import { Hud } from './hud.js';
import { Input, turnedLists } from './input.js';
import { Hunt, hourOf } from './hunt.js';
import { Ui } from './ui.js';
import { MapView } from './mapview.js';
import { Studio } from './studio.js';
import { Cabin } from './cabin.js';
import { LEVELS } from './senses.js';
import { SEASONS } from './seasons.js';
import { SPECIES } from './species.js';
import { Pace } from './pace.js';
import { Coop } from './coop.js';
import { Voice } from './voice.js';
import { Weekly } from './weekly.js';
import { Post } from './post.js';
import { fresh } from './wild.js';
import { _, use, guess, lang } from './i18n.js';

const Q = new URLSearchParams(location.search), root = document.getElementById('root'), sleep = (t) => new Promise((k) => setTimeout(k, t));

export class App {
  constructor() {
    this.base = ''; this.box = document.getElementById('box'); this.save = new Save(); this.sound = new Sound(this.base); this.hud = new Hud(root); this.input = new Input(document.getElementById('touch'), document.getElementById('stick')); this.hud.inp = this.input; this.ui = new Ui(root, this); this.map = new MapView(root, this); this.coop = new Coop(this); this.voice = new Voice(this); this.weekly = new Weekly(this); this.post = new Post(this); this.state = 'camp'; this.hunting = false; this.pace = new Pace(this); this.busy = false; this.last = 0; this.studio = null; this.studioWant = false; this.cabin = null; this.cabinWant = false; this.hud.show(false);
    this.hud.on = (a, on) => { this.sound.start(); if (this.state === 'hunt') this.hunt.key(a, on); }; this.hud.onDrag = (a, b, t) => { const p = this.input.pt(a), q = this.input.pt(b); this.input.addLook(q[0] - p[0], q[1] - p[1], t); }; this.hud.onMute = (id) => this.voice.mute(id);
    this.input.onKey = (c, d) => { const K = { Space: 'fire', KeyF: 'aim', KeyB: 'bino', KeyR: 'reload', KeyC: 'stance', KeyM: 'map', Escape: 'menu', ShiftRight: 'breath', KeyE: 'breath', KeyX: 'call', KeyH: 'med', KeyG: 'shout', KeyT: 'sig', KeyV: 'mic', Minus: 'zm', Equal: 'zp' }; if (K[c] && this.state === 'hunt') this.hunt.key(K[c], d); };
    // a phone tells the new size late, and sometimes twice, after it is turned: look again a few times
    const soon = () => { this.resize(); for (const t of [80, 250, 600, 1200]) setTimeout(() => this.resize(), t); }; addEventListener('resize', soon); addEventListener('orientationchange', soon); globalThis.visualViewport?.addEventListener('resize', soon); if (globalThis.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.box); turnedLists(root, this.input);
    document.addEventListener('visibilitychange', () => { this.coop.party.sleep(document.hidden); this.voice.sleep(document.hidden); if (document.hidden) { this.keep(); this.save.flush(true); this.sound.suspend(); if (this.state === 'hunt') this.pause(); } else this.sound.resume(); }); addEventListener('pagehide', () => { this.keep(); this.save.flush(true); this.coop.party.sleep(true); this.voice.sleep(true); }); addEventListener('pageshow', () => { this.coop.party.sleep(false); this.voice.sleep(document.hidden); });
    document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('.shot img')) e.preventDefault(); }); document.addEventListener('dblclick', (e) => e.preventDefault()); root.addEventListener('touchmove', (e) => { if (!e.target.closest('.scroll,input') && e.cancelable) e.preventDefault(); }, { passive: false });
    this.save.on = () => { this.applyAll(); this.resize(); this.setLang(this.save.s.set.lang || lang(), true); this.weekly.tell(); this.voice.back(); this.voice.setVolume(); };
  }

  async boot() {
    const s = this.save.s; this.applyAll(); this.resize(true); await this.setLang(s.set.lang || guess(), true); this.ui.show('camp');
    try { this.engine = new Engine(document.getElementById('gl'), this.quality()); } catch (e) { console.warn(e); this.ui.oops(_('Oyun açılamadı'), _('Bu tarayıcı 3B görüntüyü desteklemiyor. iPhone’unu en yeni iOS sürümüne güncelleyip tekrar dene.'), '', null); return; }
    this.engine.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.coop.party.sleep(true); this.save.flush(true); this.ui.oops(_('Görüntü durdu'), _('Telefon oyunun belleğini geri aldı. Oyun kayıtlı, yeniden açman yeterli.'), _('Yeniden aç'), () => location.reload()); });
    this.fit(); this.hunt = new Hunt(this); this.hunt.resize(this.w, this.h); this.shared = loadShared(this.engine, this.base).then(async (sh) => { if (!this.engine.sky) { this.engine.sky = new Sky(this.engine.r, this.engine.U, sh.noise, this.engine.qName === 'low'); this.engine.scene.add(this.engine.sky.dome); } this.hunt.wood = await loadTexture(this.base + 'assets/walnut.webp', { srgb: true, repeat: true, aniso: 2 }); this.studio = new Studio(this.engine, this.hunt.wood); if (this.studioWant) this.studioOn(true, true); if (this.cabinWant) this.cabinOn(true, true); return sh; }); this.shared.catch((e) => { console.warn('dosyalar yüklenemedi', e); this.failed = true; });
    requestAnimationFrame((t) => this.loop(t)); this.save.link(); globalThis.claude?.use?.('downloads').then((d) => { this.files = d; }, () => {}); this.coop.party.open(); this.weekly.tell(); this.voice.back(); void s; window.__booted = true;
  }

  // quiet: at start, before anything is on the screen
  async setLang(id, quiet) {
    try { await use(id, this.base); } catch (e) { console.warn('lang', e); this.ui.words(); this.hud.words(); if (!quiet) this.ui.oops(_('Dil yüklenemedi'), _('Bağlantın kopmuş olabilir. Biraz sonra yeniden dene.'), _('Tamam')); return; }
    if (!quiet) { this.save.s.set.lang = id; this.save.touch(); this.save.flush(true); } this.ui.words(); this.hud.words(); if (this.ui.open) this.ui.draw(true);
  }
  quality() { const q = Q.get('q') || this.save.s.set.quality; return q === 'auto' ? 'mid' : q; }
  applyAll() { this.sound.setVolume(this.save.s.set.sound); root.classList.toggle('left', !!this.save.s.set.left); this.input.left = !!this.save.s.set.left; this.input.spin = this.save.s.set.spin !== false; }
  applySet(k) { const S = this.save.s.set; if (k === 'sound') this.sound.setVolume(S.sound); else if (k === 'chat') this.voice.setVolume(); else if (k === 'spin') this.applyAll(); else if (k === 'left') { this.applyAll(); this.resize(true); } else if (k === 'wide' || k === 'flip') this.resize(); else if (k === 'level' && this.hunt?.fauna && !this.hunt.co && !this.hunt.week) this.hunt.fauna.level = LEVELS[S.level]; else if (k === 'quality') { if (this.engine) { this.engine.setQuality(this.quality()); this.engine.scale = 1; this.dirtyWorld = true; this.gauged = null; this.pace.thin(false); this.fit(); } } }
  // The game has its own screen: always lying on its side unless that is turned off, and drawn larger or smaller so that it fills the page whatever its size.
  resize(force) {
    const box = this.box, W = box.clientWidth || innerWidth, H = box.clientHeight || innerHeight, c = getComputedStyle(box), pad = (q) => parseFloat(c['padding' + q]) || 0, wide = !!this.save.s.set.wide, key = [W, H, pad('Top'), pad('Right'), pad('Bottom'), pad('Left'), devicePixelRatio, wide, this.save.s.set.flip, this.input.left].join(); if (!W || !H || (key === this.sizeKey && !force)) return; this.sizeKey = key;
    const rot = wide && H > W ? (this.save.s.set.flip ? -1 : 1) : 0, w = rot ? H : W, h = rot ? W : H, land = w > h, lim = (x, a, b) => Math.max(a, Math.min(b, x));
    const k = this.k = land ? (h < 340 || w < 600 ? Math.min(h / 340, w / 600) : lim(Math.min(h / 480, w / 860), 1, 1.8)) : w < 360 ? w / 360 : lim(w / 480, 1, 1.6), vw = w / k, vh = h / k;
    // edges covered by the notch, a bar or the home line; keep the thumb off the home line even when the phone does not tell
    const e = rot > 0 ? { t: pad('Right'), r: Math.max(16, pad('Bottom')), b: pad('Left'), l: pad('Top') } : rot < 0 ? { t: pad('Left'), r: pad('Top'), b: pad('Right'), l: Math.max(16, pad('Bottom')) } : { t: pad('Top'), r: pad('Right'), b: pad('Bottom'), l: pad('Left') }, S = root.style; for (const q in e) { e[q] /= k; S.setProperty('--s' + q, e[q].toFixed(1) + 'px'); }
    S.width = vw + 'px'; S.height = vh + 'px'; S.setProperty('--w', vw.toFixed(1) + 'px'); S.setProperty('--h', vh.toFixed(1) + 'px'); S.transform = rot > 0 ? `translate(${W}px, 0) rotate(90deg) scale(${k})` : rot < 0 ? `translate(0, ${H}px) rotate(-90deg) scale(${k})` : k === 1 ? 'none' : `scale(${k})`; root.classList.toggle('rot', !!rot); root.classList.toggle('land', land); root.classList.toggle('lowh', wide && !rot && land && H < Math.min(screen.width, screen.height) * 0.9 && matchMedia('(pointer: coarse)').matches); this.w = vw; this.h = vh; this.real = { W, H, rot };
    this.input.frame({ rot, k, W, H, vw, vh, safe: e }); this.fit(); if (this.hunt) this.hunt.resize(vw, vh); this.cabin?.tag(true); if (this.map.open) { this.map.size(); this.map.paint(); this.map.draw(); }
  }
  fit() { if (this.engine) this.engine.resize(this.w, this.h, Math.min(3, devicePixelRatio || 1) * this.k); }

  // ---- places
  // the shooting range. gun: a rifle to try, or nothing for the one in hand
  range(gun) { if (this.coop.party.id) return; this.keep(); const H = this.hunt; if (this.hunting && H?.yard && !this.dirtyWorld) { H.yard.gun = gun || null; H.outfit(); return this.resume(); } return this.go(false, null, { gun }); }
  // team: with the friends (coop.js); back: go on where a hunt was left (hunt.js, keep); yard: to the range (range.js); week: the hunt of the week (weekly.js)
  // wild: the game of staying alive (wild.js)
  async go(team, back, yard, week, wild) {
    if (this.busy) return; const C = this.coop; if (!team && C.party.id) C.leave(); this.busy = true; const { season, time } = team ? C.set : back ? { season: back.e, time: this.save.s.last.time } : week ? { season: week.season } : wild ? { season: wild.e } : this.save.s.last; this.sound.start(); this.ui.load(season, yard ? _('Atış poligonu') : week ? _('Haftanın avı') : wild ? _('Hayatta kal') : _(SEASONS[season].name)); this.ui.progress(0.02); this.ui.hide(); this.hud.uncard(); this.hud.unhint();
    try { await sleep(30); await this.shared; if (this.failed) throw new Error('dosya'); if (this.dirtyWorld) { this.hunt.close(); this.dirtyWorld = false; } await this.hunt.open(season, time, (k) => this.ui.progress(k), team ? C : null, back, yard, week, wild); await this.gauge(); this.hunting = true; this.field(); if (team) C.begin(); if (week) this.hud.note(_('Haftanın avı: {0}. Tek hayvan hakkın var, atışını iyi seç.', _(SPECIES[week.sp].name)), 6); }
    catch (e) { console.error('av açılamadı', e && e.stack || e); if (team) C.leave(); this.hunting = false; this.ui.unload(); this.ui.show('camp'); this.ui.oops(_('Av açılamadı'), _('Bağlantın kopmuş olabilir. Biraz sonra yeniden dene.'), _('Tamam'), () => { if (this.failed) location.reload(); }); }
    this.busy = false;
  }
  // staying alive. e: the season of a new game, or nothing: go on where it was left
  live(e) { if (this.busy || this.coop.party.id) return; this.keep(); const s = this.save.s; if (e || !SEASONS[s.wild?.e]) { s.wild = fresh(SEASONS[e] ? e : 'summer'); this.save.touch(); } return this.go(false, null, null, null, s.wild); }
  // what can be made; the world stands still meanwhile
  craft() { if (this.state !== 'hunt' || !this.hunt.wild) return; this.leave('pause'); this.hud.unhint(); this.ui.craft(); }
  nap(long) { return this.cover(long ? _('Uyuyorsun') : _('Dinleniyorsun'), (p) => this.hunt.wild.nap(long, p)); }
  // why: a line that says what happened
  fainted(why) { this.leave('down'); this.hud.uncard(); this.hud.unhint(); this.ui.faint(why, () => this.cover(_('Uyanıyorsun'), (p) => this.hunt.wild.wake(p))); }
  // a try at the hunt of the week; a hunt alone that stands in the field is put away first
  tryWeek() { if (this.busy || this.coop.party.id) return; this.keep(); return this.go(false, null, null, this.weekly.begin()); }
  // its shot has been fired: what it is worth
  weekOver() { this.map.hide(); this.ui.hide(); this.hud.uncard(); this.hud.unhint(); this.leave('end'); this.ui.weekEnd(this.weekly.done); }
  // how fast is this phone? asked once, under the cover; what it managed in a hunt is remembered
  async gauge() { if (Q.has('fix')) return; const W = this.hunt.world, k = this.quality(); if (this.gauged === k) { this.pace.fresh(); return; } if (this.pace.recall(this.save.s.set.quality === 'auto')) { this.gauged = this.quality(); return; } try { await this.pace.measure(() => W.render({ viewModel: true }), this.save.s.set.quality === 'auto'); this.gauged = k; } catch (e) { console.warn('hız ölçülemedi', e); } }
  field() { this.ui.unload(); this.ui.unsheet(); this.map.hide(); this.ui.hide(); this.hud.show(true); this.input.on = true; this.input.clear(); this.hunt.active = true; this.state = 'hunt'; this.last = 0; if (this.hunt.world) this.hunt.frame(0.001, true); this.pace.begin(); this.awake(true); } // the first picture after the cover is a clean one
  // the screen stays lit while the hunter lies in wait
  async awake(on) { try { if (on) { if (!this.wake || this.wake.released) this.wake = await navigator.wakeLock?.request('screen'); } else { const w = this.wake; this.wake = null; await w?.release(); } } catch { /* the phone may refuse */ } }
  leave(state) { this.state = state; if (state !== 'load' && state !== 'map') this.awake(false); this.input.on = false; this.input.clear(); if (this.hunt) { this.hunt.active = false; if (this.hunt.pl) this.hunt.pl.holding = false; } this.sound.hush(); }
  // the hunt alone, as it stands now, goes into the save
  keep() { if (!this.hunting || this.busy || !this.hunt) return; const k = this.hunt.keep(); if (k) { this.save.s.back = k; this.save.touch(); } }
  // go on with the hunt that was left
  cont() { const k = this.save.s.back; return k && k.v === 1 && SEASONS[k.e] && [k.x, k.z, k.y, k.h].every(Number.isFinite) ? this.go(false, k) : this.go(); }
  // save everything, say so, and leave
  async quit() {
    if (this.busy) return; this.keep(); if (this.coop.party.id) { this.coop.leave(); this.hunting = false; } this.map.hide(); this.hud.uncard(); this.hud.unhint(); this.hud.show(false); this.leave('camp'); this.ui.show('camp'); const n = (this.quitN = (this.quitN || 0) + 1); this.ui.bye(-1); const [r] = await Promise.all([this.save.sure(), sleep(450)]); if (n === this.quitN && this.state === 'camp' && this.ui.leaving) this.ui.bye(r);
  }
  pause() { if (this.state !== 'hunt') return; this.leave('pause'); const show = () => { this.state = 'pause'; this.ui.pause(); if (!this.hunt.yard) this.ui.shotKey(show); }; show(); this.keep(); this.save.flush(true); }
  async resume() { const co = !!this.hunt?.co; if (!this.hunting || (this.dirtyWorld && co)) return this.go(co); if (this.dirtyWorld && this.hunt.yard) return this.go(false, null, { gun: this.hunt.yard.gun }); if (this.dirtyWorld && this.hunt.week) return this.tryWeek(); if (this.dirtyWorld && this.hunt.wild) return this.live(); if (this.dirtyWorld) { this.keep(); return this.cont(); } this.field(); }
  // a race is over: the result over the picture of the land
  ended(R) { this.map.hide(); this.ui.hide(); this.ui.unask(); this.hud.uncard(); this.hud.unhint(); this.hud.show(true); this.leave('end'); this.ui.result(R); }
  openMap() { if (this.state !== 'hunt') return; this.leave('map'); this.map.show(); }
  camp(tab = 'camp', end) { this.keep(); this.leave('camp'); this.hud.show(false); if (end) this.hunting = false; this.save.flush(true); this.ui.show(tab); }
  async cover(title, fn) { if (this.busy) return; this.busy = true; this.map.hide(); this.ui.unsheet(); this.ui.hide(); this.hud.unsign(); this.leave('load'); this.ui.load(this.hunt.world.S.id, title); await sleep(30); try { await fn((k) => this.ui.progress(k)); } catch (e) { console.error(e && e.stack || e); } this.busy = false; this.field(); }
  // low: to a herd chosen by the game, crouched; otherwise to a place picked on the map
  travel(x, z, yaw, low) { return this.cover(_('Yoldasın'), (p) => this.hunt.travel(x, z, yaw, p, low, !low)).then(() => { if (!low && this.hunt.short > 60) this.hunt.hud.note(_('Yakında av var. Gerisini yürüyerek git.'), 4.5); }); }
  near() { const H = this.hunt; if (H.co || H.week) return this.resume(); if (H.alarmed) { this.resume(); H.hud.note(_('Yakındaki hayvanlar tetikteyken yola çıkılmaz.')); return; } const at = H.seek([H.pl.x, H.pl.z], false); return this.travel(at.x, at.z, at.yaw, at.low); }
  rest(time) { const T = { dawn: 'Şafak söküyor', noon: 'Güneş tepede', dusk: 'Akşam oluyor', night: 'Gece çöktü' }; return this.cover(_(T[time]), (p) => this.hunt.rest(time, p)); }
  rescued(sp) { if (this.hunt.co) return this.coop.fallen(sp); const s = this.save.s, lost = Math.round(s.money * 0.1), week = !!this.hunt.week; s.money -= lost; this.leave('down'); this.hunt.fauna.clearAll(); if (!week) { s.back = null; s.spot = {}; this.hunt.newDay(); } this.save.flush(true); this.ui.rescue(_(sp.name), lost, week ? 'week' : 'camp'); }
  kitChanged() { if (this.hunting && this.hunt?.world) this.hunt.outfit(); }
  wipe() { this.coop.leave(); this.save.reset(); this.hunting = false; this.hunt?.close(); this.applyAll(); this.ui.show('camp'); }
  studioOn(v, force) { if (v === this.studioWant && !force) return; this.studioWant = v; if (!this.studio) return; if (v) this.studio.light(); else this.studio.done(); }

  // the room is made when it is entered for the first time; its light is handed back when it is left
  cabinOn(v, force) { if (v === this.cabinWant && !force) return; this.cabinWant = v; if (!this.hunt?.wood) return; if (v) (this.cabin || (this.cabin = new Cabin(this))).enter(); else this.cabin?.leave(); }

  // ---- a picture of a shot for friends. back: what comes after it; from the field the hunt goes on
  async share(a, back) {
    if (this.busy || !this.post.can(a)) return; const n = (this.shareN = (this.shareN || 0) + 1); this.hud.uncard(); this.hud.unhint(); this.leave('share'); this.sound.play('cek', { vol: 0.7 }); this.ui.shot(null, () => { this.shareN++; if (back) back(); else this.resume(); }); await sleep(60); let K = null;
    try { K = await this.post.make(a); } catch (e) { console.warn('resim', e && e.stack || e); } if (n === this.shareN && this.state === 'share') this.ui.shot(K || { no: true });
  }
  // hands a file to the phone: by the app around the game, or by the phone's own sheet. Returns 'ok', 'no' (declined), 'wait' or 'hold' (only the picture itself can be kept)
  async send(blob, name) {
    if (this.files) { try { await this.files.save({ filename: name, data: blob }); return 'ok'; } catch (e) { const c = e?.code; if (c === 'declined') return 'no'; if (c === 'rate_limited') return 'wait'; console.warn('kaydedilemedi', c || e); } }
    try { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return 'ok'; } } catch (e) { if (e?.name === 'AbortError') return 'no'; console.warn('paylaşılamadı', e?.name || e); } return 'hold';
  }

  // ---- every frame
  loop(t) {
    requestAnimationFrame((q) => this.loop(q)); if (!this.lost) { this.coop.tick(); this.voice.tick(); } const hunt = this.state === 'hunt' && !this.busy, B = this.pace.beat; B.hear(t, !hunt && !this.busy && !this.stageGun); if (this.lost || this.hold) return;
    if (hunt) { // every picture stands for one even beat of the screen, however late the call for it came
      const ms = B.due(t, this.pace.T); if (!ms) return; this.last = t; const a = performance.now(); this.hunt.frame(Math.min(0.05, ms / 1000), false, false, B.at); if (!Q.has('fix')) this.pace.step(ms, performance.now() - a); if (t > (this.sizeT || 0)) { this.sizeT = t + 2500; this.resize(); } return;
    }
    const raw = this.last ? (t - this.last) / 1000 : 0.016; this.last = t; const dt = Math.min(0.05, Math.max(0.001, raw)); if (t > (this.sizeT || 0)) { this.sizeT = t + 700; this.resize(); }
    // the others hunt on while this hunter looks at the map or the shop; the computer waits
    if (this.hunting && this.hunt.co && !this.busy) { const bot = this.coop.bot; if (!bot) this.hunt.frame(dt, true, this.state !== 'pause' && this.state !== 'end'); else if (this.state === 'end') this.hunt.frame(dt, true); }
    if (this.cabinWant && this.cabin && this.ui.open) { this.cabin.render(dt, this.w, this.h); return; }
    if (this.studioWant && this.studio && this.ui.open) { if (this.stageGun) { this.studio.show(this.stageGun.gun, this.stageGun.kit); const el = root.querySelector('.stage'); if (el) { let x = el.offsetLeft, y = el.offsetTop, p = el.offsetParent; while (p && p !== root) { x += p.offsetLeft; y += p.offsetTop; p = p.offsetParent; } const top = this.w > this.h ? Math.min(46, el.offsetHeight * 0.34) : 0; this.studio.render(dt, { x, y: y + top, w: el.offsetWidth, h: el.offsetHeight - top }, this.w, this.h); } } }
  }
}
export { hourOf, THREE };
