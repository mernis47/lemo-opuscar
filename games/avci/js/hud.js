// What the hunter sees over the world: compass, senses, buttons, sight, messages.
import { icon } from './icons.js';
import { jobText } from './economy.js';
import { BAG } from './wild.js';
import { _, U, gems, dec, dir } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s), cl = (x, a, b) => (x < a ? a : x > b ? b : x);
const DIRS = 'K,KB,B,GB,G,GD,D,KD'; // from north by way of west; yaw 0 looks along +z, which is south in this land
const HALF = 115, SPAN = 1.9, PER = HALF * 2 / SPAN, EDGE = Math.PI + SPAN / 2, wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2)); // the compass: half its width, the angle it shows, points for each radian
export const compassName = (yaw) => _(DIRS).split(',')[((Math.round(((yaw + Math.PI) / (Math.PI * 2)) * 8) % 8) + 8) % 8];
const WORD = { zin: 'Yakınlaştır', zout: 'Uzaklaştır', menu: 'Duraklat', map: 'Harita', call: 'Çağrı', med: 'İlk yardım', bino: 'Dürbün', stance: 'Duruş', breath: 'Nefes tut', reload: 'Doldur', aim: 'Nişan al', fire: 'Ateş et', zm: 'Sıfırı azalt', zp: 'Sıfırı artır', shout: 'Bağır', sig: 'İşaret ver', mic: 'Mikrofon', dog: 'Köpeği gönder', trail: 'Köpeği takip et' };
// a touch counts even while another finger walks
export const tap = (el, fn) => { let at = -1e9; el.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); at = performance.now(); fn(); }, { passive: false }); el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (performance.now() - at > 600) fn(); }); };

export class Hud {
  constructor(root) {
    this.root = root; this.el = document.createElement('div'); this.el.id = 'hud'; this.el.hidden = true; root.append(this.el);
    this.el.innerHTML = `<div id="tags"></div><svg id="reticle" hidden></svg><div id="stick"><i></i></div>
      <div class="tl"><button data-a="menu">${icon('pause')}</button><button data-a="map">${icon('map')}</button><button data-a="mic" hidden></button><div class="needs" hidden>${[['food', 'meat', 'Tokluk'], ['water', 'drop', 'Su'], ['warm', 'temp', 'Isı']].map(([k, i]) => `<span data-n="${k}">${icon(i, 20)}</span>`).join('')}</div></div><div id="talk"></div><div class="bag" hidden></div><i class="cdot" hidden></i>
      <div id="compass"><div class="win"><canvas></canvas></div><div class="mk"></div><div class="wind"><svg viewBox="-8 -9 16 18"><path d="M0 7V-4M-3.8 -2.2L0 -8L3.8 -2.2Z"/></svg><b></b></div></div><div class="tr"><b class="cash"></b><span class="clock"></span><span class="goal" hidden>${icon('week', 18)}<i class="wi"></i><b></b></span><div class="duel" hidden><b></b><p><span></span><i></i></p><p><span></span><i></i></p></div></div>
      <div class="sense">${['eye', 'ear', 'nose'].map((k) => `<span data-s="${k}">${icon(k, 20)}<div class="meter"><i></i></div></span>`).join('')}</div>
      <div class="info" id="rng"></div><div id="note" role="status"></div>
      <div class="lb"><button class="plate dogb" data-a="dog">${icon('paw', 26)}<em></em></button><button class="plate" data-a="trail">${icon('run', 26)}</button><button class="plate sh" data-a="shout">${icon('shout', 30)}</button><button class="plate" data-a="sig">${icon('sign')}</button><button class="plate" data-a="call">${icon('call')}</button><button class="plate" data-a="med">${icon('med')}<i class="wi"></i><small></small></button><button class="plate" data-a="bino">${icon('bino')}</button><button class="plate" data-a="stance">${icon('stand')}</button></div>
      <button class="plate brt" data-a="breath">${icon('lungs', 28)}<svg class="ring" viewBox="0 0 62 62"><circle cx="31" cy="31" r="29"/></svg></button>
      <button class="plate rel" data-a="reload">${icon('reload')}<i class="wi"></i></button><button class="plate aim" data-a="aim">${icon('scope', 30)}<i class="wi"></i></button><button class="plate fire" data-a="fire">${icon('fire', 38)}<i class="wi"></i><svg class="pr" viewBox="0 0 96 96"><circle cx="48" cy="48" r="45"/></svg></button><div class="word" hidden></div>
      <div class="zero"><button data-a="zm">−</button><span></span><button data-a="zp">+</button></div>
      <div class="ammo"><b></b><span></span></div><div class="vit"><div class="bar hp"><i></i></div><div class="bar stm"><i></i></div></div><div class="zoom" hidden><button data-a="zout">${icon('zout', 26)}</button><b></b><button data-a="zin">${icon('zin', 26)}</button></div><div id="hurt"></div>`;
    this.q = {}; for (const k of ['tags', 'reticle', 'stick', 'compass', 'rng', 'note', 'hurt', 'talk']) this.q[k] = $('#' + k, this.el); for (const k of ['cash', 'clock', 'sense', 'ammo', 'zoom', 'zero', 'vit', 'brt', 'aim', 'fire', 'rel', 'lb', 'duel', 'goal', 'needs', 'bag', 'cdot', 'word', 'pr']) this.q[k] = $('.' + k, this.el);
    this.ring = $('.ring circle', this.el); this.len = 2 * Math.PI * 29; this.ring.style.strokeDasharray = this.len; this.t = 0; this.cache = {}; this.tagEl = []; this.on = null; this.btn = {};
    for (const b of this.el.querySelectorAll('[data-a]')) { const a = b.dataset.a; this.btn[a] = b; const hold = a === 'breath' || a === 'fire' || a === 'zin' || a === 'zout', late = a === 'mic'; // the phone lets the microphone be opened only when the finger has been lifted
      const down = (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); if (b.disabled) return; b.classList.add('on'); this.on && this.on(a, true); }, up = (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); b.classList.remove('on'); if (hold || (late && e.type !== 'touchcancel')) this.on && this.on(a, false); };
      b.addEventListener('touchstart', down, { passive: false }); b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false }); b.addEventListener('mousedown', down); b.addEventListener('mouseup', up); b.addEventListener('mouseleave', () => { if (hold && b.classList.contains('on')) { b.classList.remove('on'); this.on && this.on(a, false); } }); }
    // the finger on the trigger may keep moving the sight
    let last = null; const f = this.btn.fire; f.addEventListener('touchstart', (e) => { last = this.at(e.changedTouches[0]); }, { passive: true }); f.addEventListener('touchmove', (e) => { e.preventDefault(); const t = this.at(e.changedTouches[0]); if (last && this.onDrag) this.onDrag(last, t, e.timeStamp); last = t; }, { passive: false });
  }
  at(t) { return { clientX: t.clientX, clientY: t.clientY }; }
  words() { for (const a in WORD) this.btn[a].setAttribute('aria-label', _(WORD[a])); this.q.sense.setAttribute('aria-label', _('Hayvanların seni fark etmesi')); this.q.note.dir = dir(); this.q.tags.dir = dir(); this.cache = {}; this.k = 0; this.banded = false; }
  set(k, el, prop, v) { if (this.cache[k] !== v) { this.cache[k] = v; if (prop === 'text') el.textContent = v; else if (prop === 'html') el.innerHTML = v; else if (prop === 'hidden') el.hidden = v; else el.style[prop] = v; } }
  show(v) { this.el.hidden = !v; if (!v) { this.unsign(); for (const b of this.el.querySelectorAll('.on')) b.classList.remove('on'); } }

  // the microphone, and who is saying something. S: { show, on, ask, talk, who: [{ id, name, on }] }
  vox(S) {
    const b = this.btn.mic, c = S.ask ? 'mic ask' : S.on ? (S.talk ? 'mic live talk' : 'mic live') : 'mic', i = S.on || S.ask ? 'mic' : 'micoff', E = this.voxE || (this.voxE = []); this.set('mch', b, 'hidden', !S.show); if (this.cache.mcc !== c) { this.cache.mcc = c; b.className = c; b.setAttribute('aria-pressed', !!S.on); } this.set('mci', b, 'html', icon(i, 26)); const L = S.show ? S.who : [];
    while (E.length < L.length) { const d = document.createElement('button'), n = E.length; d.innerHTML = '<i></i><span></span>'; tap(d, () => { const q = this.voxL?.[n]; if (q) this.onMute?.(q.id); }); this.q.talk.append(d); E.push(d); } this.voxL = L;
    E.forEach((d, n) => { const q = L[n], k = q ? q.id + q.name + q.on : ''; if (d._k === k) return; d._k = k; d.hidden = !q; if (!q) return; d.className = q.on ? '' : 'off'; d.firstChild.innerHTML = icon(q.on ? 'loud' : 'mute', 19); d.lastChild.textContent = q.name; d.setAttribute('aria-label', `${q.name}: ${_(q.on ? 'Sesini kapat' : 'Sesini aç')}`); });
  }

  note(t, sec = 2.4) { const n = this.q.note; n.textContent = t; n.classList.add('on'); clearTimeout(this.nt); this.nt = setTimeout(() => n.classList.remove('on'), sec * 1000); }

  // s: everything there is to show
  update(dt, s) {
    this.t += dt; this.compass(s);
    this.k = (this.k || 0) - dt; if (this.k > 0) return; this.k = 0.1; const q = this.q, B = this.btn;
    this.live(s.wild, s); const wd = s.wild; this.set('goalh', q.goal, 'hidden', wd ? !wd.goal : !s.aimAt); if (wd) { if (wd.goal) this.set('goal', q.goal.lastChild, 'text', wd.goal.text + (wd.goal.of > 1 ? ` ${wd.goal.n}/${wd.goal.of}` : '')); } else if (s.aimAt) this.set('goal', q.goal.lastChild, 'text', s.aimAt); this.set('cash', q.cash, 'text', gems(s.money)); const hh = Math.floor(s.hour), mm = Math.floor((s.hour - hh) * 60 / 5) * 5; this.set('clock', q.clock, 'text', `${wd ? '\u2068' + _('Gün {0}', wd.day) + '\u2069 · ' : ''}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${Math.round(s.temp)}°`);
    const D = q.duel, R = s.race; this.set('duh', D, 'hidden', !R); this.set('csh', q.cash, 'hidden', !!R); this.set('clh', q.clock, 'hidden', !!R); if (R) { const [b, u, t] = D.children; this.set('dut', b, 'text', R.time); b.className = R.hot ? 'hot' : ''; this.set('dua', u.children[0], 'text', _('Sen')); this.set('dub', u.children[1], 'text', R.me); this.set('duc', t.children[0], 'text', R.name); this.set('dud', t.children[1], 'text', R.them); u.className = R.ahead > 0 ? 'fore' : ''; t.className = R.ahead < 0 ? 'fore' : ''; }
    for (const k of ['eye', 'ear', 'nose']) { const v = cl(s.sense[k], 0, 1), e = this.sn || (this.sn = {}), el = e[k] || (e[k] = $(`[data-s=${k}]`, this.el)); const w = Math.round(v * 20) * 5; if (this.cache['s' + k] !== w) { this.cache['s' + k] = w; el.querySelector('i').style.width = w + '%'; el.className = w >= 60 ? 'hot' : w >= 20 ? 'warm' : ''; } }
    if (this.cache.yd !== !!s.yard) { this.cache.yd = !!s.yard; this.el.classList.toggle('yd', !!s.yard); } if (this.cache.gl !== !!s.glass) { this.cache.gl = !!s.glass; this.el.classList.toggle('gl', !!s.glass); } if (s.yard) this.set('ydh', s.yard.row, 'hidden', !!s.glass);
    this.set('sv', q.sense, 'hidden', !!s.glass || !!s.yard || (!!wd && !wd.bow)); this.set('ammo', q.ammo.firstElementChild, 'text', s.rel ? '…' : `${s.mag}/${s.magMax}`); this.set('gun', q.ammo.lastElementChild, 'text', s.gun); this.set('zero', q.zero.children[1], 'text', _('Sıfır {0}', U.m(s.zero))); this.set('zeroh', q.zero, 'hidden', !s.aim || s.bino); this.set('ammoh', q.ammo, 'hidden', !!s.bino);
    this.set('hp', q.vit.children[0].firstElementChild, 'width', Math.round(s.hp) + '%'); q.vit.children[0].classList.toggle('low', s.hp < 35); this.set('stm', q.vit.children[1].firstElementChild, 'width', Math.round(s.stamina * 100) + '%'); this.set('brh', q.brt, 'hidden', !s.aim || s.bino); this.ring.style.strokeDashoffset = this.len * (1 - s.lungs);
    this.set('fire', B.fire, 'hidden', !!s.bino); this.set('rel', B.reload, 'hidden', wd ? !wd.own || wd.site : !!s.bino || s.mag >= s.magMax); this.set('aimh', B.aim, 'hidden', !!s.bino); B.aim.classList.toggle('on', !!s.aim); B.bino.classList.toggle('on', !!s.bino); this.set('st', B.stance, 'html', icon(['stand', 'crouch', 'prone'][s.stance]));
    this.set('shh', B.shout, 'hidden', !s.team || s.glass); this.set('sgh', B.sig, 'hidden', !s.team || s.glass); if (this.cache.drv !== !!s.drive) { this.cache.drv = !!s.drive; B.shout.classList.toggle('hotk', !!s.drive); } if (this.sgEl && s.glass) this.unsign(); this.set('callh', B.call, 'hidden', !s.call || s.glass); this.set('medh', B.med, 'hidden', wd ? !wd.bite : !(s.med > 0 && s.hp < 75) || s.glass); this.set('medn', B.med.lastElementChild, 'text', String(wd ? wd.left : s.med)); this.set('binoh', B.bino, 'hidden', !s.hasBino || (s.aim && !s.bino)); this.set('hurtv', q.hurt, 'opacity', cl(s.pain, 0, 1).toFixed(2));
    { const D = s.dog, b = B.dog, f = D?.face; this.set('dgh', b, 'hidden', !D || (s.aim && this.root.clientWidth < 740)); this.set('trh', B.trail, 'hidden', !D?.leads || s.glass); if (D) { const c = 'plate dogb ' + f[1] + (s.glass || s.team ? ' mini' : ''); if (this.cache.dgc !== c) { this.cache.dgc = c; b.className = c; } this.set('dgt', b.lastElementChild, 'text', f[0]); B.trail.classList.toggle('on', !!s.trail); } }
    if (this.cache.swm !== !!s.swim) { this.cache.swm = !!s.swim; this.el.classList.toggle('swim', !!s.swim); } // no hand is free in the water
    this.set('stk', q.stick, 'hidden', !!s.bino && !s.moving); this.set('zoomh', q.zoom, 'hidden', !s.glass); if (s.glass) { const z = Math.round(s.zoom * 10) / 10; this.set('zt', q.zoom.children[1], 'text', dec(z, z < 10 && z % 1 ? 1 : 0) + '×'); B.zout.disabled = s.zoom <= s.zoomMin * 1.004; B.zin.disabled = s.zoom >= s.zoomMax * 0.996; }
    this.set('rng', q.rng, 'text', s.range || ''); if (s.glass && s.circle) { this.set('rngy', q.rng, 'top', Math.round(s.circle.y + s.circle.r * 0.52) + 'px'); this.set('rngx', q.rng, 'left', Math.round(s.circle.x + s.circle.r * 0.44) + 'px'); }
  }

  // staying alive (wild.js): hunger, thirst and warmth, what is in the bag, and what the hands can do here
  live(v, s) {
    const q = this.q, B = this.btn; if (this.cache.wd !== !!v) { this.cache.wd = !!v; this.el.classList.toggle('wd', !!v); q.needs.hidden = !v; if (!v) { q.bag.hidden = q.cdot.hidden = q.word.hidden = true; for (const a of ['fire', 'aim', 'reload', 'med']) B[a].setAttribute('aria-label', _(WORD[a])); B.aim.classList.remove('hotk'); B.fire.classList.remove('dim'); } } if (!v) return;
    const N = this.nd || (this.nd = Object.fromEntries([...q.needs.children].map((e) => [e.dataset.n, e]))); for (const [k, w] of [['food', 'Tokluk'], ['water', 'Su'], ['warm', 'Isı']]) { const x = Math.round(v[k]), c = (x < 25 ? 'low' : '') + (k === 'warm' && v.chill ? ' cold' : ''); if (this.cache['n' + k] !== x) { this.cache['n' + k] = x; N[k].style.setProperty('--v', x); N[k].setAttribute('aria-label', `${_(w)}: ${x}`); } if (N[k].className !== c) N[k].className = c; }
    const key = v.bag.map((e) => e[0] + e[1]).join(); this.set('bagh', q.bag, 'hidden', !v.open); if (this.cache.bag !== key) { this.cache.bag = key; q.bag.innerHTML = v.bag.map(([k, n]) => `<span>${icon(BAG[k][2], 19)}<b>${n}</b></span>`).join(''); } v.bag.forEach((e, i) => { const c = e[2] ? 'new' : e[3] ? 'max' : '', d = q.bag.children[i]; if (d.className !== c) d.className = c; });
    this.set('wi', B.fire.children[1], 'html', icon(v.icon, 38)); this.set('wa', B.aim.children[1], 'html', icon(v.site ? 'close' : 'hammer', 30)); this.set('wr', B.reload.children[1], 'html', icon(v.bow ? 'axe' : 'bow', 26)); this.set('wm', B.med.children[1], 'html', icon(v.bite || 'meat', 26)); if (v.goal) this.set('wg', q.goal.children[1], 'html', icon(v.goal.icon, 18));
    const word = v.word ? _(v.word) : '', say = [['fire', word || _(v.bow ? 'Oku at' : 'Balta')], ['aim', _(v.site ? 'Vazgeç' : 'Yap')], ['reload', _(v.bow ? 'Baltayı al' : 'Yayı al')], ['med', _(v.bite === 'flask' ? 'İç' : 'Ye')]]; for (const [a, t] of say) if (this.cache['wl' + a] !== t) { this.cache['wl' + a] = t; B[a].setAttribute('aria-label', t); }
    this.set('wt', q.word, 'html', word || !v.bow ? word : `${icon('arrow', 20)} ${v.arrows}`); this.set('wth', q.word, 'hidden', !word && !v.bow); this.set('dth', q.cdot, 'hidden', !v.bow || v.site || !!s.swim); const p = Math.round((v.draw > 0.02 ? v.draw : v.p) * 50) / 50; if (this.cache.pr !== p) { this.cache.pr = p; q.pr.firstChild.style.strokeDashoffset = 282.8 * (1 - p); } const f = v.draw > 0.97 ? 'cdot full' : 'cdot'; if (q.cdot.className !== f) q.cdot.className = f; B.fire.classList.toggle('dim', v.dim); B.aim.classList.toggle('hotk', v.make);
  }

  // The band with the directions is drawn once, longer than a full turn. After that it is only moved, in every picture: that is as smooth as the world behind it and costs next to nothing.
  band() {
    const K = 2, c = this.q.compass.querySelector('canvas'), g = c.getContext('2d'), W = Math.ceil((Math.PI * 2 + SPAN) * PER); c.width = W * K; c.height = 34 * K; c.style.width = W + 'px'; g.setTransform(K, 0, 0, K, 0, 0); g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 5; g.lineWidth = 1;
    for (let k = -6; k <= 30; k++) { const a = (k / 24) * Math.PI * 2 - Math.PI, x = (EDGE - a) * PER, q = ((k % 24) + 24) % 24; if (x < -20 || x > W + 20) continue; if (q % 3 === 0) { g.font = `700 ${q % 6 === 0 ? 15 : 11.5}px BC, sans-serif`; g.fillStyle = q === 0 ? '#ff8a4a' : '#f2f4ea'; g.fillText(compassName(a), x, 14); } else { g.strokeStyle = '#f2f4ea'; g.beginPath(); g.moveTo(x, 7); g.lineTo(x, 12.5); g.stroke(); } }
  }
  compass(s) {
    const C = this.q.compass, y = wrap(s.yaw), M = this.marks || (this.marks = []), put = (e, t) => { if (e._t !== t) e.style.transform = e._t = t; }; if (!this.banded) { this.banded = true; this.band(); }
    put(C.firstElementChild.firstElementChild, `translate3d(${(HALF - (EDGE - y) * PER).toFixed(2)}px,0,0)`);
    s.marks.forEach((m, i) => { let e = M[i]; if (!e) { e = M[i] = document.createElement('i'); C.children[1].append(e); } const d = wrap(m.a - y), out = Math.abs(d) > SPAN / 2 - 0.08, x = out ? (d > 0 ? 7 : HALF * 2 - 7) : HALF - d * PER, k = (m.k || 'at') + (out ? ' out' : ''); if (e.className !== k) e.className = k; if (e._c !== m.c) e.style.background = e._c = m.c; if (e.hidden) e.hidden = false; put(e, `translate3d(${x.toFixed(2)}px,0,0)`); });
    for (let i = s.marks.length; i < M.length; i++) if (!M[i].hidden) M[i].hidden = true;
    const w = C.lastElementChild; put(w.firstElementChild, `rotate(${(-(Math.atan2(s.wx, s.wz) - y) * 57.29578).toFixed(1)}deg)`); this.set('wnd', w.lastElementChild, 'text', U.ms(s.wind, 1)); // the arrow shows where the wind blows, as seen from the hunter
  }

  // labels that follow marked animals. L: [{ x, y, text, cls }]
  tags(L) { const E = this.tagEl; while (E.length < L.length) { const d = document.createElement('div'); this.q.tags.append(d); E.push(d); } E.forEach((d, i) => { const l = L[i]; if (!l) { if (!d.hidden) d.hidden = true; return; } if (d.hidden) d.hidden = false; if (d._t !== l.text) { d._t = l.text; d.textContent = l.text; } if (d.className !== l.cls) d.className = l.cls; d.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-50%,-100%)`; }); }

  // c: { x, y, r } circle on screen in px; ppr: pixels per radian; aid: { x, y } ballistic mark in radians or null
  reticle(sc, c, ppr, aid, lit) {
    const el = this.q.reticle; if (!sc) { if (!el.hasAttribute('hidden')) el.setAttribute('hidden', ''); this.rk = null; return; } el.removeAttribute('hidden'); const key = [sc.id, c.x | 0, c.y | 0, c.r | 0, ppr.toFixed(0), lit].join(); if (key !== this.rk) {
      this.rk = key; const R = c.r, col = lit ? '#ff3b22' : '#0a0b09', L = (x1, y1, x2, y2, w, k = '#0a0b09') => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${k}" stroke-width="${w}"/>`; let s = '';
      if (sc.ret === 'post') { s += `<path d="M-2.6 ${R} L-2.6 5 L0 0 L2.6 5 L2.6 ${R} Z" fill="#0a0b09"/>` + L(-R, 0, -R * 0.12, 0, 3.6) + L(R * 0.12, 0, R, 0, 3.6); }
      else if (sc.ret === 'german') { s += L(-R, 0, -R * 0.26, 0, 5) + L(R * 0.26, 0, R, 0, 5) + L(0, R * 0.26, 0, R, 5) + L(-R * 0.26, 0, R * 0.26, 0, 1.2) + L(0, -R * 0.26, 0, R * 0.26, 1.2); }
      else if (sc.ret === 'duplex') { s += L(-R, 0, -R * 0.34, 0, 4) + L(R * 0.34, 0, R, 0, 4) + L(0, R * 0.34, 0, R, 4) + L(0, -R, 0, -R * 0.34, 4) + L(-R * 0.34, 0, R * 0.34, 0, 1.2) + L(0, -R * 0.34, 0, R * 0.34, 1.2); }
      else { const mil = ppr / 1000, step = mil > 7 ? 1 : mil > 3 ? 2 : mil > 1.4 ? 5 : 10, n = Math.floor(R * 0.92 / (mil * step)); s += L(-R, 0, -mil * 0.25, 0, 1.3) + L(mil * 0.25, 0, R, 0, 1.3) + L(0, -R, 0, -mil * 0.25, 1.3) + L(0, mil * 0.25, 0, R, 1.3); for (let k = 1; k <= n; k++) { const p = k * step * mil, big = k % 5 === 0, h = big ? 7 : 4; s += L(-p, -h, -p, h, 1.3) + L(p, -h, p, h, 1.3) + L(-h, p, h, p, 1.3) + (k <= 4 ? L(-h, -p, h, -p, 1.3) : ''); if (k % 2 === 0 && p < R * 0.88) s += `<text x="${(h + 4).toFixed(1)}" y="${(p + 3.6).toFixed(1)}" font-size="10" fill="#0a0b09">${k * step}</text>`; } s += L(-R, 0, -R * 0.80, 0, 4.500) + L(R * 0.80, 0, R, 0, 4.500) + L(0, R * 0.86, 0, R, 4.500); s += `<circle r="1.7" fill="${col}"/>`; if (lit) s += L(-mil * 2, 0, -mil * 0.5, 0, 1.4, col) + L(mil * 0.5, 0, mil * 2, 0, 1.4, col) + L(0, mil * 0.5, 0, mil * 2, 1.4, col) + L(0, -mil * 2, 0, -mil * 0.5, 1.4, col); }
      el.innerHTML = s + '<g id="aid" hidden><circle r="6.500" fill="none" stroke="#ff5a2a" stroke-width="2"/><circle r="1.500" fill="#ff5a2a"/></g>'; el.style.left = c.x + 'px'; el.style.top = c.y + 'px'; el.style.width = el.style.height = '1px'; this.aid = el.querySelector('#aid'); }
    if (this.aid) { if (aid) { this.aid.removeAttribute('hidden'); this.aid.setAttribute('transform', `translate(${(aid.x * ppr).toFixed(1)} ${(aid.y * ppr).toFixed(1)})`); } else this.aid.setAttribute('hidden', ''); }
  }
  reticleShift(dx, dy, o) { const e = this.q.reticle; e.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`; e.style.opacity = o; }

  // a question or tip near the top of the screen
  // sec: goes away by itself after that time, and can be closed
  hint(text, label, fn, sec) { this.unhint(); const d = document.createElement('div'); d.id = 'hint'; d.dir = dir(); d.innerHTML = `<span></span><button></button>${sec ? `<button class="no">${icon('close', 20)}</button>` : ''}`; d.children[0].textContent = text; d.children[1].textContent = label; tap(d.children[1], () => { this.unhint(); fn && fn(); }); if (sec) { const x = d.children[2]; x.setAttribute('aria-label', _('Kapat')); tap(x, () => this.unhint()); this.hT = setTimeout(() => { if (this.hintEl === d) this.unhint(); }, sec * 1000); } this.el.append(d); this.hintEl = d; }
  unhint() { clearTimeout(this.hT); this.hintEl?.remove(); this.hintEl = null; }

  // short words for the friends, sent with one touch
  signals(L, fn) { if (this.sgEl) return this.unsign(); const d = document.createElement('div'); d.id = 'signs'; d.dir = dir(); L.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t; tap(b, () => { this.unsign(); fn(i); }); d.append(b); }); this.el.append(d); this.sgEl = d; this.sgT = setTimeout(() => this.unsign(), 6000); }
  unsign() { clearTimeout(this.sgT); this.sgEl?.remove(); this.sgEl = null; }

  // the report after an animal is taken. k: { name, medal, total, rows, meta, best, jobs }
  card(k, done) {
    this.uncard(); const d = document.createElement('div'); d.id = 'card'; d.dir = dir(); const e = (t, c, x) => { const q = document.createElement(t); if (c) q.className = c; if (x !== undefined) q.textContent = x; return q; };
    const h = e('h2'); const m = e('i', 'medal m' + k.medal.id); h.append(m, k.name); if (k.pic) { k.pic.className = 'pic'; d.append(k.pic); d.classList.add('ph'); } d.append(h, e('div', 'big', gems(k.total, '+')), e('div', 'meta', k.meta)); if (k.best) d.append(e('div', 'meta', k.best)); for (const j of k.jobs || []) { const p = e('div', 'meta', _('Görev tamam: {0} ({1})', jobText(j), gems(j.pay, '+'))); p.style.color = 'var(--good)'; d.append(p); }
    const t = e('table'); t.hidden = true; for (const [n, v] of k.rows) { const r = e('tr'); const c2 = e('td', v < 0 ? 'minus' : '', gems(Math.abs(v), v < 0 ? '−' : '+')); r.append(e('td', '', n), c2); t.append(r); } d.append(t); const a = e('div', 'acts'), b1 = e('button', 'btn alt', _('Ayrıntı')), b2 = e('button', 'btn', _('Tamam')), b3 = k.share && e('button', 'btn alt shr'); if (b3) { b3.innerHTML = icon('share', 22); b3.append(e('span', '', _('Paylaş'))); b3.setAttribute('aria-label', _('Paylaş')); tap(b3, () => { this.uncard(); k.share(); }); a.append(b1, b3, b2); } else a.append(b1, b2); d.append(a);
    const bye = () => { this.uncard(); done && done(); }; tap(b1, () => { t.hidden = false; b1.remove(); clearTimeout(this.ct); }); tap(b2, bye); this.el.append(d); if (b3) { a.classList.add('three'); if ([b1, b2, b3].reduce((n, b) => { b.style.flex = 'none'; n += b.offsetWidth; b.style.flex = ''; return n; }, 16) > a.clientWidth) a.classList.add('tight'); } this.cardEl = d; this.ct = setTimeout(bye, (k.sec || 7) * 1000);
    const over = d.offsetTop + d.offsetHeight + 8 - this.el.clientHeight; if (over > 0 && k.pic) { const h = k.pic.offsetHeight - over; if (h < 44) k.pic.remove(); else k.pic.style.height = h + 'px'; } // a low screen: the picture gives way to the texts and the buttons
  }
  // the name of what the bullet met, beside the look inside the body
  wound(k) { this.wdEl?.remove(); this.wdEl = null; if (!k) return; const d = document.createElement('div'); d.id = 'wound'; d.dir = dir(); for (const [t, x] of [['b', k.part], ['p', k.way], ['i', k.data]]) if (x) { const q = document.createElement(t); q.textContent = x; d.append(q); } this.el.append(d); this.wdEl = d; }
  uncard() { clearTimeout(this.ct); this.cardEl?.remove(); this.cardEl = null; }
}
