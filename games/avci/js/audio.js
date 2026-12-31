// Sound: every recording sits in one file; voices are placed left/right and dulled with distance.
import { bytes } from './assets.js';

const cl = (x, a, b) => (x < a ? a : x > b ? b : x);

export class Sound {
  constructor(base = '') { this.base = base; this.ctx = null; this.buf = {}; this.loops = {}; this.vol = 0.9; this.ready = false; this.recent = {}; this.nextLife = 8; }

  // must run inside a touch
  async start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ }
    const c = this.ctx = new C({ latencyHint: 'interactive' }); this.master = c.createGain(); this.master.gain.value = this.vol; const k = c.createDynamicsCompressor(); k.threshold.value = -10; k.ratio.value = 6; k.attack.value = 0.002; k.release.value = 0.22; this.master.connect(k); k.connect(c.destination); this.out = k; this.bus = c.createGain(); this.bus.connect(this.master); const q = c.createDynamicsCompressor(); q.threshold.value = -12; q.ratio.value = 8; q.attack.value = 0.003; q.release.value = 0.15; this.voices = c.createGain(); this.voices.connect(q); q.connect(c.destination); /* the friends' voices go their own way: never into a video (tap) */ c.resume().catch(() => {});
    try {
      const r = await fetch(this.base + 'assets/audio/sfx.json'); if (!r.ok) throw new Error(r.status); const idx = await r.json(); this.len = {}; // name: [recording, length in seconds]
      // the shots and the action first: they are needed at once
      const keys = Object.keys(idx).sort((p, q) => (/^(shot|bolt|mag|hit|dirt|dry)/.test(q) ? 1 : 0) - (/^(shot|bolt|mag|hit|dirt|dry)/.test(p) ? 1 : 0));
      for (const id of keys) { const [b, sec] = idx[id]; idx[id] = null; this.len[id] = sec; try { this.buf[id] = await new Promise((ok, no) => { const p = c.decodeAudioData(bytes(b), ok, no); if (p && p.catch) p.catch(no); }); } catch (e) { console.warn('ses açılamadı', id, e); } }
      this.ready = true;
    } catch (e) { console.warn('sesler yüklenemedi', e); }
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }

  // what the phone uses its sound for: 'playback', or 'play-and-record' while the microphone is open
  session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* older phones */ } }
  // everything else is a little quieter while a friend speaks
  duck(on) { if (this.bus) this.bus.gain.setTargetAtTime(on ? 0.5 : 1, this.ctx.currentTime, on ? 0.08 : 0.4); }

  // what is heard, as a track for a video; null while nothing can be heard
  tap() { const c = this.ctx; if (!c || c.state !== 'running' || !c.createMediaStreamDestination || !this.out) return null; const d = c.createMediaStreamDestination(), track = d.stream.getAudioTracks()[0]; if (!track) return null; this.out.connect(d); return { track, end: () => { try { this.out.disconnect(d); } catch { /* already apart */ } } }; }

  // o: { vol, rate, pan, cut (Hz), delay }
  play(id, o = {}) {
    const c = this.ctx, b = this.buf[id]; if (!c || !b || c.state !== 'running') return null; const t = c.currentTime + (o.delay || 0), s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = o.rate || 1; const g = c.createGain(); g.gain.value = o.vol ?? 1; let n = s;
    if (o.cut && o.cut < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; n.connect(f); n = f; } n.connect(g); n = g; if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = cl(o.pan, -1, 1); n.connect(p); n = p; } n.connect(this.bus); s.start(t, o.from || 0); s.g = g; return s;
  }
  // a sound out in the land. ear: { x, z, yaw }; ref: metres at which it is as loud as recorded
  at(id, x, z, ear, o = {}) {
    const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz), ref = o.ref || 12, v = (o.vol ?? 1) * Math.min(1, ref / Math.max(ref, d)) ** (o.fall || 1); if (v < 0.008) return null; const rel = Math.atan2(dx, dz) - ear.yaw; // ahead is 0, left positive
    return this.play(id, { ...o, vol: v, pan: -Math.sin(rel) * Math.min(0.85, d / 6), cut: cl(17000 / (1 + d / 150), 700, 16000), delay: (o.delay || 0) + (o.now ? 0 : d / 340) });
  }
  // steady sounds: volume follows the land and the weather
  loop(id, v, rate = 1) {
    const c = this.ctx; if (!c || !this.buf[id]) return; let l = this.loops[id]; if (!l) { if (v < 0.01) return; const s = c.createBufferSource(), b = this.buf[id]; s.buffer = b; s.loop = true; s.loopStart = 0.125; s.loopEnd = Math.min(b.duration - 0.05, 0.125 + this.len[id] - 0.5); const g = c.createGain(); g.gain.value = 0; s.connect(g); g.connect(this.bus); s.start(0, 0.125 + Math.random() * 3); l = this.loops[id] = { s, g, v: 0 }; }
    if (Math.abs(l.v - v) > 0.004) { l.v = v; l.g.gain.setTargetAtTime(v, c.currentTime, 0.6); } if (Math.abs(l.s.playbackRate.value - rate) > 0.02) l.s.playbackRate.value = rate;
    if (v < 0.005 && l.v < 0.005) { l.idle = (l.idle || 0) + 1; if (l.idle > 400) { try { l.s.stop(); } catch { /* already over */ } delete this.loops[id]; } } else l.idle = 0;
  }
  hush() { for (const k in this.loops) this.loop(k, 0); }

  shot(gun, supp) { const c = gun.d >= 12 ? 'shotX' : gun.energy > 5200 ? 'shotL' : gun.energy > 2300 ? 'shotM' : 'shotS'; if (supp) this.play('shotQ', { vol: gun.d >= 12 ? 1 : 0.8, rate: gun.d >= 12 ? 0.72 : gun.energy > 5200 ? 0.86 : 1 }); else this.play(c, { vol: 1, rate: 0.97 + Math.random() * 0.06 }); }
  step(k, ground) { const n = ground === 'snow' || ground === 'leaf' || ground === 'grass' ? 4 : 2; this.stepN = ((this.stepN || 0) + 1 + Math.floor(Math.random() * (n - 1))) % n; if (ground === 'water') { this.play('splash', { vol: 0.16 + k * 0.22, rate: 1.1 + Math.random() * 0.3 }); return; } this.play((ground === 'grav' ? 'grav' : ground) + this.stepN, { vol: 0.10 + k * 0.42, rate: 0.92 + Math.random() * 0.16 }); }

  // the land around: wind, water, birds. w: { wind, rain, water (0..1 near), season, hour, forest, night, cover }
  land(dt, w) {
    if (!this.ready) return; const gust = cl(w.wind / 9, 0, 1); this.loop('ruzgar', 0.16 + gust * 0.75 + (w.season === 'winter' ? 0.06 : 0), 0.9 + gust * 0.25); this.loop('yagmur', cl(w.rain * 1.1, 0, 1)); this.loop('dere', w.season === 'winter' ? 0 : cl(w.water, 0, 1) * 0.55);
    const day = !w.night && w.rain < 0.2, h = w.hour, dawn = h > 4.2 && h < 10.5 ? 1 : h > 16 && h < 20 ? 0.45 : 0.22; this.loop('safak', day && (w.season === 'spring' || w.season === 'summer') ? dawn * (w.season === 'spring' ? 0.62 : 0.42) * (0.45 + w.forest * 0.7) : 0); this.loop('cirkir', w.season === 'summer' ? (w.night ? 0.45 : h > 11 ? 0.10 : 0) : w.season === 'autumn' && w.night ? 0.14 : 0);
    this.nextLife -= dt; if (this.nextLife <= 0) {
      this.nextLife = 9 + Math.random() * 20; const L = []; if (w.night) { if (w.forest > 0.15) L.push('baykus', 'baykus'); if (w.season === 'winter' || w.season === 'autumn') L.push('kurt2'); } else if (w.rain < 0.3) { L.push('kuzgun', 'karga'); if (w.forest > 0.2 && w.season !== 'summer') L.push('agackakan', 'agackakan'); if (w.season === 'spring' && w.forest > 0.1) L.push('guguk', 'guguk', 'guguk'); if (w.season === 'autumn' && (h < 9.5 || h > 16)) L.push('geyik', 'geyik'); if (w.season === 'autumn' || w.season === 'spring') L.push('kaz'); }
      if (L.length) { const id = L[Math.floor(Math.random() * L.length)], a = Math.random() * 6.28, d = id === 'kurt2' ? 1500 : id === 'geyik' ? 700 : 90 + Math.random() * 260; this.play(id, { vol: (id === 'kurt2' ? 0.10 : id === 'geyik' ? 0.13 : 0.16 + Math.random() * 0.16), pan: Math.sin(a) * 0.8, cut: cl(15000 / (1 + d / 180), 900, 9000), rate: 0.95 + Math.random() * 0.1 }); }
    }
  }
}
