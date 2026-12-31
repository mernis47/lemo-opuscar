// The living land: ground, sky, water, forests, grass, weather and time of day.
import * as THREE from '../lib/three.module.js';
import { Sky } from './sky.js';
import { Terrain } from './terrain.js';
import { Land } from './land.js';
import { Water } from './water.js';
const ICE = 0.12;
import { Plants } from './plants.js';
import { Rocks } from './rocks.js';
import { Grass } from './grass.js';
import { SEASONS } from './seasons.js';
import { Weather, Fall, Bolt } from './weather.js';
import { loadGround, loadTexture, loadArray, readNoise } from './assets.js';
import { snowAt } from './snow.js';

const GRID = 1024;

export async function loadShared(engine, base = '') {
  if (engine.shared) return engine.shared;
  const [noise, leaf, bark, kit, rc, rn] = await Promise.all([
    loadTexture(base + 'assets/noise.png', { repeat: true }),
    loadTexture(base + 'assets/plants/leaves.webp', { srgb: true, aniso: 2 }),
    loadArray(['spruce', 'pine', 'birch', 'oak'].map((k) => base + 'assets/plants/bark_' + k + '.webp'), 512, { srgb: true }),
    fetch(base + 'assets/props/props.json').then((r) => r.json()),
    loadArray(['rock_a', 'rock_b', 'rock_c', 'log', 'stump'].map((k) => base + 'assets/props/' + k + '_c.webp'), 512, { srgb: true }),
    loadArray(['rock_a', 'rock_b', 'rock_c', 'log', 'stump'].map((k) => base + 'assets/props/' + k + '_n.webp'), 512)
  ]);
  readNoise(noise.image);
  return (engine.shared = { noise, leaf, bark, kit, rc, rn });
}

export class World {
  static async load(engine, seasonId, seed, base = '') {
    const sh = await loadShared(engine, base);
    const ground = await loadGround(base + 'assets/ground/', seasonId, engine.qName === 'high' ? 4 : 2);
    return new World(engine, seasonId, seed, sh, ground);
  }

  constructor(engine, seasonId, seed, sh, ground) {
    const E = this.E = engine, S = this.S = SEASONS[seasonId];
    this.seed = seed; this.ground = ground; this.land = new Land(seed);
    if (!engine.sky) { engine.sky = new Sky(E.r, E.U, sh.noise, E.qName === 'low'); E.scene.add(engine.sky.dome); }
    this.sky = engine.sky;
    this.terrain = new Terrain(E.scene, E.U, seed, ground, this.land);
    this.terrain.viewDist = E.q.view;
    const T = this.terrain.TU;
    T.uTintGrass.value.fromArray(S.grass); T.uTintDry.value.fromArray(S.dry); T.uTintForest.value.fromArray(S.forest); T.uCanopy.value.fromArray(S.canopy); T.uBlade0.value.fromArray(S.blade); T.uBlade1.value.fromArray(S.bladeTip); T.uTufts.value = S.snow ? 0 : 1;
    T.uSnowP.value.set(S.snowLine, S.snow, S.wet, S.litter);
    this.water = new Water(E.scene, E.U, this.terrain, S.snow > 0); const tile = this.terrain.onTile; this.terrain.onTile = (t) => { tile(t); E.fresh.push(t.mesh); };
    this.plants = new Plants(E, this.terrain, S, sh); this.plants.onChunk = (c) => { if (c.mesh) E.fresh.push(c.mesh); };
    this.rocks = new Rocks(E, this.plants, sh.kit, sh.rc, sh.rn, S);
    this.grass = new Grass(E, this.terrain, this.land, S);
    this.weather = new Weather(seasonId); this.bolt = new Bolt(E); this.a0 = [new THREE.Vector3(), new THREE.Vector3()]; this.lit = 0;
    this.weather.onBolt = () => { if (this.eye) { const s = this.bolt.strike(this.eye, this.origin, (x, z) => this.land.height(x, z)); if (this.onThunder) this.onThunder(s); } };
    this.fall = new Fall(E, E.qName === 'low' ? 3300 : 7000);
    this.origin = { x: 0, z: 0 }; this.hour = S.startHour; this.day = 1; this.speed = 30; // game seconds per second
    this.time = 0; this.farShadow = 0; this.shC = new THREE.Vector3(1e9, 0, 0);
    E.C.uSat.value = S.sat; E.C.uGrade.value.fromArray(S.grade); E.C.uCool.value.fromArray(S.cool); E.C.uWarm.value.fromArray(S.warm); E.C.uPunch.value = S.punch; E.U.uRoof.value.fromArray(S.roof);
    this.expo = 0; this.shade = this.shadeTo = 0; this.rel = new THREE.Vector3(); this.dir = new THREE.Vector3();
    this.focus = null; // point a scope is looking at
    this.cs = [Math.random(), Math.random()]; // where the shadows of the clouds are
    this.mist = 0; this.mistBase = 0; this.mistT = 0; this.mistAt = null;
  }

  setOrigin(x, z, force) {
    const ox = Math.round(x / GRID) * GRID, oz = Math.round(z / GRID) * GRID;
    if (!force && ox === this.origin.x && oz === this.origin.z) return false;
    this.origin = { x: ox, z: oz };
    this.terrain.setOrigin(this.origin); this.plants.setOrigin(); this.grass.setOrigin();
    const wrap = (v, n) => ((v % n) + n) % n; this.E.U.uOrg.value.set(wrap(ox, 20000), wrap(oz, 20000)); // every pattern on the ground repeats a whole number of times in 20 km
    const R = this.terrain.TU.uRepeat.value; R.z = wrap(ox * R.x, 1); R.w = wrap(oz * R.x, 1);
    if (this.onOrigin) this.onOrigin(this.origin);
    return true;
  }

  get night() { return Sky.dark(this.hour, (this.S.noonEl * Math.PI) / 180, this.S.dayLen); }
  temperature() { const t = this.S.temp, k = Math.max(0, Math.sin(((this.hour - 8) / 24) * Math.PI * 2)); return t[0] + (t[1] - t[0]) * k - this.weather.now.cover * 2 - (this.weather.now.snow > 0.15 && !this.S.snow ? Math.max(0, t[0] + (t[1] - t[0]) * k - 3) : 0); }
  // what one stands on: in winter the lakes are frozen and carry
  heightAt(x, z) { const h = this.terrain.heightAt(x, z); return h < ICE && this.S.snow ? ICE : h; }
  snowAt(x, z) { const S = this.S; if (S.snow) return 1; const h = this.heightAt(x, z); if (h < S.snowLine - 235) return 0; return snowAt(S, x, z, h, (h - this.heightAt(x + 0.6, z)) / 0.6, (h - this.heightAt(x, z + 0.6)) / 0.6); }

  // advance clock, weather and light
  tick(dt, blind) {
    this.time += dt;
    this.hour += (dt * this.speed) / 3600; if (this.hour >= 24) { this.hour -= 24; this.day++; }
    const w = this.weather; w.update(dt, this.hour); if (blind) return; // time goes on, the light on the screen belongs to the shop
    const U = this.E.U, n = w.now;
    U.uTime.value = this.time % 3600; U.uWind.value.set(w.wx, w.wz, Math.min(1.25, w.speed / 8), w.gust);
    const above = (this.eye ? this.eye.y : 0) - this.mistBase; this.mist = n.mist * 1e-3 * Math.exp(above > 0 ? -above / 16 : above / 45); U.uFog.value.set(n.haze * 1e-5, Math.max(0.1, 1 - n.fog), n.mist * 1e-3, this.mistBase);
    // by moonlight the eye sees little colour
    const nk = Math.min(1, Math.max(0, (-this.sky.sunDir.y - 0.015) / 0.10)), G = this.E.C.uGrade.value, g = this.S.grade; this.E.C.uSat.value = this.S.sat + (0.40 - this.S.sat) * nk; G.set(g[0] + (0.88 - g[0]) * nk, g[1] + (0.98 - g[1]) * nk, g[2] + (1.13 - g[2]) * nk);
    // rays of the sun show in damp air, under trees and when it stands low; hardly at all on a clear noon
    const sy = this.sky.sunDir.y, low = 1 - Math.min(1, Math.max(0, (sy - 0.06) / 0.55)); this.E.rays = U.uThermal.value > 0.5 ? 0 : (0.008 + 0.020 * low + 0.040 * n.fog + 0.020 * this.shade) * Math.min(1, Math.max(0, (sy + 0.01) / 0.05)) * (this.zoom > 1.5 ? 0.35 : 1);
    // shadows of clouds wander over the land under a broken sky
    const br = Math.min(1, n.cover / 0.30) * (1 - Math.min(1, Math.max(0, (n.cover - 0.45) / 0.22))); this.cs[0] = (this.cs[0] + w.wx * w.speed * dt * 0.0011 * 2.2) % 1; this.cs[1] = (this.cs[1] + w.wz * w.speed * dt * 0.0011 * 2.2) % 1; U.uCs.value.set(this.cs[0], this.cs[1], 0.62 * br * Math.min(1, Math.max(0, sy * 6)), 0.60 - 0.22 * n.cover);
    this.water.WU.uRain.value = n.rain;
    this.sky.domeU.uDrift.value.x += w.wx * w.speed * dt * 0.00006; this.sky.domeU.uDrift.value.y += w.wz * w.speed * dt * 0.00006;
    const A = U.uAmbUp.value, B = U.uAmbSide.value; if (this.lit) { A.copy(this.a0[0]); B.copy(this.a0[1]); }
    this.sky.update(this.hour, (this.S.noonEl * Math.PI) / 180, this.S.dayLen, n, this.S.ground);
    // lightning lights up land and clouds alike
    this.lit = this.bolt.update(dt); if (this.lit > 0.004) { this.a0[0].copy(A); this.a0[1].copy(B); const f = this.lit * 6.5 / Math.max(this.expo, 0.05); A.x += f * 0.82; A.y += f * 0.92; A.z += f * 1.15; B.x += f * 0.82; B.y += f * 0.92; B.z += f * 1.15; } else this.lit = 0;
    n.dx = w.wx; n.dz = w.wz; this.sky.clouds.tick(dt, U.uSun.value, n);
    const goal = this.sky.targetExposure * (1 + 0.80 * this.shade); this.expo = this.expo ? this.expo + (goal - this.expo) * Math.min(1, dt * 1.4) : goal;
    this.E.C.uExp.value = this.expo;
    const wet = this.S.wet + n.rain * 0.7; this.terrain.TU.uSnowP.value.z += (wet - this.terrain.TU.uSnowP.value.z) * Math.min(1, dt * 0.05);
  }

  // eye: world coordinates; the camera already holds its rotation and field of view
  update(eye, dt, zoom = 1, budget = 4) {
    if (Math.abs(eye.x - this.origin.x) > GRID * 0.75 || Math.abs(eye.z - this.origin.z) > GRID * 0.75) this.setOrigin(eye.x, eye.z);
    const cam = this.E.cam; cam.position.set(eye.x - this.origin.x, eye.y, eye.z - this.origin.z); cam.updateMatrixWorld();
    this.eye = eye; this.zoom = zoom; this.settleMist(eye, dt);
    if (dt > 0.002) { const mv = Math.hypot(eye.x - (this.ex ?? eye.x), eye.z - (this.ez ?? eye.z)) / dt, U = this.E.U; this.ex = eye.x; this.ez = eye.z; U.uCalm.value += ((mv > 12 ? 0 : Math.min(1, Math.max(0, (mv - 0.3) / 1.4))) - U.uCalm.value) * Math.min(1, dt * 5); } // how fast the hunter walks
    // under the trees the eye opens up a little
    this.shT = (this.shT || 0) - dt; if (this.shT <= 0) { this.shT = 0.6; const h = this.land.height(eye.x, eye.z); let n = 0; this.plants.near(eye.x, eye.z, 13, (T, k, dx, dz) => { if (T[k + 5] !== 7) n += 1 - 0.05 * Math.hypot(dx, dz); }); this.shadeTo = Math.min(1, Math.max(0, this.land.forest(eye.x, eye.z, h, 0.1) * 1.4 - 0.4) * 0.6 + n * 0.10) * (this.S.snow ? 0.35 : 1) * (1 - this.night); }
    this.shade += (this.shadeTo - this.shade) * Math.min(1, dt * 1.2);
    this.terrain.update(eye, cam, zoom, budget);
    this.plants.update(eye, cam, zoom, this.focus && zoom > 1.5 ? this.focus : null, budget > 10);
    this.rocks.update(eye, cam, zoom, budget > 10);
    this.grass.update(eye, cam, zoom, budget + 1);
    this.fall.update(dt, this.weather, this.S.id === 'autumn', zoom);
  }

  // mist lies as high as the lower ground around the hunter; from a hill one looks down on it
  settleMist(eye, dt) {
    this.mistT -= dt; const M = this.mistAt, jump = !M || Math.hypot(M.x - eye.x, M.z - eye.z) > 260;
    if (this.mistT <= 0 || jump) { this.mistT = 1.5; const h = []; for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 40 + i * 22; h.push(Math.max(0, this.land.height(eye.x + Math.sin(a) * r, eye.z + Math.cos(a) * r))); } h.sort((p, q) => p - q); let s = 0; for (let i = 0; i < 7; i++) s += h[i] / 7; this.mistGoal = s; this.mistAt = { x: eye.x, z: eye.z }; if (jump) this.mistBase = s; }
    this.mistBase += (this.mistGoal - this.mistBase) * Math.min(1, dt * 0.25);
  }

  render(opts = {}) {
    const E = this.E, cam = E.cam, z = this.zoom || 1;
    const c = this.focus && z > 1.5 ? this.focus : cam.position;
    const near = z > 1.5 ? 26 : 26, far = z > 1.5 ? 130 : 150;
    this.farShadow -= 1;
    const moved = this.shC.distanceToSquared(c) > 64;
    const upd = this.farShadow <= 0 || moved; if (upd) { this.farShadow = 24 * (1 + E.lean); this.shC.copy(c); }
    const any = this.water.update(this.terrain.frustum, cam.position);
    E.render({ shadow: { center: c, near, far, updateFar: upd }, water: any && !this.S.snow && z < 1.5, beforeMain: () => this.water.bind(E), ...opts });
  }

  // how much of what the player will see first is there (0..1)
  ready() {
    const T = this.terrain; if (!T.eye) return 0;
    const q = T.queue.length + T.busy, p = this.plants.pending(900), g = this.grass.left || 0;
    this.most = Math.max(this.most || 1, q + g);
    return (q === 0 && g === 0) ? 1 : Math.min(0.99, 1 - (q + g) / (this.most + 1)) * (p ? 0.98 : 1);
  }

  dispose() {
    this.grass.dispose(); this.rocks.dispose(); this.plants.dispose(); this.fall.dispose(); this.bolt.dispose();
    this.E.scene.remove(this.water.group); this.water.geo.dispose(); this.water.mat?.dispose(); this.E.fresh.length = 0;
    this.terrain.dispose(); this.ground.albedo.dispose(); this.ground.normal.dispose();
  }
}
