import TM from './timing.js';
import { W, H, cl, ease, lerp, seg, pop, vignette, title, makeSubs, handle } from './lib2d.js';
const cv = document.getElementById('c'), x = cv.getContext('2d');
const KEY = /1970|Todestal|Etiketten|herausgeschnitten|Koffer|Perücken|Brillen|verschlüsselten|acht|Identitäten|Selbstmord|nicht|2017|Zähne|Nürnberg|niemand|Isdal-Frau|Theorie/i;
const subs = makeSubs(TM, KEY);
const IM = {}; const names = ['i1','i3','i4','i5','i6','i7','i8','i9'];
const load = n => new Promise(r => { const im = new Image(); im.onload = () => { IM[n] = im; r(); }; im.src = `art/${n}.png`; });
// framings: [img, u, v, z0, z1, du, dv]  (u,v focus 0..1, z zoom over cover, du/dv pan over shot)
const PLAN = {
  n1: [['i1',.5,.45,1.0,1.12,0,-.02],['i1',.38,.62,1.7,1.8,.02,0],['i1',.62,.52,1.6,1.45,-.03,-.03]],
  n2: [['i1',.6,.25,1.5,1.3,0,.03],['i9',.5,.45,1.15,1.05,0,0]],
  n3: [['i3',.45,.5,1.0,1.1,0,0],['i3',.35,.72,1.9,2.1,.02,0]],
  n4: [['i4',.5,.4,1.05,1.0,0,.03],['i4',.5,.6,1.6,1.75,0,0]],
  n5: [['i5',.4,.45,1.05,1.12,0,0],['i5',.25,.4,1.9,2.0,.03,0],['i5',.45,.58,1.9,2.05,.05,0]],
  n6: [['i6',.45,.5,1.05,1.12,0,0],['i6',.55,.48,1.8,2.0,0,0]],
  n7: [['i7',.4,.55,1.05,1.12,0,0],['i7',.65,.38,1.7,1.85,0,0],['i7',.35,.58,1.7,1.6,.03,0]],
  n8: [['i8',.75,.6,1.8,1.95,0,0],['i8',.5,.5,1.05,1.1,0,0],['i8',.6,.18,2.0,2.3,.04,.02]],
  n9: [['i9',.5,.5,1.0,1.08,0,0]],
  n10: [['i6',.5,.45,1.4,1.5,0,0],['i9',.6,.55,1.6,1.9,0,0]],
};
const TIT = { n1:['NORWEGEN, 1970','#ffffff'], n2:['DAS „TODESTAL“','#ff5a4a'], n3:['ETIKETTEN: WEG','#ffffff'], n4:['ZWEI KOFFER','#ffffff'],
  n5:['PERÜCKEN · BRILLEN · CODE','#ffd23a'], n6:['8 FALSCHE NAMEN','#ffd23a'], n7:['SELBSTMORD?','#ff5a4a'], n8:['2017: NÜRNBERG?','#ffd23a'],
  n9:['NAME: UNBEKANNT','#ffffff'], n10:['WER WAR SIE?','#ffd23a'] };
// build shot list
const SH = []; TM.lines.forEach((l, i) => { const a = i ? l.t - 0.15 : 0, b = i < TM.lines.length - 1 ? TM.lines[i+1].t - 0.15 : TM.total;
  const P = PLAN[l.id], n = Math.max(P.length, Math.ceil((b - a) / 3)), d = (b - a) / n;
  for (let k = 0; k < n; k++) SH.push({ id: l.id, a: a + k * d, b: a + (k + 1) * d, f: P[k % P.length], k }); });
function draw(sh, t, al = 1) {
  const [n, u, v, z0, z1, du, dv] = sh.f, im = IM[n], s = ease(seg(t, sh.a, sh.b));
  const z = lerp(z0, z1, s), uu = u + du * s, vv = v + dv * s;
  const sc = Math.max(W / im.width, H / im.height) * z, w = im.width * sc, h = im.height * sc;
  let X = W / 2 - uu * w, Y = H * 0.45 - vv * h; X = cl(X, W - w, 0); Y = cl(Y, H - h, 0);
  x.globalAlpha = al; x.drawImage(im, X, Y, w, h); x.globalAlpha = 1;
}
function frame(t) {
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  let i = SH.findIndex(s => t >= s.a && t < s.b); if (i < 0) i = SH.length - 1; const sh = SH[i];
  x.save();
  if (sh.id === 'n3' && sh.k === 1) x.translate(Math.sin(t * 47) * 3, Math.cos(t * 39) * 3);
  draw(sh, t);
  const fi = t - sh.a; if (i > 0 && fi < 0.18) draw(SH[i - 1], t, 1 - fi / 0.18);
  x.restore();
  // flicker + cold grade
  const fl = 0.06 + 0.05 * Math.sin(t * 13.1) * Math.sin(t * 7.3);
  x.fillStyle = `rgba(5,10,25,${fl})`; x.fillRect(0, 0, W, H);
  if (fi < 0.12 && i > 0 && SH[i-1].f[0] !== sh.f[0]) { x.fillStyle = `rgba(255,255,255,${0.35 * (1 - fi / 0.12)})`; x.fillRect(0, 0, W, H); }
  vignette(x, 0.55);
  const g = x.createLinearGradient(0, 0, 0, 520); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 520);
  const L = TM.lines.find(l => l.id === sh.id), [tt, col] = TIT[sh.id];
  title(x, tt, 250, 96, col, cl((t - L.t + 0.1) * 4), cl(pop(t - L.t + 0.1), 0, 1.3));
  if (t < 4) title(x, 'DIE ISDAL-FRAU', 140, 60, '#ffd23a', cl(t * 3) * cl((4 - t) * 3));
  subs(x, t); handle(x);
}
window.DUR = TM.total; window.render = frame;
Promise.all([...names.map(load), document.fonts.load('900 66px "Inter"')]).then(() => { frame(0); window.READY = true; });
