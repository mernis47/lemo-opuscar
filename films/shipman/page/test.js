// ?test=model : character sheet for checking faces and poses
import { layer, clear, CAM, text } from './crayon.js';
import { group, clearGroup } from './rig.js';
import { person, hachi } from './chars.js';
import { PAL } from './pal.js';
const G = group(), TX = layer();
const PROF = { hat: true, glasses: true, moustache: true, grey: true, coat: '#5a6f9e', scarf: '#d8432f' };
export function test(comp, t, name, Q) {
  CAM.x = 540; CAM.y = 960; CAM.s = 1;
  clearGroup(G); clear(TX);
  const page = Q.get('page') || '1';
  if (page === '1') {
    person(G, { x: 270, y: 760, s: 0.62, expr: 'smile', t, ...PROF, seed: 300 });
    person(G, { x: 800, y: 760, s: 0.62, expr: 'cry', t, long: true, skirt: true, coat: '#c8577a', hair: '#3b2a20', seed: 400 });
    hachi(G, { x: 220, y: 1180, s: 1.1, pose: 'sit', expr: 'happy', wag: 1, t, seed: 900 });
    hachi(G, { x: 700, y: 1180, s: 1.1, pose: 'sit', expr: 'sad', tear: true, earsDown: true, t, seed: 910 });
    hachi(G, { x: 260, y: 1560, s: 0.95, pose: 'walk', ph: 0.25, expr: 'happy', t, seed: 920 });
    hachi(G, { x: 720, y: 1560, s: 1.0, pose: 'lie', expr: 'sleep', t, seed: 930, snow: 1 });
    hachi(G, { x: 300, y: 1860, s: 0.6, pose: 'sit', expr: 'happy', puppy: true, t, seed: 940 });
    hachi(G, { x: 760, y: 1860, s: 0.9, pose: 'sit', expr: 'cry', t, seed: 950, stone: false });
  } else {
    person(G, { x: 300, y: 900, s: 0.7, expr: 'cry', t, ...PROF, seed: 300, pose: 'kneel' });
    person(G, { x: 780, y: 900, s: 0.7, expr: 'sad', tear: true, t, pose: 'give', bowl: true, coat: '#6aa84f', seed: 500 });
    hachi(G, { x: 540, y: 1500, s: 1.4, pose: 'sit', expr: 'neutral', t, seed: 960, stone: true });
  }
  comp.paperCam(0, 0, 1);
  comp.begin(); comp.group(G); comp.crayon(TX.c); comp.finish({ vig: 0.25 });
}
