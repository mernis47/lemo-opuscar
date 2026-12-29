// Builds ground tiles and plant positions away from the main thread.
import { Land } from './land.js';
import { buildTile, buildPlants } from './tile-build.js';

let land = null;
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') { land = new Land(m.seed); self.postMessage({ type: 'ready' }); return; }
  if (m.type === 'tile') {
    const r = buildTile(land, m.x, m.z, m.size, m.n);
    self.postMessage({ type: 'tile', id: m.id, ...r }, [r.verts.buffer, r.tex.buffer]);
  } else if (m.type === 'plants') {
    const r = buildPlants(land, m.x, m.z, m.size, m.opt);
    self.postMessage({ type: 'plants', id: m.id, ...r }, [r.trees.buffer, r.props.buffer]);
  }
};
