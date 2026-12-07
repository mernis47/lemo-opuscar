import TM from './timing.js';
import { THREE, W, H, cl, ease, eo, lerp, seg, pop, setup, M, mesh, ground, person, arm, idle, hop, heart, project, title, tag, makeSubs, handle } from './lib3d.js';

const { renderer, scene, camera, x } = setup();
const T = {}; TM.lines.forEach(l => T[l.id] = l.t);
const END = id => { const l = TM.lines.find(q => q.id === id); return l.t + l.d; };
const WT = (id, re) => { const l = TM.lines.find(q => q.id === id); const w = l.words.find(w => re.test(w[0])); return w ? w[1] : l.t; };
const V = (a, b, c) => new THREE.Vector3(a, b, c);

ground(scene, { seed: 7 });

// ---------- props ----------
const WOOD = M('#e9c48f'), WOOD2 = M('#d9ab6c');
// cube box (open front): panels [w,h,d, pos, rot]
const S = 0.9, th = 0.07;
const PANELS = [
  [S, th, S, [0, th / 2, 0]],             // bottom
  [th, S, S, [-S / 2 + th / 2, S / 2, 0]], // left
  [th, S, S, [S / 2 - th / 2, S / 2, 0]],  // right
  [S, S, th, [0, S / 2, -S / 2 + th / 2]], // back
  [S, th, S, [0, S - th / 2, 0]],          // top
];
function makeBox(px, pz, seed) {
  const g = new THREE.Group(); g.position.set(px, 0, pz);
  const parts = PANELS.map((p, i) => { const m = mesh(new THREE.BoxGeometry(p[0], p[1], p[2]), i === 3 ? WOOD2 : WOOD); g.add(m);
    const a = (seed + i * 1.7); const flat = [Math.cos(a) * 1.3, 0.04 + i * 0.075, 0.9 + Math.sin(a) * 0.4];
    return { m, home: V(...p[3]), flat: V(...flat), fr: new THREE.Euler(p[1] > p[0] ? 0 : 0, a, p[1] > p[0] || p[2] < p[0] ? Math.PI / 2 : 0) }; });
  scene.add(g); return { g, parts };
}
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function boxState(b, k, collapse = 0) { // k per-panel progress fn(i) -> 0..1 assembled
  b.parts.forEach((p, i) => { const u = k(i); const e = cl(u);
    p.m.position.lerpVectors(p.flat, p.home, e); p.m.position.y += Math.sin(Math.PI * cl(u)) * 0.6;
    qa.setFromEuler(p.fr); qb.identity(); p.m.quaternion.slerpQuaternions(qa, qb, e);
    if (u > 1) { const s = pop(u - 1, 9, 22); p.m.scale.set(1 + 0.08 * (1 - s), 1 - 0.08 * (1 - s), 1); } else p.m.scale.set(1, 1, 1);
    if (collapse > 0) { const c = cl(collapse * 1.4 - i * 0.12); const fall = V(Math.cos(i * 2.1) * 0.9, 0.04 + i * 0.07, 0.6 + Math.sin(i * 2.1) * 0.6);
      p.m.position.lerp(fall, eo(c)); p.m.position.y += Math.sin(Math.PI * c) * 0.4; p.m.rotation.set(Math.PI / 2 * eo(c) * (i % 2 ? 1 : -1), i * 0.8 * c, 0); }
  });
}
const boxA = makeBox(-0.5, 0, 0.3), boxB = makeBox(0.55, 0, 2.2);

// crooked shelf
const shelf = new THREE.Group(); scene.add(shelf);
{ const sd = (x0, rz) => { const m = mesh(new THREE.BoxGeometry(0.09, 1.9, 0.55), WOOD); m.position.set(x0, 0.95, 0); m.rotation.z = rz; shelf.add(m); };
  sd(-0.62, 0.06); sd(0.62, 0.11);
  [0.15, 0.7, 1.25, 1.8].forEach((y, i) => { const m = mesh(new THREE.BoxGeometry(1.32, 0.07, 0.55), WOOD2); m.position.set(0.05 + y * 0.05, y, 0); m.rotation.z = [0.03, -0.09, 0.07, -0.05][i]; shelf.add(m); });
  const bk = (x0, y0, c, h) => { const m = mesh(new THREE.BoxGeometry(0.1, h, 0.36), M(c)); m.position.set(x0, y0 + h / 2 + 0.04, 0.02); m.rotation.z = 0.08; shelf.add(m); };
  bk(-0.4, 0.7, '#e8453c', 0.38); bk(-0.28, 0.7, '#3a7bd5', 0.42); bk(-0.16, 0.66, '#f2b632', 0.36);
  const pot = mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.18, 7), M('#c0623a')); pot.position.set(0.3, 1.36, 0); shelf.add(pot);
  const pl = mesh(new THREE.IcosahedronGeometry(0.15, 0), M('#4caf50')); pl.position.set(0.3, 1.55, 0); shelf.add(pl);
}
shelf.position.set(0.5, 0, -0.2);

const A = person({ shirt: '#f07c3a', hair: '#4a2e1c' }); scene.add(A);
const B = person({ shirt: '#4f86d9', hair: '#e2b04a', hairStyle: 1, pants: '#555b66' }); scene.add(B);
const hearts = [0, 1, 2, 3].map(i => { const h = heart(i % 2 ? '#ff5b7a' : '#ff3b5c', 0.16); scene.add(h); return h; });

// price bars
const barA = mesh(new THREE.BoxGeometry(0.7, 1, 0.7), M('#ffb21f')), barB = mesh(new THREE.BoxGeometry(0.7, 1, 0.7), M('#8da2bd'));
scene.add(barA, barB);

// screwdriver in A's hand
const drv = new THREE.Group(); { const h = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 6), M('#ffd23a')); const s = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 4), M('#9aa3ad')); s.position.y = -0.2; drv.add(h, s); }
A.userData.arms[1].add(drv); drv.position.set(0, -0.62, 0.06); drv.rotation.x = Math.PI / 2;

// examples row (far right)
const EX = 14;
const cake = new THREE.Group(); { const a = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 12), M('#f7b6c8')); a.position.y = 0.17; const b = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12), M('#fff3e0')); b.position.y = 0.5;
  const c = mesh(new THREE.IcosahedronGeometry(0.09, 0), M('#e8203c')); c.position.y = 0.72; const pl = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.05, 14), M('#ffffff')); pl.position.y = 0.0; cake.add(pl, a, b, c);
  const cd = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 5), M('#5fc3ff')); cd.position.set(0.15, 0.78, 0); const fl = mesh(new THREE.ConeGeometry(0.05, 0.12, 5), M('#ffb21f', { emissive: '#ff8a00', emissiveIntensity: 1 })); fl.position.set(0.15, 0.97, 0); cake.add(cd, fl); }
const board = new THREE.Group(); { const p = mesh(new THREE.BoxGeometry(1.3, 0.95, 0.06), M('#ffffff')); p.position.y = 1.2; board.add(p);
  for (const s of [-1, 1]) { const l = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 5), M('#8a5a3b')); l.position.set(s * 0.5, 0.62, -0.1); l.rotation.z = -s * 0.1; board.add(l); }
  [0.25, 0.45, 0.65].forEach((h, i) => { const b = mesh(new THREE.BoxGeometry(0.22, h, 0.05), M(['#3a7bd5', '#f2b632', '#3fbf6a'][i])); b.position.set(-0.35 + i * 0.35, 0.82 + h / 2, 0.05); board.add(b); }); }
const C = person({ shirt: '#c94fd9', hair: '#2a1a12', hairStyle: 1 }), D = person({ shirt: '#3fbf6a', hair: '#7a4a2a' });
const coupleHeart = heart('#ff3b5c', 0.3);
const exItems = [cake, board, C, D, coupleHeart]; exItems.forEach(o => scene.add(o));
cake.position.set(EX - 2.6, 0, 0); board.position.set(EX, 0, 0); C.position.set(EX + 2.2, 0, 0); D.position.set(EX + 3.1, 0, 0);
C.rotation.y = 0.5; D.rotation.y = -0.5;

// ---------- camera ----------
function look(px, py, pz, tx, ty, tz) { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); }
const orbit = (cx, cy, cz, r, h, az, ty) => look(cx + Math.sin(az) * r, h, cz + Math.cos(az) * r, cx, ty, cz);

// ---------- timeline ----------
const KEY = /IKEA|Harvard|2011|60|Prozent|dieselbe|selbst|Effekt|lieben|scheitert|Kuchen|Projekt|Beziehung|schiefes|nie/i;
const subs = makeSubs(TM, KEY);
const tA = (i) => lerp(T.n2 + 0.3, END('n2') - 0.2, i / 4); // panel times during n2

function render(t) {
  // defaults
  shelf.visible = false; boxA.g.visible = false; boxB.g.visible = false; A.visible = true; B.visible = false;
  barA.visible = barB.visible = false; hearts.forEach(h => h.visible = false); drv.visible = false; exItems.forEach(o => o.visible = false);
  A.position.set(-1.35, 0, 0.1); A.rotation.set(0, 0.45, 0); B.position.set(1.4, 0, 0.1); B.rotation.set(0, -0.45, 0);
  arm(A, 'L', 0); arm(A, 'R', 0); arm(B, 'L', 0); arm(B, 'R', 0); A.face('smile', t); B.face('neutral', t);
  idle(A, t); idle(B, t, 1.3); idle(C, t, 2); idle(D, t, 0.7);
  const titles = [];

  if (t < T.n2) { // S1 hook: crooked shelf, proud owner
    shelf.visible = true; A.position.set(-0.75, 0, 0.45); A.rotation.y = 0.35;
    arm(A, 'R', -0.2, 1.2 + 0.15 * Math.sin(t * 5)); A.face('smile', t);
    hearts.forEach((h, i) => { const s = t - 1.0 - i * 0.55; h.visible = s > 0; const k = (s % 2.2) / 2.2; h.position.set(-0.75 + Math.sin(i * 2.3) * 0.5, 2.3 + k * 1.2, 0.5); h.scale.setScalar(0.16 * pop(s, 8, 14) * (1 - k * 0.6)); h.rotation.y = Math.sin(t * 2 + i) * 0.5; });
    orbit(-0.1, 0, 0.2, lerp(7.6, 6.6, ease(t / T.n2)), lerp(2.2, 2.7, ease(t / T.n2)), lerp(-0.35, 0.2, ease(t / T.n2)), 1.25);
    titles.push(['DEIN SCHIEFES REGAL', 300, 96, '#ffffff', pop(t - 0.1)], ['…und warum du es liebst', 400, 54, '#ffd23a', pop(t - 0.6)]);
  } else if (t < T.n3) { // S2 assembly
    boxA.g.visible = true; drv.visible = true; A.position.set(-1.3, 0, 0.55); A.rotation.y = 0.75;
    boxState(boxA, i => (t - tA(i)) / 0.45 + 0, 0);
    arm(A, 'R', -1.1 + 0.35 * Math.sin(t * 14), 0.1); arm(A, 'L', -0.6); A.face(t > END('n2') - 1.2 ? 'smile' : 'oh', t);
    const u = seg(t, T.n2, T.n3); orbit(-0.8, 0, 0.3, lerp(5.6, 6.4, u), lerp(3.0, 2.6, u), lerp(0.55, 0.2, u), 0.85);
    titles.push(['HARVARD · 2011', 300, 104, '#ffffff', pop(t - T.n2)], ['Norton, Mochon & Ariely', 405, 52, '#ff5a4a', pop(t - T.n2 - 0.4)]);
  } else if (t < T.n5) { // S3 + S4: second person with ready-made box, then the question
    boxA.g.visible = boxB.g.visible = true; B.visible = true; boxState(boxA, () => 1); boxState(boxB, () => 1);
    const s = t - T.n3; boxB.g.position.y = s < 0.8 ? 3 * (1 - eo(s / 0.6)) * (s < 0.6 ? 1 : 0) : 0; if (s < 0.6) boxB.g.position.y = 3.2 * (1 - eo(s / 0.6)); else boxB.g.position.y = 0;
    boxB.g.scale.set(1 + 0.12 * (1 - pop(s - 0.6, 9, 20)) * (s > 0.6 ? 1 : 0), 1, 1);
    B.face(t < T.n4 ? 'neutral' : 'oh', t); A.face(t < T.n4 ? 'smile' : 'oh', t);
    hop(B, t, T.n3 + 0.6, 0.15);
    if (t >= T.n4) { arm(A, 'L', -0.3, 0.9); arm(B, 'R', -0.3, 0.9); }
    const u = seg(t, T.n3, T.n5); orbit(0.02, 0, 0.1, lerp(9.4, 8.6, u), lerp(3.0, 2.7, u), lerp(-0.1, 0.1, u), 1.05);
    if (t < T.n4) titles.push(['FERTIG AUFGEBAUT', 300, 100, '#ffffff', pop(t - T.n3)], ['dieselbe Box', 405, 54, '#ffd23a', pop(t - T.n3 - 0.4)]);
    else { titles.push(['WIE VIEL WÜRDEST', 280, 94, '#ffffff', pop(t - T.n4)], ['DU ZAHLEN?', 385, 94, '#ffd23a', pop(t - T.n4 - 0.15)]);
      for (const [p, dt] of [[A, 0.4], [B, 0.7]]) { const [sx, sy] = project(camera, V(p.position.x, 2.55, p.position.z)); titles.push(['?', sy + 10 * Math.sin(t * 4 + dt * 5), 120, '#ffffff', pop(t - T.n4 - dt), sx]); } }
  } else if (t < T.n7) { // S5 price bars + S6 same box
    boxA.g.visible = boxB.g.visible = true; B.visible = true; boxState(boxA, () => 1); boxState(boxB, () => 1);
    barA.visible = barB.visible = true;
    const g1 = eo(seg(t, T.n5 + 0.2, T.n5 + 1.0)), g2 = eo(seg(t, T.n5 + 0.9, T.n5 + 2.0));
    const hB = 0.01 + 1.48 * 1.5 * g1 * 0.48 / 0.48 * 0.6, hA = 0.01 + 1.2 * g1 + 0.75 * g2; // 0.48 -> 0.89 ; 0.78 -> 1.45
    barB.scale.y = 0.01 + 1.2 * g1; barB.position.set(0.55, 0.9 + barB.scale.y / 2, -0.05); barA.scale.y = hA; barA.position.set(-0.5, 0.9 + hA / 2, -0.05);
    A.face('smile', t); B.face(t < T.n6 ? 'oh' : 'neutral', t); hop(A, t, T.n5 + 2.0, 0.3);
    if (t > T.n5 + 2.0 && t < T.n6) arm(A, 'L', 0, 2.4), arm(A, 'R', 0, 2.4);
    const u = seg(t, T.n5, T.n7);
    if (t < T.n6) orbit(0.02, 0, 0, lerp(9.6, 9.0, cl(u * 2)), 2.6, -0.04, 1.35);
    else { const v = seg(t, T.n6, T.n7); look(0.02, lerp(2.4, 2.0, v), lerp(6.6, 5.6, v), 0.02, 0.75, 0); }
    if (t < T.n6) {
      const [ax, ay] = project(camera, V(-0.5, 0.9 + hA + 0.25, -0.05)), [bx, by] = project(camera, V(0.55, 0.9 + barB.scale.y + 0.25, -0.05));
      titles.push(['0,48 $', by - 20, 66, '#ffffff', pop(t - T.n5 - 0.9), bx], ['0,78 $', ay - 20, 66, '#ffd23a', pop(t - T.n5 - 2.0), ax]);
      titles.push(['+63 %', 330, 150, '#ffd23a', pop(t - WT('n5', /Prozent/)), undefined, 1 + 0.04 * Math.sin(t * 6)], ['MEHR GEBOTEN', 450, 60, '#ffffff', pop(t - WT('n5', /mehr/))]);
    } else {
      const [ex, ey] = project(camera, V(0.05, 0.5, 0.3));
      titles.push(['=', ey, 170, '#ffffff', pop(t - T.n6 - 0.2), ex], ['DIESELBE BOX', 300, 104, '#ffffff', pop(t - T.n6)], ['nur selbst geschraubt', 405, 54, '#ffd23a', pop(t - WT('n6', /geschraubt/))]);
    }
  } else if (t < T.n8) { // S7 IKEA-EFFEKT: hugging own box
    boxA.g.visible = true; boxState(boxA, () => 1); A.position.set(-1.0, 0, 0.35); A.rotation.y = 0.9; arm(A, 'L', -1.2, -0.2); arm(A, 'R', -1.2, -0.4); A.face('smile', t);
    hearts.forEach((h, i) => { const s = t - T.n7 - 0.3 - i * 0.3; h.visible = s > 0; const k = (s % 1.8) / 1.8; h.position.set(-0.7 + (i - 1.5) * 0.45, 1.5 + k * 1.6, 0.3); h.scale.setScalar(0.17 * pop(s, 8, 14) * (1 - k * 0.5)); h.rotation.y = t * 2 + i; });
    const u = seg(t, T.n7, T.n8); orbit(-0.6, 0, 0.2, lerp(5.8, 5.2, u), 2.3, lerp(0.35, 0.6, u), 1.15);
    titles.push(['DER', 250, 70, '#ffffff', pop(t - T.n7 - 0.4)], ['IKEA-EFFEKT', 355, 140, '#ffd23a', pop(t - WT('n7', /IKEA/)), undefined, 1]);
  } else if (t < T.n9) { // S8 examples
    const tk = WT('n8', /Kuchen/), tp = WT('n8', /Projekt/), tb = WT('n8', /Beziehung/);
    A.visible = false; exItems.forEach(o => o.visible = true);
    cake.scale.setScalar(pop(t - tk + 0.25)); board.scale.setScalar(pop(t - tp + 0.25));
    const sc = pop(t - tb + 0.3); C.scale.setScalar(sc); D.scale.setScalar(sc); coupleHeart.scale.setScalar(0.3 * pop(t - tb - 0.1)); coupleHeart.position.set(EX + 2.65, 2.3 + 0.08 * Math.sin(t * 4), 0); coupleHeart.rotation.y = Math.sin(t * 2) * 0.4;
    arm(C, 'R', -0.25, 0.35); arm(D, 'L', -0.25, 0.35); C.face('smile', t); D.face('smile', t);
    let cx = EX - 2.6; if (t > tp - 0.3) cx = lerp(EX - 2.6, EX, ease(seg(t, tp - 0.4, tp + 0.1))); if (t > tb - 0.3) cx = lerp(EX, EX + 2.65, ease(seg(t, tb - 0.4, tb + 0.1)));
    if (t < tk - 0.4) cx = lerp(EX - 1.3, EX - 2.6, 0); // stay
    const wide = t < tk - 0.3; look(cx, wide ? 3.4 : 2.4, wide ? 9.5 : 6.2, cx, wide ? 1.0 : 1.15, 0);
    if (wide) { exItems.forEach(o => o.visible = false); A.visible = true; A.position.set(cx, 0, 0); A.rotation.y = 0; arm(A, 'L', -0.2, 1.5 + 0.2 * Math.sin(t * 9)); arm(A, 'R', -0.2, 1.5 + 0.2 * Math.sin(t * 9 + 1)); hop(A, t, T.n8 + 0.2, 0.3); }
    titles.push(['MÜHE = LIEBE', 300, 108, '#ffffff', pop(t - T.n8)]);
    if (t > tk - 0.3) titles.push([t > tb - 0.3 ? 'BEZIEHUNG' : t > tp - 0.3 ? 'PROJEKT' : 'KUCHEN', 410, 64, '#ffd23a', 1]);
  } else if (t < T.n10) { // S9 failure: box collapses
    boxA.g.visible = true; barA.visible = true; A.position.set(-1.35, 0, 0.45); A.rotation.y = 0.55;
    const tc = WT('n9', /scheitert/) - 0.2; const c = seg(t, tc, tc + 1.0);
    boxState(boxA, () => 1, c);
    const hA = lerp(1.95, 0.6, eo(seg(t, tc + 0.8, WT('n9', /verschwindet/) + 0.8))); barA.scale.y = hA; barA.position.set(0.9, hA / 2, -0.9);
    A.face(t > tc + 0.4 ? 'cry' : 'neutral', t); if (t > tc + 0.4) { A.userData.head.rotation.x = 0.25; arm(A, 'L', -0.1, 0.1); }
    const u = seg(t, T.n9, T.n10); orbit(-0.3, 0, 0, lerp(8.4, 7.6, u), lerp(2.8, 2.5, u), lerp(0.1, -0.1, u), 1.0);
    titles.push(['ABER VORSICHT', 300, 104, '#ffffff', pop(t - T.n9)]);
    if (t > tc + 0.3) titles.push(['Bau gescheitert = Effekt weg', 405, 52, '#ff5a4a', pop(t - tc - 0.3)]);
    const [bx, by] = project(camera, V(0.9, hA + 0.25, -0.9)); titles.push([hA > 1.3 ? '0,78 $' : '↓', by - 20, 62, '#ffd23a', 1, bx]);
  } else { // S10 question
    shelf.visible = true; A.position.set(-0.75, 0, 0.45); A.rotation.y = 0.35; A.userData.head.rotation.x = 0;
    arm(A, 'R', -0.2, 1.2 + 0.15 * Math.sin(t * 5)); arm(A, 'L', -0.2, 0.9 + 0.2 * Math.sin(t * 5 + 1));
    hearts.forEach((h, i) => { const s = t - T.n10 - 0.5 - i * 0.5; h.visible = s > 0; const k = (s % 2.2) / 2.2; h.position.set(-0.75 + Math.sin(i * 2.3) * 0.5, 2.3 + k * 1.2, 0.5); h.scale.setScalar(0.16 * pop(s, 8, 14) * (1 - k * 0.6)); h.rotation.y = Math.sin(t * 2 + i) * 0.5; });
    const u = seg(t, T.n10, TM.total); orbit(-0.1, 0, 0.2, lerp(6.8, 8.6, ease(u)), lerp(2.4, 3.4, ease(u)), lerp(0.25, -0.25, u), 1.2);
    titles.push(['WAS HAST DU', 280, 100, '#ffffff', pop(t - T.n10)], ['SELBST GEBAUT?', 390, 100, '#ffd23a', pop(t - T.n10 - 0.2)]);
    if (t > END('n10') + 0.2) titles.push(['Schreib es in die Kommentare', 495, 46, '#ffffff', pop(t - END('n10') - 0.2)]);
  }
  if (A.userData.head.rotation.x && t < T.n9) A.userData.head.rotation.x = 0;
  if (t < T.n9 || t >= T.n10) A.userData.head.rotation.x = 0;

  renderer.render(scene, camera);
  x.clearRect(0, 0, W, H);
  for (const q of titles) { const [txt, y, size, col, a, px, sc] = q; const k = cl(a, 0, 1.3);
    if (px === undefined) title(x, txt, y, size, col, cl(a * 3), k); else tag(x, txt, px, y, size, col, cl(a * 3), k); }
  subs(x, t); handle(x);
}
window.DUR = TM.total; window.render = render;
document.fonts.load(`900 66px "Inter"`).then(() => { render(0); window.READY = true; });
