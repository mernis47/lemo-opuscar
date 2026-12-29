// Joint places measured on the shaped mesh, turned into what the rig needs.
export function rigDef(sp, hide) {
  const j = hide.j, a = (k) => { const [l, r] = j[k]; return [(Math.abs(l[0]) + Math.abs(r[0])) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2]; };
  return { ...sp, j, sides: true, belly: sp.belly || hide.head.size[0] * 0.44, frontZ: a('sh')[2] - a('ff')[2] + (sp.frontOff ?? -0.06) * sp.h, hindZ: a('hp')[2] - a('hf')[2] + (sp.hindOff ?? -0.12) * sp.h };
}
