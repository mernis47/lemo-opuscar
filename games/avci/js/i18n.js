// Languages. The game's own words are Turkish; every other language is a table from those words to its own.
export const LANGS = { tr: 'Türkçe', en: 'English', de: 'Deutsch', fr: 'Français', es: 'Español', pt: 'Português', it: 'Italiano', nl: 'Nederlands', pl: 'Polski', ru: 'Русский', uk: 'Українська', ar: 'العربية', hi: 'हिन्दी', id: 'Indonesia', vi: 'Tiếng Việt', th: 'ไทย', zh: '简体中文', 'zh-TW': '繁體中文', ja: '日本語', ko: '한국어' };
const LOC = { tr: 'tr-TR', en: 'en-US', es: 'es-ES', pt: 'pt-BR', ar: 'en-US', hi: 'hi-IN', zh: 'zh-CN' }, KIN = { az: 'tr', ca: 'es', gl: 'es', eu: 'es', be: 'ru', kk: 'ru', ky: 'ru', ms: 'id', in: 'id' };

let cur = 'tr', map = null, F0, F1, FM, lands = null; const fixed = {};
function formats() {
  const l = LOC[cur] || cur; F0 = new Intl.NumberFormat(l, { maximumFractionDigits: 0 }); F1 = new Intl.NumberFormat(l, { maximumFractionDigits: 1 }); for (const k in fixed) delete fixed[k]; lands = null;
  try { FM = cur === 'tr' ? null : new Intl.NumberFormat(l, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 0, maximumFractionDigits: 0 }); } catch { FM = { format: (v) => '$' + F0.format(v) }; }
  try { lands = new Intl.DisplayNames([cur === 'ar' ? 'ar' : l], { type: 'region' }); } catch { /* old phone: Turkish names stay */ }
}
formats();

export const lang = () => cur, dir = () => (cur === 'ar' ? 'rtl' : 'ltr');
// the words for s; {0}, {1} are filled in from the arguments
export const _ = (s, ...a) => { const r = (map && map[s]) || s; return a.length ? r.replace(/\{(\d)\}/g, (q, k) => a[k]) : r; };
export const low = (s) => (cur === 'de' || /^Avrupa/.test(s) ? s : s.toLocaleLowerCase(LOC[cur] || cur)); // German nouns and names of places keep their capital

export const n0 = (v) => F0.format(Math.round(v)), n1 = (v) => F1.format(v);
export const dec = (v, d = 1) => (fixed[d] || (fixed[d] = new Intl.NumberFormat(LOC[cur] || cur, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false }))).format(v);
// money, with its sign if one is given; kept whole inside text that runs from right to left
export const tl = (n, sign = '') => { const v = Math.round(n), s = sign + (FM ? FM.format(v) : '₺' + F0.format(v)); return cur === 'ar' ? `\u2066${s}\u2069` : s; };
export const pct = (v) => (cur === 'tr' ? '%' + Math.round(v * 100) : _('%{0}', Math.round(v * 100)));
export const U = { m: (v) => _('{0} m', typeof v === 'string' ? v : n0(v)), km: (v) => _('{0} km', dec(v)), kg: (v) => _('{0} kg', v < 10 ? n1(v) : n0(v)), ms: (v, d) => _('{0} m/s', d ? dec(v, d) : n0(v)), j: (v) => _('{0} J', n0(v)) };
export const country = (cc, own) => (cur === 'tr' ? own : (map && map['@' + cc]) || (lands && lands.of(cc)) || own);

// the language of the phone, or English when the game does not speak it
export function guess() {
  for (const q of navigator.languages?.length ? navigator.languages : [navigator.language || 'en']) { const l = q.toLowerCase(), p = l.split('-')[0]; if (p === 'zh') return /hant|tw|hk|mo/.test(l) ? 'zh-TW' : 'zh'; if (LANGS[p]) return p; if (KIN[p]) return KIN[p]; } return 'en';
}
export async function use(id, base = '') {
  if (!LANGS[id]) id = 'en'; let m = null; if (id !== 'tr') { const r = await fetch(`${base}assets/lang/${id}.json`); if (!r.ok) throw new Error('lang ' + r.status); m = await r.json(); }
  cur = id; map = m; formats(); const h = document.documentElement; h.lang = id; document.title = _('Dört Mevsim Avcı');
}
// for the test that looks for words nobody translated
export const _peek = (m) => { map = m; };
