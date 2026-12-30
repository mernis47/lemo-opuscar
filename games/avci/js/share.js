// One material serves all bodies of a kind: the values of a body are handed over right before it is drawn.
// A material of its own for each body would have to be set up in the very picture in which a herd comes into view, and the phone would stop for a moment.
const KITS = new WeakMap();
export const shared = (engine, name, make) => { let k = KITS.get(engine); if (!k) KITS.set(engine, (k = new Map())); const key = name + (engine.q.msaa > 0 ? '1' : '0'); let m = k.get(key); if (!m) k.set(key, (m = make())); return m; };
// u: the values that belong to this body alone
export const wear = (mesh, mat, u) => { mesh.material = mat; mesh.onBeforeRender = () => { const U = mat.uniforms; for (const k in u) U[k] = u[k]; mat.uniformsNeedUpdate = true; }; return mesh; };
