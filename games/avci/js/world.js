// The living land: ground, sky, water, forests, grass, weather and time of day.
import * as THREE from '../lib/three.module.js';
import { Sky } from './sky.js';
import { Terrain } from './terrain.js';
import { Land } from './land.js';
import { Water } from './water.js';
import { Plants } from './plants.js';
import { Rocks } from './rocks.js';
import { Grass } from './grass.js';
import { SEASONS } from './seasons.js';
import { Weather, Fall } from './weather.js';
import { loadGround, loadTexture, loadArray, readNoise } from './assets.js';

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
  engine.C.tNoise.value = noise;
  return (engine.shared = { noise, leaf, bark, kit, rc, rn });
}

export class World {
  static async load(engine, seasonId, seed, base = '') {
    const sh = await loadShared(engine, base);
    const ground = await loadGround(base + 'assets/ground/', seasonId);
    return new World(engine, seasonId, seed, sh, ground);
  }

  constructor(engine, seasonId, seed, sh, ground) {
    const E = this.E = engine, S = this.S = SEASONS[seasonId];
    this.seed = seed; this.ground = ground; this.land = new Land(seed);
    if (!engine.sky) { engine.sky = new Sky(E.r, E.U, sh.noise); E.scene.add(engine.sky.dome); }
    this.sky = engine.sky;
    this.terrain = new Terrain(E.scene, E.U, seed, ground, this.land);
    this.terrain.viewDist = E.q.view;
    const T = this.terrain.TU;
    T.uTintGrass.value.fromArray(S.grass); T.uTintDry.value.fromArray(S.dry); T.uTintForest.value.fromArray(S.forest); T.uCanopy.value.fromArray(S.canopy); T.uBlade0.value.fromArray(S.blade); T.uBlade1.value.fromArray(S.bladeTip); T.uTufts.value = S.snow ? 0 : 1;
    T.uSnowP.value.set(S.snowLine, S.snow, S.wet, S.litter);
    this.water = new Water(E.scene, E.U, this.terrain, S.snow > 0);
    this.plants = new Plants(E, this.terrain, S, sh);
    this.rocks = new Rocks(E, this.plants, sh.kit, sh.rc, sh.rn, S);
    this.grass = new Grass(E, this.terrain, this.land, S);
    this.weather = new Weather(seasonId);
    this.fall = new Fall(E, E.qName === 'low' ? 1600 : 3400);
    this.origin = { x: 0, z: 0 }; this.hour = S.startHour; this.day = 1; this.speed = 30; // game seconds per second
    this.time = 0; this.farShadow = 0; this.shC = new THREE.Vector3(1e9, 0, 0);
    E.C.uSat.value = S.sat; E.C.uGrade.value.fromArray(S.grade);
    this.expo = 0; this.shade = this.shadeTo = 0; this.rel = new THREE.Vector3(); this.dir = new THREE.Vector3();
    this.focus = null; // point a scope is looking at
  }

  setOrigin(x, z, force) {
    const ox = Math.round(x / GRID) * GRID, oz = Math.round(z / GRID) * GRID;
    if (!force && ox === this.origin.x && oz === this.origin.z) return false;
    this.origin = { x: ox, z: oz };
    this.terrain.setOrigin(this.origin); this.plants.setOrigin(); this.grass.setOrigin();
    this.E.U.uOrg.value.set(((ox % 4096) + 4096) % 4096, ((oz % 4096) + 4096) % 4096);
    if (this.onOrigin) this.onOrigin(this.origin);
    return true;
  }

  get night() { return this.sky.night; }
  temperature() { const t = this.S.temp, k = Math.max(0, Math.sin(((this.hour - 8) / 24) * Math.PI * 2)); return t[0] + (t[1] - t[0]) * k - this.weather.now.cover * 2; }
  heightAt(x, z) { return this.terrain.heightAt(x, z); }

  // advance clock, weather and light
  tick(dt) {
    this.time += dt;
    this.hour += (dt * this.speed) / 3600; if (this.hour >= 24) { this.hour -= 24; this.day++; }
    const w = this.weather; w.update(dt, this.hour);
    const U = this.E.U, n = w.now;
    U.uTime.value = this.time % 3600; U.uWind.value.set(w.wx, w.wz, Math.min(1.25, w.speed / 8), w.gust);
    U.uFog.value.set(n.haze * 1e-5, Math.max(0.1, 1 - n.fog), n.mist * 1e-3, 16);
    this.water.WU.uRain.value = n.rain;
    this.sky.domeU.uDrift.value.x += w.wx * w.speed * dt * 0.00006; this.sky.domeU.uDrift.value.y += w.wz * w.speed * dt * 0.00006;
    this.sky.update(this.hour, (this.S.noonEl * Math.PI) / 180, this.S.dayLen, n, this.S.ground);
    const goal = this.sky.targetExposure * (1 + 0.55 * this.shade); this.expo = this.expo ? this.expo + (goal - this.expo) * Math.min(1, dt * 1.4) : goal;
    this.E.C.uExp.value = this.expo; this.E.C.uTime.value = this.time % 97;
    const wet = this.S.wet + n.rain * 0.7; this.terrain.TU.uSnowP.value.z += (wet - this.terrain.TU.uSnowP.value.z) * Math.min(1, dt * 0.05);
  }

  // eye: world coordinates; the camera already holds its rotation and field of view
  update(eye, dt, zoom = 1, budget = 4) {
    if (Math.abs(eye.x - this.origin.x) > GRID * 0.75 || Math.abs(eye.z - this.origin.z) > GRID * 0.75) this.setOrigin(eye.x, eye.z);
    const cam = this.E.cam; cam.position.set(eye.x - this.origin.x, eye.y, eye.z - this.origin.z); cam.updateMatrixWorld();
    this.eye = eye; this.zoom = zoom;
    // under the trees the eye opens up a little
    this.shT = (this.shT || 0) - dt; if (this.shT <= 0) { this.shT = 0.6; const h = this.land.height(eye.x, eye.z); let n = 0; this.plants.near(eye.x, eye.z, 13, (T, k, dx, dz) => { if (T[k + 5] !== 7) n += 1 - 0.05 * Math.hypot(dx, dz); }); this.shadeTo = Math.min(1, Math.max(0, this.land.forest(eye.x, eye.z, h, 0.1) * 1.4 - 0.4) * 0.6 + n * 0.10) * (this.S.snow ? 0.35 : 1) * (1 - this.night); }
    this.shade += (this.shadeTo - this.shade) * Math.min(1, dt * 1.2);
    this.terrain.update(eye, cam, zoom, budget);
    this.plants.update(eye, cam, zoom, this.focus && zoom > 1.5 ? this.focus : null);
    this.rocks.update(eye, cam, zoom);
    this.grass.update(eye, cam, zoom, budget + 1);
    this.fall.update(dt, this.weather, this.S.id === 'autumn', zoom);
  }

  render(opts = {}) {
    const E = this.E, cam = E.cam, z = this.zoom || 1;
    const c = this.focus && z > 1.5 ? this.focus : cam.position;
    const near = z > 1.5 ? 26 : 26, far = z > 1.5 ? 130 : 150;
    this.farShadow -= 1;
    const moved = this.shC.distanceToSquared(c) > 64;
    const upd = this.farShadow <= 0 || moved; if (upd) { this.farShadow = 24; this.shC.copy(c); }
    const any = this.water.update(this.terrain.frustum);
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
    this.grass.dispose(); this.rocks.dispose(); this.plants.dispose(); this.fall.dispose();
    this.E.scene.remove(this.water.group); this.water.geo.dispose();
    this.terrain.dispose(); this.ground.albedo.dispose(); this.ground.normal.dispose();
  }
}
