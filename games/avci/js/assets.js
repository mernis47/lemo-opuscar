// Loading pictures into textures.
import * as THREE from '../lib/three.module.js';

export const progress = { done: 0, total: 0, on: null };
const tick = () => { progress.done++; progress.on && progress.on(); };

export function image(url) {
  progress.total++;
  return new Promise((ok, no) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { tick(); ok(im); };
    im.onerror = () => no(new Error('Yüklenemedi: ' + url));
    im.src = url;
  });
}

// the tileable noise picture as numbers (same lookup as the shaders)
export const noiseData = { n: 256, d: null };
export function readNoise(im) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0); noiseData.d = g.getImageData(0, 0, 256, 256).data;
}
export function noiseAt(u, v, ch) {
  const d = noiseData.d; if (!d) return 0.5;
  const x = (u - Math.floor(u)) * 256 - 0.5, y = (v - Math.floor(v)) * 256 - 0.5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const q = (a, b) => d[(((b & 255) << 8) + (a & 255)) * 4 + ch];
  return ((q(i, j) * (1 - fx) + q(i + 1, j) * fx) * (1 - fy) + (q(i, j + 1) * (1 - fx) + q(i + 1, j + 1) * fx) * fy) / 255;
}

// shapes and sounds travel as base64 text inside JSON, which every host serves
export const bytes = (s) => { const t = atob(s), n = t.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = t.charCodeAt(i); return u.buffer; };

export async function buffer(url) {
  progress.total++;
  const r = await fetch(url);
  if (!r.ok) throw new Error('Yüklenemedi: ' + url);
  const b = bytes(await r.json());
  tick();
  return b;
}

export async function loadTexture(url, o = {}) {
  const t = new THREE.Texture(await image(url));
  t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = o.mip !== false;
  t.minFilter = o.mip === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = o.aniso || 1;
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

export async function loadArray(urls, size, o = {}) {
  const ims = await Promise.all(urls.map(image));
  const data = new Uint8Array(size * size * 4 * urls.length);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  ims.forEach((im, i) => {
    g.clearRect(0, 0, size, size); g.drawImage(im, 0, 0, size, size);
    data.set(g.getImageData(0, 0, size, size).data, i * size * size * 4);
  });
  const t = new THREE.DataArrayTexture(data, size, size, urls.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = o.aniso || 4; t.needsUpdate = true;
  return t;
}

// the middle brightness (linear) of every picture in the pile
function middles(t) { const { data, width: n, depth } = t.image, lin = (v) => Math.pow(v / 255, 2.2), out = []; for (let k = 0; k < depth; k++) { let s = 0, c = 0; for (let i = k * n * n * 4, e = i + n * n * 4; i < e; i += 4 * 37) { s += 0.3 * lin(data[i]) + 0.59 * lin(data[i + 1]) + 0.11 * lin(data[i + 2]); c++; } out.push(Math.max(0.01, s / c)); } return out; }

export async function loadGround(base, season, aniso = 4) {
  const L = ['meadow', 'dry', season === 'autumn' ? 'leaves' : 'forest', 'soil', 'rock', 'pebbles', 'snow'];
  const [albedo, normal] = await Promise.all([
    loadArray(L.map((k) => base + k + '_c.webp'), 1024, { srgb: true, aniso }),
    loadArray(L.map((k) => base + k + '_n.webp'), 512, { aniso })
  ]);
  albedo.mean = middles(albedo); return { albedo, normal };
}
