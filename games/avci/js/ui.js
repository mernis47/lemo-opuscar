// Camp: season and hour, shop, contracts, trophies, field guide, settings, loading cover, pause.
import { icon } from './icons.js';
import { FLAGS } from './flags.js';
import { GUNS, GUN, COUNTRIES, SCOPES, SCOPE, GEAR } from './guns.js';
import { SPECIES, IDS, MEDALS } from './species.js';
import { SEASONS, SEASON_IDS } from './seasons.js';
import { PERKS, needXp, fillJobs, jobText } from './economy.js';
import { LEVELS } from './senses.js';
import { TIMES } from './hunt.js';
import { _, LANGS, lang, dir, low, n0, n1, tl, pct, U, country } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s), esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const flag = (cc) => `<i class="flag">${FLAGS[cc] || ''}</i>`;
const TABS = [['camp', 'Kamp'], ['shop', 'Dükkân'], ['jobs', 'Görevler'], ['trophy', 'Kupalar'], ['book', 'Rehber']];
const TIPS = ['Rüzgâr yüzüne doğru eserken yaklaş. Arkandan eserse kokun senden önce varır.', 'Küçük kalibre büyük hayvanı düşürmez. Yaralı bırakmamak için tüfeğini avına göre seç.', 'Hayvan başını kaldırıp sana bakıyorsa kıpırdama. Bir süre sonra otlamaya döner.', 'Kuru yaprakta her adım duyulur. Çömelerek yavaş yürü.', 'Akciğer ve kalp isabeti en temiz atıştır; bağırsak isabeti ödülü düşürür.', 'Susturucu, sürünün kaçmasını geciktirir ve ikinci atış şansı verir.', 'Şafakta ve akşamüstü geyikler açıklığa çıkar.', 'Kurt, ayı, domuz ve bizon yaralanınca saldırabilir.', 'Yatarak nişan alırsan namlu çok daha az oynar.', 'Uzak atışta mermi birkaç metre düşebilir. Sıfırı mesafeye göre ayarla.', 'Boynuzu iri, gövdesi ağır hayvan daha yüksek madalya ve daha çok para demektir.'];
const HOW = ['Sol başparmak yürütür, sonuna kadar itersen koşarsın. Sağ başparmak bakar.', 'Dürbün düğmesi nişan aldırır. Kenardaki sürgüyle ya da iki parmakla yakınlaştır.', 'Akciğer düğmesini basılı tutarsan nefesini tutar, nişanı sabitlersin.', 'Alttaki − ve + ile tüfeğin sıfır mesafesini hedefe göre ayarla.', 'Yukarıdaki mavi ok rüzgârın estiği yöndür. Kokun o yöne gider.', 'Beyaz ok ileride bir hayvan olduğunu gösterir. Adını ve uzaklığını görmek için ona dürbünle bak.', 'Göz, kulak ve burun, hayvanların seni ne kadar fark ettiğini gösterir.', 'Vurduğun hayvan kaçarsa kan izini sür ya da köpeği gönder.', 'Haritada bir yere dokunup oraya geçebilirsin.'];
const CRED = 'National Park Service, Freesound (CC0) · Poly Haven (CC0) · Barlow, Sofia Sans (OFL) · country-flag-icons (MIT) · three.js (MIT) · FLUX.2 klein (Apache 2.0) · TripoSG (MIT)', COMMA = () => (/^(zh|ja)/.test(lang()) ? '、' : lang() === 'ar' ? '، ' : ', ');
const WHERE = { open: 'açıklık', forest: 'orman', high: 'dağ', water: 'su kenarı' }, WHEN = { day: 'en çok gündüz', dusk: 'en çok şafak ve akşam', night: 'en çok gece' }, UNTIL = { dawn: 'Şafağa kadar', noon: 'Öğleye kadar', dusk: 'Akşama kadar', night: 'Geceye kadar' };
const CODE = { zh: '简', 'zh-TW': '繁' };

export class Ui {
  constructor(root, app) {
    this.root = root; this.app = app; this.el = document.createElement('div'); this.el.id = 'ui'; root.append(this.el); this.tab = 'camp'; this.seg = 'gun'; this.sort = 'all';
    this.el.innerHTML = `<div class="photo"></div><div class="top"><button class="lvl" data-do="tab" data-v="jobs"></button><b class="cash"></b><button class="lg" data-do="langs">${icon('globe', 21)}<span></span></button><button class="sq" data-do="tab" data-v="set">${icon('gear')}</button></div><div class="body"></div><nav class="tabs">${TABS.map(([k]) => `<button data-do="tab" data-v="${k}">${icon(k)}<span></span></button>`).join('')}</nav>`;
    this.q = { photo: $('.photo', this.el), lvl: $('.lvl', this.el), cash: $('.top .cash', this.el), body: $('.body', this.el), tabs: $('.tabs', this.el) }; this.words();
    this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) this.act(b.dataset.do, b.dataset.v, b); }); this.el.addEventListener('input', (e) => { const k = e.target.dataset.set; if (k) this.setv(k, +e.target.value, true); });
    // a finger on the counter turns the rifle
    let last = null; const at = (t) => this.app.input.pt(t), mv = (t) => { const p = at(t); if (last && this.app.studio) this.app.studio.turn(p[0] - last[0], p[1] - last[1]); last = p; }, B = this.q.body; B.addEventListener('touchstart', (e) => { last = e.target.closest('.stage') ? at(e.touches[0]) : null; }, { passive: true }); B.addEventListener('touchmove', (e) => { if (last) { e.preventDefault(); mv(e.touches[0]); } }, { passive: false }); B.addEventListener('touchend', () => { last = null; }); B.addEventListener('mousedown', (e) => { if (e.target.closest('.stage')) last = at(e); }); addEventListener('mousemove', (e) => { if (last && e.buttons) mv(e); }); addEventListener('mouseup', () => { last = null; });
  }
  get s() { return this.app.save.s; }
  // the words that stay on the screen while pages change
  words() { const q = this.q, a = (e, t) => e.setAttribute('aria-label', t); this.el.dir = dir(); a(q.lvl, _('Seviye')); a($('.sq', this.el), _('Ayarlar')); a($('.lg', this.el), _('Dil')); $('.lg span', this.el).textContent = CODE[lang()] || lang().toUpperCase(); TABS.forEach(([, n], i) => { q.tabs.children[i].querySelector('span').textContent = _(n); }); }
  langs() { const c = lang(); this.sheet(`<h2>${_('Dil')}</h2><div class="langs">${Object.entries(LANGS).map(([k, n]) => `<button lang="${k}" data-do="lang" data-v="${k}" class="${k === c ? 'on' : ''}">${n}</button>`).join('')}</div><button class="btn alt" data-do="back">${_('Vazgeç')}</button>`, (d, v) => { this.unsheet(); if (d === 'lang') this.app.setLang(v); }); }
  photo(season) { return `url(${this.app.base}assets/menu/${season}.webp)`; }

  show(tab = this.tab) { this.el.hidden = false; this.tab = tab; this.draw(); }
  hide() { this.el.hidden = true; this.app.studioOn(false); }
  get open() { return !this.el.hidden; }

  draw(keep) {
    const s = this.s, q = this.q, t = this.tab, old = keep ? $('.scroll', q.body)?.scrollTop : 0; this.el.className = t === 'camp' ? '' : t === 'shop' && this.seg !== 'gear' ? 'counter' : 'plain'; q.photo.style.backgroundImage = this.photo(s.last.season);
    q.lvl.innerHTML = `<b>${s.level}</b><span>${_('Seviye')}${s.points ? ` · ${_('{0} puan', s.points)}` : ''}</span><div class="bar"><i style="width:${Math.min(100, (s.xp / needXp(s.level)) * 100).toFixed(0)}%"></i></div>`; q.cash.textContent = tl(s.money); for (const b of q.tabs.children) { b.classList.toggle('on', b.dataset.v === t); const d = b.querySelector('.dot'); if (d) d.remove(); if (b.dataset.v === 'jobs' && s.points > 0) b.insertAdjacentHTML('beforeend', '<i class="dot"></i>'); }
    q.body.innerHTML = this[t === 'set' ? 'settings' : t](); const sc = $('.scroll', q.body); if (sc && keep) sc.scrollTop = old; this.app.studioOn(t === 'shop' && this.seg !== 'gear'); if (t === 'shop') this.stage();
    if (t === 'shop' && this.seg === 'gun' && !keep) { const on = $('.gun.on', q.body); if (on && sc) sc.scrollTop = Math.max(0, on.offsetTop - sc.offsetTop - 70); }
  }

  camp() {
    const s = this.s, L = s.last, on = this.app.hunting; const g = GUN[s.gun], sc = SCOPE[s.scope[s.gun]] || SCOPE.pu;
    return `<div class="home"><div class="hd"><h1 class="${_('Dört Mevsim Avcı').length > 21 ? 'long' : ''}">${_('Dört Mevsim Avcı')}</h1><p class="sub">${esc(_(g.name))}, ${esc(_(sc.name))} · ${_('Gün {0}', s.day)}</p><p class="tip">${_('Daha büyük görüntü için telefonunun dönüş kilidini etkinleştir ve telefonu yan tut. Oyun kendisi döner.')}</p></div><div class="cfg row2"><div><div class="lab">${_('Mevsim')}</div><div class="pick">${SEASON_IDS.map((k) => `<button data-do="season" data-v="${k}" class="${L.season === k ? 'on' : ''}">${_(SEASONS[k].name)}</button>`).join('')}</div></div><div><div class="lab">${_('Vakit')}</div><div class="pick">${Object.keys(TIMES).map((k) => `<button data-do="time" data-v="${k}" class="${L.time === k ? 'on' : ''}">${_(TIMES[k])}</button>`).join('')}</div></div>${on ? `<div class="two"><button class="btn" data-do="resume">${_('Ava dön')}</button><button class="btn alt" data-do="go">${_('Yeni av')}</button></div>` : `<button class="go" data-do="go">${_('Ava çık')}</button>`}</div></div>`;
  }

  shop() {
    const s = this.s, seg = `<div class="seg pick">${[['gun', 'Tüfekler'], ['scope', 'Dürbünler'], ['gear', 'Donanım']].map(([k, n]) => `<button data-do="seg" data-v="${k}" class="${this.seg === k ? 'on' : ''}">${_(n)}</button>`).join('')}</div>`;
    if (this.seg === 'gear') return `<div class="shop flat body">${seg}<div class="scroll"><div class="lists">${GEAR.map((g) => { const have = s.gear[g.id] || 0, use = g.kind === 'use', full = use ? have >= 9 : !!have; return `<div class="item"><h3>${esc(_(g.name))}${use && have ? ` <span class="cnt">${_('{0} adet', have)}</span>` : ''}</h3><p>${esc(_(g.note))}</p><div class="act">${full && !use ? (g.id === 'supp' || g.id === 'bipod' ? `<button class="btn alt" data-do="use" data-v="${g.id}">${s.use[g.id] ? _('Takılı') : _('Tak')}</button>` : `<span class="own">${icon('check', 18)}${_('Sende')}</span>`) : `<button class="btn" data-do="gear" data-v="${g.id}" ${s.money < g.price || full ? 'disabled' : ''}>${full ? _('Dolu') : tl(g.price)}</button>`}</div></div>`; }).join('')}</div></div></div>`;
    if (this.seg === 'scope') { const pick = this.pickS || s.scope[s.gun] || 'pu'; this.pickS = pick; return `<div class="shop body"><div class="stage"><div class="tag"></div></div><div class="buy"></div>${seg}<div class="scroll">${SCOPES.map((c) => `<button class="gun sc ${c.id === pick ? 'on' : ''}" data-do="pickS" data-v="${c.id}"><div><h3>${esc(_(c.name))}</h3><p>${esc(_(c.note))}</p></div>${this.price(s.scopes.includes(c.id), c.price, s.scope[s.gun] === c.id)}</button>`).join('')}</div></div>`; }
    const pick = this.pickG || s.gun; this.pickG = pick; const list = GUNS.filter((g) => (this.sort === 'own' ? s.guns.includes(g.id) : this.sort === 'can' ? g.price <= s.money && !s.guns.includes(g.id) : true));
    return `<div class="shop body"><div class="stage"><div class="tag"></div></div><div class="spec"></div><div class="buy"></div>${seg}<div class="scroll"><div class="flt">${[['all', _('{0} tüfek, {1} ülke', GUNS.length, COUNTRIES.length)], ['can', _('Param yeten')], ['own', _('Benim')]].map(([k, n]) => `<button data-do="sort" data-v="${k}" class="${this.sort === k ? 'on' : ''}">${n}</button>`).join('')}</div>${list.length ? list.map((g) => `<button class="gun ${g.id === pick ? 'on' : ''}" data-do="pickG" data-v="${g.id}"><i class="th" style="${this.thumb(g.id)}"></i><div><h3>${esc(_(g.name))}</h3><p>${flag(g.cc)}<span>${esc(country(g.cc, g.country))} · <bdi>${esc(g.cal)}</bdi></span></p></div>${this.price(s.guns.includes(g.id), g.price, s.gun === g.id)}</button>`).join('') : `<p class="none">${_('Şimdilik burada tüfek yok. Biraz avlanıp para biriktir.')}</p>`}</div></div>`;
  }
  thumb(id) { const i = GUNS_BY_ID.indexOf(id), c = i % 5, r = Math.floor(i / 5), R = Math.ceil(GUNS_BY_ID.length / 5); return `background-image:url(${this.app.base}assets/menu/guns.webp);background-position:${c * 25}% ${R > 1 ? (r / (R - 1)) * 100 : 0}%;background-size:500% ${R * 100}%`; }
  price(own, p, on) { return own ? `<span class="pr own">${on ? _('Elinde') : _('Sende')}</span>` : `<span class="pr ${p > this.s.money ? 'no' : ''}">${tl(p)}</span>`; }

  // the counter: name, figures against the rifle in hand, and the button
  stage() {
    const s = this.s, b = this.q.body; if (this.seg === 'gear') return; const g = GUN[this.seg === 'gun' ? this.pickG : s.gun], cur = GUN[s.gun], sc = this.seg === 'scope' ? this.pickS : s.scope[g.id] || (g.shape.startsWith('ahsap') ? 'pu' : s.scopes[s.scopes.length - 1]); this.app.stageGun = { gun: g, kit: { scope: sc, bipod: !!s.gear.bipod && s.use.bipod, supp: !!s.gear.supp && s.use.supp } };
    const tag = $('.stage .tag', b), buy = $('.buy', b); if (this.seg === 'scope') { const c = SCOPE[this.pickS], own = s.scopes.includes(c.id), on = s.scope[s.gun] === c.id; tag.innerHTML = `<h2>${esc(_(c.name))}</h2><span>${esc(_('{0} üzerinde', _(g.name)))}</span>`; buy.innerHTML = own ? `<button class="btn" data-do="fit" ${on ? 'disabled' : ''}>${on ? _('Tüfeğe takılı') : _('Tüfeğe tak')}</button>` : `<button class="btn" data-do="buyS" ${s.money < c.price ? 'disabled' : ''}>${s.money < c.price ? _('{0} eksik', tl(c.price - s.money)) : _('Satın al: {0}', tl(c.price))}</button>`; return; }
    tag.innerHTML = `<h2>${esc(_(g.name))}</h2><span>${flag(g.cc)}${esc(country(g.cc, g.country))}, ${g.year}</span>`; const c = (a, z, up) => (g === cur || a === z ? '' : (up ? a > z : a < z) ? 'up' : 'dn'), row = [[_('Menzil'), U.m(g.range), c(g.range, cur.range, 1)], [_('İsabet'), `${n1(g.moa)} MOA`, c(g.moa, cur.moa, 0)], [_('Enerji'), U.j(g.energy), c(g.energy, cur.energy, 1)], [_('Hız'), U.ms(g.v0), c(g.v0, cur.v0, 1)], [_('Şarjör'), _('{0} mermi', g.mag), c(g.mag, cur.mag, 1)], [_('Ağırlık'), _('{0} kg', n1(g.kg)), c(g.kg, cur.kg, 0)], [_('Atış'), g.act === 'S' ? _('Yarı oto.') : _('Sürgülü'), ''], [_('Kalibre'), `<bdi dir="ltr">${esc(g.cal.replace(/ mm.*/, '').replace(' British', ''))}</bdi>`, '']];
    $('.spec', b).innerHTML = row.map(([n, v, k]) => `<div><b class="${k}">${v}</b>${n}</div>`).join('') + `<p>${esc(_(g.note))}</p>`; const own = s.guns.includes(g.id), on = s.gun === g.id; buy.innerHTML = own ? `<button class="btn" data-do="take" ${on ? 'disabled' : ''}>${on ? _('Elindeki tüfek') : _('Bu tüfeği al')}</button>` : `<button class="btn" data-do="buyG" ${s.money < g.price ? 'disabled' : ''}>${s.money < g.price ? _('{0} eksik', tl(g.price - s.money)) : _('Satın al: {0}', tl(g.price))}</button>`;
  }

  jobs() {
    const s = this.s; fillJobs(s, s.last.season);
    return `<div class="scroll"><div class="lists"><section><h2 class="ttl">${_('Görevler')}</h2>${s.jobs.map((j) => `<div class="job"><h3>${esc(jobText(j))}</h3><div class="ft"><span>${j.need > 1 ? `<bdi>${j.have} / ${j.need}</bdi>` : _('Tek seferlik')}</span><b>${tl(j.pay)}</b></div><button class="lnk" data-do="skip" data-v="${j.id}">${_('Başka görev iste ({0})', tl(this.skipFee(j)))}</button></div>`).join('')}</section><section><h2 class="ttl">${_('Yetenekler')}</h2><p class="hint">${s.points ? _('Kullanabileceğin {0} puan var.', s.points) : _('Her seviyede bir puan kazanırsın.')}</p>${PERKS.map((p) => { const v = s.perks[p.id], pips = `<span class="pips">${[0, 1, 2, 3, 4].map((k) => `<i class="${k < v ? 'on' : ''}"></i>`).join('')}</span>`; return `<div class="perk"><h3>${_(p.name)}</h3><p>${_(p.note)}</p>${s.points && v < 5 ? `<button data-do="perk" data-v="${p.id}" aria-label="${_('{0}: geliştir', _(p.name))}">${pips}${icon('plus', 18)}</button>` : pips}</div>`; }).join('')}</section></div></div>`;
  }
  skipFee(j) { return Math.max(50, Math.round(j.pay * 0.06 / 10) * 10); }

  trophy() {
    const s = this.s, S = s.stats, hit = S.shots ? S.hits / S.shots : 0, got = IDS.filter((k) => s.best[k]);
    return `<div class="scroll"><h2 class="ttl">${_('Kupalar')}</h2><div class="stat"><div><b>${n0(S.kills)}</b>${_('av')}</div><div><b>${pct(hit)}</b>${_('isabet')}</div><div><b>${U.m(S.far)}</b>${_('en uzak atış')}</div><div><b>${tl(S.earned)}</b>${_('toplam kazanç')}</div><div><b><bdi>${got.length}/${IDS.length}</bdi></b>${_('tür')}</div><div><b><bdi>${s.guns.length}/${GUNS.length}</bdi></b>${_('tüfek')}</div></div>${s.trophies.length ? `<div class="lists">${s.trophies.map((t) => { const p = SPECIES[t.sp], m = MEDALS[t.m]; return `<div class="beast"><div class="pic"><img src="${this.app.base}assets/menu/${t.sp}.webp" alt=""></div><div><h3>${_(p.name)}</h3><div class="m"><i class="medal m${t.m}"></i>${_(m.name)} · ${U.kg(t.w)} · ${U.m(t.d)}</div><div class="m">${esc(_(GUN[t.g]?.name || ''))}, ${_(SEASONS[t.s]?.name || '')}</div><div class="v">${tl(t.pay)}</div></div></div>`; }).join('')}</div>` : `<p class="none">${_('Duvarın henüz boş. İlk avın burada duracak.')}</p>`}</div>`;
  }

  book() {
    const s = this.s, bar = (v) => `<div class="meter"><i style="width:${Math.min(100, Math.max(6, v)).toFixed(0)}%"></i></div>`;
    return `<div class="scroll"><h2 class="ttl">${_('Hayvan rehberi')}</h2><div class="lists">${[...IDS].reverse().map((id) => { const p = SPECIES[id], where = Object.entries(p.ground).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]).map(([k]) => _(WHERE[k])).join(COMMA()), when = p.seasons ? p.seasons.map((k) => low(_(SEASONS[k].name))).join(COMMA()) : _('her mevsim'); return `<div class="beast"><div class="pic"><img src="${this.app.base}assets/menu/${id}.webp" alt="" loading="lazy"></div><div><h3>${_(p.name)}</h3><div class="v">${_('yaklaşık {0}', tl(p.pay))}</div><div class="m"><bdi>${_('{0} kg', `${n1(p.w[0])}–${n1(p.w[1])}`)}</bdi> · ${where}</div><div class="m">${when} · ${_(WHEN[p.active])}</div><div class="sens"><span>${icon('eye', 16)}${bar(p.eye / 5.2)}</span><span>${icon('ear', 16)}${bar(p.ear * 62)}</span><span>${icon('nose', 16)}${bar(p.nose / 6)}</span></div><div class="m">${p.need < 400 ? _('Her kalibre yeter') : _('En az {0} enerji ister', U.j(p.need))}${p.fierce ? ' · ' + _('tehlikeli') : ''}${s.kills[id] ? ' · ' + _('{0} av', s.kills[id]) : ''}</div></div></div>`; }).join('')}</div></div>`;
  }

  settings() {
    const S = this.s.set, pick = (k, L) => `<div class="pick">${L.map(([v, n]) => `<button data-do="opt" data-k="${k}" data-v="${v}" class="${String(S[k]) === v ? 'on' : ''}">${_(n)}</button>`).join('')}</div>`, onoff = (k) => pick(k, [['true', 'Açık'], ['false', 'Kapalı']]);
    return `<div class="scroll"><h2 class="ttl">${_('Ayarlar')}</h2><div class="lists"><section><div class="set"><b>${_('Dil')}</b><button class="btn alt" data-do="langs">${LANGS[lang()]}</button></div><div class="set"><b>${_('Zorluk')}</b>${pick('level', Object.keys(LEVELS).map((k) => [k, LEVELS[k].name]))}<small>${_('Önerilen: Zorlu. Hayvanların duyuları ve ödül buna göre değişir.')}</small></div><div class="set"><b>${_('Görüntü')}</b>${pick('quality', [['auto', 'Oto'], ['low', 'Hızlı'], ['mid', 'Dengeli'], ['high', 'Yüksek']])}<small>${_('Oto, telefonun hızına göre çözünürlüğü kendisi ayarlar.')}</small></div><div class="set"><b>${_('Yan ekran')}</b>${onoff('wide')}<small>${_('Telefonun dönüşü kilitliyse oyunu yan çevirir.')}</small></div>${S.wide ? `<div class="set"><b>${_('Ekranı ters çevir')}</b>${onoff('flip')}<small>${_('Telefonu öbür yana yatırarak oynuyorsan aç.')}</small></div>` : ''}<div class="set"><b>${_('Solak düzen')}</b>${onoff('left')}</div></section><section><div class="set"><b>${_('Bakış hızı')}</b><input type="range" min="0.3" max="2.2" step="0.05" value="${S.look}" data-set="look" aria-label="${_('Bakış hızı')}"></div><div class="set"><b>${_('Dürbünde bakış hızı')}</b><input type="range" min="0.3" max="2.2" step="0.05" value="${S.scope}" data-set="scope" aria-label="${_('Dürbünde bakış hızı')}"></div><div class="set"><b>${_('Ses')}</b><input type="range" min="0" max="1" step="0.05" value="${S.sound}" data-set="sound" aria-label="${_('Ses')}"></div><div class="set"><b>${_('Dikey bakışı ters çevir')}</b>${onoff('invert')}</div><div class="set"><b>${_('Mermi kamerası')}</b>${onoff('cam')}<small>${_('Uzak isabetlerde mermiyi bir saniye izler.')}</small></div></section></div>
      <h2 class="ttl">${_('Nasıl oynanır')}</h2><ul class="how">${HOW.map((k) => `<li>${_(k)}</li>`).join('')}</ul>
      <h2 class="ttl">${_('Kayıt')}</h2><div class="set"><small>${_('Oyunun kendiliğinden kaydedilir.')}</small><button class="btn alt" data-do="wipe">${this.sure ? _('Emin misin? Her şey silinir') : _('Sıfırdan başla')}</button></div><p class="cred" dir="ltr">${CRED}</p></div>`;
  }
  setv(k, v) { this.s.set[k] = v; this.app.save.touch(); this.app.applySet(k); clearTimeout(this.sv); this.sv = setTimeout(() => this.app.save.flush(), 500); }

  act(d, v, b) {
    const s = this.s, A = this.app, tick = (k = 'tick', o = { vol: 0.35 }) => A.sound.play(k, o), done = (keep = true) => { A.save.touch(); A.save.flush(); this.draw(keep); }; A.sound.start(); if (d !== 'wipe') this.sure = false;
    switch (d) {
      case 'tab': tick(); if (v === 'shop') { this.pickG = this.pickS = null; } this.tab = v; this.draw(); break; case 'season': s.last.season = v; tick(); done(); break; case 'time': s.last.time = v; tick(); done(); break; case 'go': A.go(); break; case 'resume': A.resume(); break;
      case 'langs': tick(); this.langs(); break; case 'seg': this.seg = v; this.pickS = null; tick(); this.draw(); break; case 'sort': this.sort = v; tick(); this.draw(true); break;
      case 'pickG': case 'pickS': this[d] = v; tick(); for (const q of this.q.body.querySelectorAll('.gun')) q.classList.toggle('on', q.dataset.v === v); this.stage(); break;
      case 'buyG': { const g = GUN[this.pickG]; if (s.money < g.price || s.guns.includes(g.id)) return; s.money -= g.price; s.guns.push(g.id); s.gun = g.id; s.scope[g.id] = this.bestScope(); tick('coin', { vol: 0.6 }); A.sound.play('bolt1', { vol: 0.7, delay: 0.25 }); A.sound.play('bolt2', { vol: 0.7, delay: 0.55 }); A.kitChanged(); done(); break; }
      case 'take': s.gun = this.pickG; if (!s.scope[s.gun]) s.scope[s.gun] = this.bestScope(); A.sound.play('bolt2', { vol: 0.7 }); A.kitChanged(); done(); break;
      case 'buyS': { const c = SCOPE[this.pickS]; if (s.money < c.price || s.scopes.includes(c.id)) return; s.money -= c.price; s.scopes.push(c.id); s.scope[s.gun] = c.id; tick('coin', { vol: 0.6 }); A.kitChanged(); done(); break; } case 'fit': s.scope[s.gun] = this.pickS; tick('bolt2', { vol: 0.4 }); A.kitChanged(); done(); break;
      case 'gear': { const g = GEAR.find((q) => q.id === v); if (s.money < g.price) return; s.money -= g.price; s.gear[v] = (s.gear[v] || 0) + 1; tick('coin', { vol: 0.6 }); A.kitChanged(); done(); break; } case 'use': s.use[v] = !s.use[v]; tick(); A.kitChanged(); done(); break;
      case 'skip': { const j = s.jobs.find((q) => q.id === +v), f = j && this.skipFee(j); if (!j || s.money < f) return; s.money -= f; s.jobs = s.jobs.filter((q) => q !== j); fillJobs(s, s.last.season); tick(); done(); break; } case 'perk': if (s.points > 0 && s.perks[v] < 5) { s.points--; s.perks[v]++; tick('coin', { vol: 0.35, rate: 1.3 }); A.kitChanged(); done(); } break;
      case 'opt': { const k = b.dataset.k; this.setv(k, v === 'true' ? true : v === 'false' ? false : v); tick(); this.draw(true); break; } case 'wipe': if (!this.sure) { this.sure = true; this.draw(true); } else { this.sure = false; A.wipe(); } break;
    }
  }
  bestScope() { const s = this.s, L = s.scopes.filter((k) => !SCOPE[k].thermal); return L[L.length - 1] || s.scopes[0]; }

  // ---- loading cover
  load(season, title) { this.unload(); const d = document.createElement('div'); d.id = 'load'; d.innerHTML = `<div class="photo" style="background-image:${this.photo(season)}"></div><h1></h1><p></p><div class="bar"><i style="width:0"></i></div>`; $('h1', d).textContent = title; $('p', d).textContent = _(TIPS[Math.floor(Math.random() * TIPS.length)]); d.dir = dir(); this.root.append(d); this.ld = d; this.lb = $('.bar i', d); }
  progress(k) { if (this.lb) this.lb.style.width = Math.round(k * 100) + '%'; }
  unload() { this.ld?.remove(); this.ld = this.lb = null; }

  // ---- sheets in the field
  sheet(html, fn) { this.unsheet(); const d = document.createElement('div'); d.className = 'sheet'; d.dir = dir(); d.innerHTML = `<div class="box">${html}</div>`; d.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { this.app.sound.start(); fn(b.dataset.do, b.dataset.v); } }); this.root.append(d); this.sh = d; }
  unsheet() { this.sh?.remove(); this.sh = null; }
  pause() {
    const A = this.app, H = A.hunt, t = !!H.track; this.sheet(`<h2>${_('Mola')}</h2><button class="btn" data-do="go">${_('Devam et')}</button>${[t && ['dog', 'Köpeği iz sürmeye gönder'], ['near', 'Yakındaki av bölgesine git'], ['rest', 'Dinlen ve vakti değiştir'], ['gear', 'Dükkân ve donanım'], ['set', 'Ayarlar'], ['camp', 'Kampa dön']].filter(Boolean).map(([k, n]) => `<button class="btn alt" data-do="${k}">${_(n)}</button>`).join('')}`, (d) => {
      if (d === 'rest') return this.rest(); this.unsheet(); if (d === 'go') A.resume(); else if (d === 'dog') { A.resume(); H.sendDog(); } else if (d === 'near') A.near(); else if (d === 'gear') A.camp('shop'); else if (d === 'set') A.camp('set'); else if (d === 'camp') A.camp('camp'); });
  }
  rest() { this.sheet(`<h2>${_('Dinlen')}</h2><p class="ctr">${_('Can ve nefes yenilenir, hava değişebilir.')}</p>${Object.keys(TIMES).map((k) => `<button class="btn alt" data-do="to" data-v="${k}">${_(UNTIL[k])}</button>`).join('')}<button class="btn" data-do="back">${_('Vazgeç')}</button>`, (d, v) => { this.unsheet(); if (d === 'to') this.app.rest(v); else this.pause(); }); }
  rescue(name, lost) { this.sheet(`<h2>${_('Kampa taşındın')}</h2><p class="ctr">${esc(_('{0} seni ağır yaraladı. Bakım ve taşıma {1} tuttu.', name, tl(lost)))}</p><button class="btn" data-do="ok">${_('Kampa dön')}</button>`, () => { this.unsheet(); this.app.camp('camp', true); }); }
  oops(title, text, label, fn) { this.sheet(`<h2>${esc(title)}</h2><p class="ctr">${esc(text)}</p>${label ? `<button class="btn" data-do="ok">${esc(label)}</button>` : ''}`, () => { this.unsheet(); fn && fn(); }); }
}
export const GUNS_BY_ID = GUNS.map((g) => g.id).sort();

