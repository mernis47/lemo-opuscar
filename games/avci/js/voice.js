// Talking with the friends of a hunt. What the microphone hears is cut into pieces of 60 ms (ear.js). Only while somebody really speaks are they
// made small (speech.js) and sent. RoomVoice is the one part that knows what carries them: the room of this page now, something else in an app later.
import { Cutter, Rate, RATE, PIECE } from './ear.js';
import { Codec } from './speech.js';
import { num } from './net.js';
import { _ } from './i18n.js';

const now = () => performance.now(), cl = (x, a, b) => (x < a ? a : x > b ? b : x), sleep = (t) => new Promise((k) => setTimeout(k, t)), PART = PIECE / RATE;
const KEEP = 360, HOLD = 9, SLOTS = 4; // ms that a packet is repeated for those who missed it, pieces of silence that still belong to a sentence, friends that can be heard
const text = (d) => { let s = ''; for (let i = 0; i < d.length; i++) s += String.fromCharCode(d[i]); return btoa(s); };
const data = (t) => { if (typeof t !== 'string' || !t || t.length > 540) return null; try { const s = atob(t), d = new Uint8Array(s.length); for (let i = 0; i < d.length; i++) d[i] = s.charCodeAt(i); return d; } catch { return null; } };
// a page inside another app has no microphone to give; a browser has
export const boxed = (u = navigator.userAgent) => (/AppleWebKit/.test(u) && !/Safari\//.test(u)) || /; wv\)/.test(u) || /Claude\//i.test(u);
export const page = () => document.querySelector('meta[name="page"]')?.content || '';

// ------------------------------------------------------------------ the way to the others
class RoomVoice {
  constructor(party, room, name, hear) { this.P = party; this.room = room; this.name = name; this.hear = hear; this.r = null; this.low = this.both = false; this.o = null; this.shut = false; this.open(); }
  async open() {
    for (let k = 0; !this.shut; k++) {
      try {
        if (!this.room.join) return this.down(); const r = await this.room.join(this.name); if (this.shut) { r.leave().catch(() => {}); return; } this.r = r;
        r.onPeers((c) => { for (const p of c.peers) if (!p.sameTab && p.kind !== 'agent' && p.presence) this.hear(p.peer, p.presence); }, (e) => { if (this.r !== r) return; this.r = null; if (e?.code === 'not_permitted') this.down(); else setTimeout(() => this.open(), 1500); }); if (this.o) this.set(this.o); return;
      } catch (e) { if (e?.code === 'not_permitted' || e?.code === 'invalid_argument') return this.down(); console.warn('ses odası', e?.code || e); await sleep(Math.min(15000, 1500 * 2 ** k)); }
    }
  }
  // no room of its own is to be had: the voice travels in the object that the game sends anyway, and the animals get less space there
  down() { if (this.shut) return; this.low = true; this.P.spare = 1250; this.set(this.o || { v: 1, m: 0, n: 0, s: 0, p: null }); }
  // o: everything that is to be known just now
  set(o) {
    this.o = o; const bad = (e) => { if (e?.code === 'invalid_argument') console.warn('ses', e.message); }; if (this.r) this.r.presence(o).catch(bad);
    if (this.low || this.both) { if (!this.P.spare) this.P.spare = 1250; const p = o.p && o.p.slice(-5); while (p && p.join().length > 1020) p.shift(); this.room.presence({ u: { ...o, p } }).catch(bad); }
  }
  // a friend whose phone has no other way speaks through that object too
  look() { let both = false; for (const m of this.P.all.values()) { const u = m.raw?.u; if (!u || m.g !== this.P.id) continue; both = true; if (u !== m.said) { m.said = u; this.hear(m.id, u); } } this.both = both; }
  close() { this.shut = true; this.r?.leave().catch(() => {}); if (this.P.spare) { this.P.spare = 0; this.room.presence({ u: null }).catch(() => {}); } }
}

// ------------------------------------------------------------------ one friend, as they are heard here
class Man {
  constructor(V, id, slot) {
    const c = this.c = V.snd.ctx, g = (v) => { const n = c.createGain(); n.gain.value = v; return n; }, f = (type, hz) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = 0.8; return n; };
    this.V = V; this.id = id; this.slot = slot; this.up = new Rate(RATE, c.sampleRate); this.last = 0; this.met = false; this.mic = 0; this.next = 0; this.wait = 0.18; this.slack = 9; this.loud = 0.07; this.till = this.from = -9; this.x = new Float32Array(PIECE); this.at = -1e9;
    // beside each other the voice comes from where the friend stands; farther away it comes out of the radio on the belt
    this.g = g(1); this.near = g(1); this.far = g(0); this.pan = c.createStereoPanner ? c.createStereoPanner() : null; const a = f('highpass', 430), b = f('lowpass', 2700), s = c.createWaveShaper(), k = new Float32Array(257); for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 2.4) / 1.5; s.curve = k;
    this.g.connect(this.near); if (this.pan) { this.near.connect(this.pan); this.pan.connect(V.bus); } else this.near.connect(V.bus); this.g.connect(a); a.connect(b); b.connect(s); s.connect(this.far); this.far.connect(V.bus);
  }
  end() { for (const n of [this.g, this.near, this.far, this.pan]) n?.disconnect(); }
  // heard just now; and saying something, whether it is heard here or not
  get talks() { const t = this.c.currentTime; return t > this.from && t < this.till; }
  get says() { return this.talks || now() - this.at < 420; }
  // o: what the friend's phone says now: m microphone open, n number of the last packet, s where this sentence began, p the last packets
  take(o) {
    const n = num(o.n, 0, 1e9), L = Array.isArray(o.p) ? o.p.slice(0, 14) : [], s = num(o.s, 0, 1e9); this.mic = o.m ? 1 : 0; if (!this.met) { this.met = true; this.last = n; return; } if (n <= this.last) { if (n < this.last - 50) this.last = n; return; }
    const C = this.V.codec, first = n - L.length + 1, was = this.last, from = Math.max(was + 1, first), lost = from - was - 1; this.last = n; if (!L.length) return; this.at = now(); if (!this.V.hears(this.id) || !C || this.c.state !== 'running') { this.cold = true; return; }
    const R = this.c.sampleRate, t = this.c.currentTime, begin = s > was && s <= n; let ahead = this.next / R - t;
    if (begin && this.slack < 9) { this.wait = cl(this.slack < 0.05 ? this.wait + 0.06 - this.slack : this.wait - Math.max(0, this.slack - 0.09) * 0.4, 0.12, 0.45); this.slack = 9; } // as much patience as the last sentence needed
    if (ahead < 0.012) { if (!begin && ahead > -0.4) this.wait = Math.min(0.45, this.wait + 0.03); ahead = Math.max(0.03, this.wait - (n - from + 1) * PART); this.next = Math.ceil((t + ahead) * R); } else if (!begin) this.slack = Math.min(this.slack, ahead);
    if (this.cold) { this.cold = false; C.forget(this.slot); } else if (!begin && lost > 0 && lost < 4) for (let i = 0; i < lost; i++) this.put(C.decode(this.slot, null), true);
    for (let k = from; k <= n; k++) { if (k === s) C.forget(this.slot); const d = data(L[k - first]); this.put(C.decode(this.slot, d), !d); }
  }
  // the next 60 ms, exactly behind the last ones
  put(o, gap) {
    if (!o) return; const c = this.c, R = c.sampleRate, x = this.x, y = new Float32Array(Math.ceil(PIECE * R / RATE) + 3); let e = 0, i = 0; for (let k = 0; k < PIECE; k++) { const v = o[k] / 32768; x[k] = v; e += v * v; } e = Math.sqrt(e / PIECE); this.up.push(x, (v) => { if (i < y.length) y[i++] = v; });
    const at = this.next / R, late = at - c.currentTime; if (late > 0.9 || (late > this.wait + 0.22 && e < 0.012)) return; // too much has gathered: silence goes first
    if (e > 0.012 && !gap) { this.loud += (e - this.loud) * 0.06; if (c.currentTime > this.till || this.from < 0) this.from = at; this.till = at + PART + 0.25; }
    const b = c.createBuffer(1, i, R); b.getChannelData(0).set(y.subarray(0, i)); const s = c.createBufferSource(); s.buffer = b; s.connect(this.g); s.start(at); this.next += i; if (this.V.spy) this.V.spy(this, y.subarray(0, i), at);
  }
  // where the friend stands, seen from here; nothing when we are not in the field, or when it must not be given away
  place(d, rel) { const t = this.c.currentTime, w = d === null ? 0 : cl((d - 22) / 16, 0, 1), set = (p, v) => p.setTargetAtTime(v, t, 0.12); set(this.g.gain, cl(0.1 / Math.max(0.02, this.loud), 0.5, 3.5)); set(this.near.gain, (1 - w) * (d === null ? 1 : cl(1.15 - d / 60, 0.7, 1))); set(this.far.gain, w * 0.85); if (this.pan) set(this.pan.pan, d === null ? 0 : -Math.sin(rel) * Math.min(0.6, d / 8)); }
}

// ------------------------------------------------------------------
export class Voice {
  constructor(app) {
    this.app = app; this.snd = app.sound; this.want = false; this.mic = null; this.busy = false; this.why = ''; this.again = false; this.given = false; this.men = new Map(); this.deaf = new Set(); this.quiet = false; this.link = null; this.id = ''; this.codec = null; this.level = 0; this.k = 0; this.awake = true;
    this.n = 0; this.s = 0; this.ring = []; this.old = []; this.gate = false; this.hold = 0; this.floor = -55; this.st = { show: false, on: false, ask: false, talk: false, who: [] };
  }
  get party() { return this.app.coop.party; }
  // a hunt with people, not with the computer
  get real() { const L = this.party.link; return L && L.r && !L.dead ? L : null; }
  get able() { return !!(this.real && this.party.id && this.party.in); }
  // somebody is there to talk to; the page on which the microphone is tried out counts as well
  get needed() { return this.awake && ((this.able && this.party.together) || (this.app.ui.open && this.app.ui.tab === 'crew')); }
  get bus() { if (!this.out && this.snd.ctx) { this.out = this.snd.ctx.createGain(); this.out.gain.value = this.vol; this.out.connect(this.snd.voices); } return this.out; }
  get vol() { return 1.5 * (this.app.save.s.set.chat ?? 1) ** 1.5; }
  setVolume() { this.out?.gain.setTargetAtTime(this.vol, this.snd.ctx.currentTime, 0.05); }
  hears(id) { return !this.quiet && !this.deaf.has(id); }
  // a friend who is saying something just now
  says(id) { return !!this.men.get(id)?.says; }
  async ready() { if (this.codec || this.job) return; this.job = true; try { this.codec = await Codec.open(this.app.base); } catch (e) { console.warn('ses açılamadı', e?.message || e); } this.job = false; }

  // ---------------------------------------------------------------- the microphone
  toggle() {
    const A = this.app, hunt = A.state === 'hunt'; if (this.busy) return; A.sound.start(); if (this.want) { this.want = false; this.muted(); A.sound.play('tick', { vol: 0.5, rate: 0.7 }); this.word(_('Mikrofon kapalı')); this.show(); return; }
    // the first time the page is loaded anew after the answer: say so before a hunt is interrupted
    if (hunt && !this.mic && !this.given && !this.again && !A.save.s.mic.ok && !boxed()) { const duel = A.coop.mode; A.hunt.hud.hint(duel ? _('Mikrofon izni için sayfa yenilenir ve yarıştan çıkarsın. İzni yarıştan önce “Arkadaşınla oyna” sayfasında ver.') : _('Mikrofon izni için sayfa bir kez yenilenir. Sonra kendiliğinden ava dönersin.'), duel ? _('Tamam') : _('İzin ver'), duel ? null : () => this.start(), 14); return; }
    this.start();
  }
  start() { this.want = true; this.why = ''; if (this.mic) { this.mic.tr.enabled = true; this.tell(); this.snd.play('tick', { vol: 0.5, rate: 1.4 }); this.word(_('Mikrofon açık')); this.show(); } else this.open(); }
  // auto: nobody has touched anything, the microphone was open before. Then a refusal is no news
  async open(auto) {
    if (this.mic || this.busy) return; const md = navigator.mediaDevices, S = this.snd, sv = this.app.save, t0 = now(); if (!md?.getUserMedia) { this.want = false; this.refuse(boxed() ? 'app' : 'none'); return; }
    this.busy = true; if (!this.given) { sv.s.mic = { ...sv.s.mic, t: Date.now(), g: this.able ? this.party.id : '' }; sv.touch(); sv.flush(true); } this.show(); this.ready(); S.start(); S.session('play-and-record');
    const ask = (audio) => md.getUserMedia({ audio }), full = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }; let st = null, err = null; try { st = await ask(full); } catch (e) { err = e; if (e?.name === 'InvalidStateError') S.session('auto'); if (e?.name === 'InvalidStateError' || e?.name === 'OverconstrainedError' || e?.name === 'TypeError') try { st = await ask(true); err = null; } catch (e2) { err = e2; } }
    if (!st) {
      S.session('playback'); const quick = now() - t0 < 700, no = err?.name === 'NotAllowedError' || err?.name === 'SecurityError'; console.warn('mikrofon', err?.name || err); if (no && !quick) await sleep(2500); /* an answer that allows it loads the page anew just now */
      this.busy = this.want = this.again = false; this.clean(); if (auto) { this.word(_('Mikrofon kapalı')); this.show(); } else this.refuse(no ? (boxed() ? 'app' : 'no') : err?.name === 'NotFoundError' ? 'none' : 'busy'); return;
    }
    this.busy = this.again = false; this.given = true; if (!sv.s.mic.ok || sv.s.mic.t) { sv.s.mic = { t: 0, g: '', ok: true }; sv.touch(); sv.flush(true); } const tr = st.getAudioTracks()[0]; if (!this.want || !this.needed || !tr) { for (const q of st.getTracks()) q.stop(); S.session('playback'); this.show(); return; }
    const m = this.mic = { st, tr, t: now(), some: false, nodes: [], own: null }; tr.enabled = true; tr.onended = () => { if (this.mic === m) { this.close(); if (this.want) setTimeout(() => { if (this.want && this.needed) this.open(true); }, 600); } };
    for (const k of [250, 1200]) setTimeout(() => S.resume(), k); try { await this.wire(false); } catch (e) { console.warn('mikrofon: başka yol', e?.message || e); try { await this.wire(true); } catch (e2) { console.warn('mikrofon', e2?.message || e2); if (this.mic === m) { this.want = false; this.close(); this.refuse('busy'); } return; } }
    if (this.mic !== m) return; S.play('tick', { vol: 0.5, rate: 1.4 }); this.word(_('Mikrofon açık')); this.tell(); this.show();
  }
  clean() { const sv = this.app.save; if (sv.s.mic.t) { sv.s.mic = { ...sv.s.mic, t: 0, g: '' }; sv.touch(); sv.flush(true); } }
  // from the microphone to pieces, on the sound thread; without one, on the page itself. own: a sound system for the microphone alone
  async wire(own) {
    const m = this.mic, C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!m) return; m.wired = false; for (const n of m.nodes) try { n.disconnect(); n.port?.postMessage(0); } catch { /* already apart */ } m.nodes = []; if (own && !m.own) m.own = new C(); const c = own ? m.own : this.snd.ctx; if (own) c.resume().catch(() => {}); const src = c.createMediaStreamSource(m.st); let node = null;
    try { if (!c.audioWorklet || globalThis.__noWorklet) throw new Error('worklet'); await (c.ear || (c.ear = c.audioWorklet.addModule(new URL('./ear.js', import.meta.url)))); node = new AudioWorkletNode(c, 'ear', { numberOfInputs: 1, numberOfOutputs: 1 }); node.port.onmessage = (e) => { if (this.mic === m) this.piece(new Int16Array(e.data)); }; }
    catch (e) { console.warn('mikrofon: yedek yol', e?.message || e); node = c.createScriptProcessor(4096, 1, 1); const cut = new Cutter(c.sampleRate, (o) => { if (this.mic === m) this.piece(o); }); node.onaudioprocess = (q) => cut.add(q.inputBuffer.getChannelData(0)); }
    if (this.mic !== m) { node.port?.postMessage(0); return; } const z = c.createGain(); z.gain.value = 0; src.connect(node); node.connect(z); z.connect(c.destination); m.nodes = [src, node, z]; m.t = now(); m.wired = true;
  }
  // nothing more is taken in from now on; the phone keeps its microphone for a few seconds, in case it is wanted again at once
  muted() { if (this.mic) { this.mic.tr.enabled = false; this.mic.t = now(); } this.still(); this.tell(); }
  still() { this.gate = false; this.hold = 0; this.ring.length = this.old.length = 0; this.level = 0; }
  close() { const m = this.mic; if (!m) return; this.mic = null; m.tr.onended = null; for (const q of m.st.getTracks()) q.stop(); for (const n of m.nodes) try { n.disconnect(); n.port?.postMessage(0); } catch { /* already apart */ } m.own?.close?.().catch(() => {}); this.still(); this.snd.session('playback'); this.tell(); this.show(); }
  // the page goes out of sight: nobody listens then
  sleep(on) { if (this.awake === !on) return; this.awake = !on; if (on) { this.close(); this.lone = this.lone || now(); } }

  // 60 ms from the microphone
  piece(x) {
    const m = this.mic; if (!m) return; let e = 0; for (let i = 0; i < PIECE; i++) e += x[i] * x[i]; if (e > 0) m.some = true; if (!this.want) return; const r = Math.sqrt(e / PIECE) / 32768, db = 20 * Math.log10(r + 1e-6); this.level = Math.max(cl((db + 58) / 44, 0, 1), this.level * 0.72); const C = this.codec; if (!C) return;
    let far = false; for (const q of this.men.values()) if (q.talks) far = true; const sure = C.hear(x), f = this.floor; this.floor = cl(f + (db - f) * (db < f ? 0.25 : 0.006), -78, -34); const loud = db > f + (far ? 11 : 6) && db > (far ? -44 : -54);
    if (loud && sure > (far ? 0.7 : 0.5)) this.hold = HOLD; else if (!(loud && sure > 0.3)) this.hold = Math.max(0, this.hold - 1);
    if (!this.hold) { this.gate = false; this.old.push(x); if (this.old.length > 2) this.old.shift(); return; } // the beginning of a word is never cut off: the last two pieces are kept
    if (!this.gate) { this.gate = true; C.fresh(); this.s = this.n + 1; for (const o of this.old) this.add(C.encode(o)); this.old.length = 0; } this.add(C.encode(x)); this.send();
  }
  add(d) { if (!d) return; const t = now(), R = this.ring; this.n++; R.push({ t, d: text(d) }); while (R.length > 12 || (R.length > 4 && t - R[0].t > KEEP)) R.shift(); this.sentAt = t; }
  send() { if (this.link) this.link.set({ v: 1, m: 1, n: this.n, s: this.s, p: this.ring.map((q) => q.d) }); }
  // no words, only whether this microphone is open
  tell() { this.link?.set({ v: 1, m: this.want && this.mic ? 1 : 0, n: this.n, s: this.s, p: null }); }

  // ---------------------------------------------------------------- the others
  hear(id, o) {
    const P = this.party; if (id === P.me || !P.crew.includes(id) || !o || typeof o !== 'object') return; let m = this.men.get(id); if (!m) { if (!this.bus) return; const used = new Set([...this.men.values()].map((q) => q.slot)); let k = 0; while (used.has(k)) k++; if (k >= SLOTS) return; m = new Man(this, id, k); this.men.set(id, m); } if (o.m) this.ready(); try { m.take(o); } catch (e) { console.warn('ses', e); }
  }
  // one friend, or all of them, are heard no more, or again
  mute(id) { if (this.quiet) { this.quiet = false; this.deaf.delete(id); } else if (this.deaf.has(id)) this.deaf.delete(id); else this.deaf.add(id); const on = this.hears(id); this.snd.play('tick', { vol: 0.5, rate: on ? 1.4 : 0.7 }); this.word(_(on ? '{0} yeniden duyuluyor' : '{0} sessize alındı', this.app.coop.nameOf(id))); this.show(); }
  hush() { this.quiet = !this.quiet; if (!this.quiet) this.deaf.clear(); this.snd.play('tick', { vol: 0.5, rate: this.quiet ? 0.7 : 1.4 }); this.show(); }

  // ---------------------------------------------------------------- every frame
  tick() {
    const t = now(), P = this.party, L = this.real, id = this.able ? P.id : '', A = this.app, co = A.coop;
    if (id !== this.id || (id && L.r !== this.link?.room)) { const was = this.id; this.id = id; this.link?.close(); this.link = null; for (const m of this.men.values()) m.end(); this.men.clear(); this.deaf.clear(); if (id) { this.link = new RoomVoice(P, L.r, 'ses-' + id, (w, o) => this.hear(w, o)); this.tell(); } if (this.want && ((was && was !== id) || co.matched)) { this.want = false; if (id) this.muted(); else this.close(); this.show(); } } // other people are listening now: the microphone waits for a touch
    this.link?.look(); if (this.rejoin) this.return(); if (t < this.k) return; this.k = t + 90; const H = A.hunt, S = this.st, field = co.live, ear = field && (H.ear || H.pl), who = []; let talk = false;
    for (const [q, m] of this.men) { if (!P.crew.includes(q)) { m.end(); this.men.delete(q); continue; } if (m.says) { const on = this.hears(q); if (on && m.talks) talk = true; who.push({ id: q, name: co.nameOf(q), on }); } const f = field && !co.mode && co.mates.get(q); if (f?.here) { const dx = f.x - ear.x, dz = f.z - ear.z; m.place(Math.hypot(dx, dz), Math.atan2(dx, dz) - ear.yaw); } else m.place(null, 0); } // a rival's voice does not tell where they are
    if (talk !== !!this.ducked) { this.ducked = talk; this.snd.duck(talk); }
    if (this.want && !this.needed) this.lone = this.lone || t; else if (this.lone) { if (t - this.lone > 60000 && this.want) { this.want = false; this.muted(); } this.lone = 0; } // after a minute alone or away the microphone waits for a touch again
    const m = this.mic; if (m) { if (this.want && !this.needed) { if (t - (this.idle || (this.idle = t)) > 2500) this.close(); } else { this.idle = 0; if (!this.want && t - m.t > 9000) this.close(); else if (m.wired && !m.some && !m.own && this.want && t - m.t > 1800 && this.snd.ctx.state === 'running') { console.warn('mikrofon: sessiz, başka yol'); this.wire(true).catch((e) => console.warn('mikrofon', e?.message || e)); } } } else { this.idle = 0; if (this.want && this.needed && !this.busy && this.given) this.open(true); }
    if (this.ring.length && !this.gate && t - this.sentAt > 1500) { this.ring.length = 0; this.tell(); }
    S.show = this.able && P.together; S.on = this.want && !!m; S.ask = this.busy; S.talk = this.gate; S.who = who; if (!this.gate) this.level *= 0.9; A.hud.vox(S); A.ui.vox(this); this.tip(t);
  }
  // in the first hunt with somebody, and after the permission: where to touch
  tip(t) {
    const A = this.app, C = A.coop, h = A.hud, T = A.save.s.tips; if (!this.st.show || A.state !== 'hunt' || h.hintEl || h.cardEl || A.hunt.glass || this.st.on || this.busy || !C.begun || C.matched) return; if (this.again) { if (t - C.begun < 1500) return; this.again = false; T.mc = 1; h.hint(_('İzin verildi. Açmak için mikrofona bir kez daha dokun.'), _('Tamam'), null, 12); return; }
    if (T.mc || t - C.begun < 14000) return; T.mc = 1; A.save.touch(); h.hint(_('Arkadaşınla konuşmak için sol üstteki mikrofona dokun.'), _('Tamam'), null, 12);
  }
  word(t) { const A = this.app; if (A.state === 'hunt' && A.hunt?.co) A.hud.note(t, 1.6); }
  // the state has changed: the pages show it at once
  show() { this.k = 0; if (this.app.ui.open) this.app.ui.team(); }
  refuse(why) { this.why = why; const A = this.app; if (A.state === 'hunt') { const link = why === 'app' && page(); A.hud.hint(this.reason(), link ? _('Bağlantıyı kopyala') : _('Tamam'), link ? () => this.copy() : null, 16); } this.show(); }
  reason() { return { app: _('Claude uygulamasında mikrofon açılmıyor. Konuşmak için oyunu Safari ya da Chrome’da aç. Arkadaşını burada da duyarsın.'), no: _('Mikrofona izin verilmedi. Sayfanın izin menüsünden ya da tarayıcının ayarlarından açıp yeniden dene.'), none: _('Bu telefonda mikrofon bulunamadı.'), busy: _('Mikrofon açılamadı. Başka bir uygulama kullanıyor olabilir.') }[this.why] || ''; }
  // the address of the game, for the browser
  async copy() { const t = page(); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { try { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'; document.body.append(a); a.select(); a.setSelectionRange(0, t.length); ok = document.execCommand('copy'); a.remove(); } catch { /* it can still be read */ } } this.copied = ok ? 1 : -1; this.word(ok ? _('Kopyalandı') : t); this.show(); return ok; }

  // the page was loaded anew after the permission: back to where the question was asked
  back() { const sv = this.app.save, q = sv.s.mic; if (!q?.t) return; const late = Date.now() - q.t > 180000, g = typeof q.g === 'string' ? q.g : ''; this.clean(); if (late || this.party.id) return; this.again = true; if (g) this.rejoin = { g, t: now() }; if (this.app.state === 'camp' && this.app.ui.open) this.app.ui.show('crew'); }
  return() { const P = this.party, q = this.rejoin; if (P.id || now() - q.t > 60000) { this.rejoin = null; return; } const m = P.hunts().find((h) => h.g === q.g); if (!m || m.c.crew.length >= 4) return; this.rejoin = null; this.app.coop.join(m); }
}
