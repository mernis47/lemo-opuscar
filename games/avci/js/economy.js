// Money, experience, contracts.
import { SPECIES, IDS, midWeight, medalOf } from './species.js';
import { GUN } from './guns.js';
import { LEVELS } from './senses.js';
import { _, U, lang, low } from './i18n.js';

export const PERKS = [
  { id: 'hands', name: 'Sağlam el', note: 'Nişan salınımı her kademede %12 azalır.' },
  { id: 'lungs', name: 'Güçlü ciğer', note: 'Nefes tutma ve koşu her kademede %18 uzar.' },
  { id: 'steps', name: 'Sessiz adım', note: 'Adım seslerin her kademede %12 kısılır.' },
  { id: 'eyes', name: 'Keskin göz', note: 'Hayvanları daha uzaktan fark edip işaretlersin.' },
  { id: 'deal', name: 'Pazarlık', note: 'Avlar her kademede %5 fazla kazandırır.' }
];
// the walls of the cabin: a reward when so many kinds hang there
export const SETS = [[5, 5000], [10, 15000], [IDS.length, 50000]];
export function collect(s) { const n = IDS.filter((k) => s.best[k]).length, out = []; while (s.sets < SETS.length && n >= SETS[s.sets][0]) { const [k, pay] = SETS[s.sets++]; s.money += pay; s.stats.earned += pay; out.push({ n: k, pay }); } return out; }
export const needXp = (l) => Math.round(110 * Math.pow(l, 1.55));

const CLEAN = { heart: 1.12, brain: 1.12, lung: 1.05, neck: 1.04, spine: 1.0, liver: 0.96, guts: 0.84, leg: 0.86, flesh: 0.92, bird: 1.0 };
// a: animal, o: { dist, part, shots, pelt, level, unseen, trail }
export function payout(a, o, s) {
  const sp = a.sp, medal = medalOf(a.score), base = sp.pay * Math.pow(a.weight / midWeight(sp), 0.75), rows = []; let v = base; rows.push([U.kg(a.weight), base]);
  const put = (name, k) => { if (Math.abs(k - 1) < 0.005) return; const d = v * (k - 1); rows.push([name, d]); v += d; };
  put(_(medal.name + ' madalya'), medal.x); put(o.part === 'guts' || o.part === 'leg' || o.part === 'flesh' ? _('Kötü isabet') : _('Temiz isabet'), CLEAN[o.part] ?? 1); if (o.dist > 150) put(_('Uzun atış'), 1 + Math.min(0.40, (o.dist - 150) / 1600)); if (o.shots > 1) put(_('Fazla mermi'), Math.max(0.7, 1 - 0.06 * (o.shots - 1))); if (o.pelt < 0.99) put(_('Zarar gören post'), o.pelt); if (o.unseen) put(_('Fark edilmeden'), 1.10);
  put(_('Zorluk: {0}', _(LEVELS[o.level].name)), LEVELS[o.level].pay); if (s.perks.deal) put(_('Pazarlık'), 1 + 0.05 * s.perks.deal); if (o.dog) put(_('Köpek payı'), 0.85); if (o.drive) put(_('Sürek primi'), 1.15);
  return { total: Math.max(5, Math.round(v / 5) * 5), rows, medal, xp: Math.round(14 + Math.sqrt(sp.pay) * 1.9 * medal.x + (o.dist > 250 ? 12 : 0)) };
}
export function addXp(s, xp) { let up = 0; s.xp += xp; while (s.xp >= needXp(s.level)) { s.xp -= needXp(s.level); s.level++; s.points++; up++; } return up; }

const pick = (a) => a[Math.floor(Math.random() * a.length)];
// what a contract asks for, in words
export function jobText(j) {
  const n = j.sp ? _(SPECIES[j.sp].name) : '', sp = lang() === 'tr' ? low(n) : n;
  switch (j.t) {
    case 'count': return _('{0} {1} avla', j.need, sp);
    case 'far': return _('Bir hayvanı en az {0} uzaktan vur', U.m(j.far));
    case 'part': return j.part === 'heart' ? _('Bir {0} avını kalbinden vur', sp) : _('Bir {0} avını akciğerinden vur', sp);
    case 'medal': return j.medal === 1 ? _('Bronz ya da daha iyi madalyalı bir {0} avla', sp) : _('Gümüş ya da daha iyi madalyalı bir {0} avla', sp);
    case 'unseen': return _('Seni fark etmeyen 2 hayvan avla');
    case 'night': return _('Hava karanlıkken bir hayvan avla');
    case 'season': return { spring: _('İlkbaharda bir {0} avla', sp), summer: _('Yazın bir {0} avla', sp), autumn: _('Sonbaharda bir {0} avla', sp), winter: _('Kışın bir {0} avla', sp) }[j.season];
    default: return _('Üst üste 3 hayvanı tek mermiyle düşür');
  }
}
const same = (a, b) => ['t', 'sp', 'far', 'part', 'medal', 'season'].every((k) => (a[k] ?? 0) === (b[k] ?? 0));
export function newJob(s, season) {
  const cap = 700 + s.level * 1500 + Math.pow(s.level, 2) * 260, ids = IDS.filter((k) => SPECIES[k].pay <= cap && (!SPECIES[k].seasons || SPECIES[k].seasons.includes(season))), id = pick(ids.slice(Math.max(0, ids.length - 8))), sp = SPECIES[id], T = pick(['count', 'count', 'far', 'part', 'medal', 'unseen', 'night', 'season', 'clean']), j = { id: ++s.jobN, t: T, sp: id, have: 0, need: 1 }; let r = sp.pay;
  if (sp.bird && ['part', 'far', 'medal'].includes(T)) j.t = 'count';
  switch (j.t) {
    case 'count': j.need = sp.pay > 5000 ? 1 + (Math.random() < 0.4 ? 1 : 0) : 2 + Math.floor(Math.random() * 2); r *= j.need * 0.75; break;
    case 'far': { const g = GUN[s.gun]; j.far = Math.round((140 + Math.random() * Math.min(420, g.range * 0.32)) / 10) * 10; j.sp = null; r = 900 + j.far * 7; break; }
    case 'part': j.part = Math.random() < 0.55 ? 'heart' : 'lung'; r *= 1.1; break;
    case 'medal': j.medal = Math.random() < 0.6 ? 1 : 2; r *= 1.5; break;
    case 'unseen': j.need = 2; j.sp = null; r = 1600 + s.level * 350; break;
    case 'night': j.sp = null; r = 1700 + s.level * 250; break;
    case 'season': { const e = sp.seasons ? pick(sp.seasons) : pick(['spring', 'summer', 'autumn', 'winter']); j.season = e; r *= 1.2; break; }
    case 'clean': j.need = 3; j.sp = null; r = 2200 + s.level * 400; break;
  }
  j.pay = Math.round(r / 50) * 50; return j;
}
export function fillJobs(s, season) { while (s.jobs.length < 3) { const j = newJob(s, season); if (!s.jobs.some((q) => same(q, j))) s.jobs.push(j); } }
// k: { sp, dist, part, medal, unseen, night, season, shots }; returns the finished contracts
export function scoreJobs(s, k) {
  const done = []; for (const j of s.jobs) {
    let ok = !j.sp || j.sp === k.sp; if (j.far && k.dist < j.far) ok = false; if (j.part && k.part !== j.part) ok = false; if (j.medal && k.medal < j.medal) ok = false; if (j.season && j.season !== k.season) ok = false; if (j.t === 'unseen' && !k.unseen) ok = false; if (j.t === 'night' && !k.night) ok = false;
    if (j.t === 'clean') { if (k.shots === 1) j.have++; else j.have = 0; } else if (ok) j.have++; if (j.have >= j.need) done.push(j);
  }
  s.jobs = s.jobs.filter((j) => !done.includes(j)); for (const j of done) s.money += j.pay; return done;
}
