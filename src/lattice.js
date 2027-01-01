// Crystal structures as hard spheres that just touch. Lengths in units of the cell edge a. No drawing here.
const cube = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], FCC = [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]]
const plus = (p, d) => p.map((x, i) => (x + d[i]) % 1)
// basis: atoms in one cell as fractions of its edges, el: 0 or 1 for the two elements. radii: Shannon ionic radii in angstrom.
export const CRYSTALS = {
  sc: { name: 'Simple cubic', cell: cube, basis: [{ f: [0, 0, 0], el: 0 }], edge: 'a = 2r', why: 'Atoms only at the corners. It wastes so much space that polonium is the only element that does it at everyday conditions.' },
  bcc: { name: 'Body-centered cubic', cell: cube, basis: [{ f: [0, 0, 0], el: 0 }, { f: [.5, .5, .5], el: 0 }], edge: 'a = 2.31r', why: 'One more atom in the middle. Atoms touch along the diagonal through the cube, not along the edges. Iron, sodium and tungsten do this.' },
  fcc: { name: 'Face-centered cubic', cell: cube, basis: FCC.map(f => ({ f, el: 0 })), edge: 'a = 2.83r', layers: { n: [1, 1, 1], count: 3 }, why: 'An atom in the middle of every face. Atoms touch along the face diagonals, as tightly as equal spheres can pack. Copper, gold and aluminum do this.' },
  hcp: { name: 'Hexagonal close-packed', cell: [[1, 0, 0], [-.5, Math.sqrt(3) / 2, 0], [0, 0, Math.sqrt(8 / 3)]], basis: [{ f: [0, 0, 0], el: 0 }, { f: [1 / 3, 2 / 3, .5], el: 0 }], edge: 'a = 2r, c = 1.63a', layers: { n: [0, 0, 1], count: 2 }, why: 'As tight as face-centered cubic, but the layers repeat every second one instead of every third. Magnesium and titanium do this.' },
  diamond: { name: 'Diamond', cell: cube, basis: [...FCC.map(f => ({ f, el: 0 })), ...FCC.map(f => ({ f: plus(f, [.25, .25, .25]), el: 0 }))], edge: 'a = 4.62r', why: 'Each atom holds four others at the corners of a tetrahedron. Mostly empty space, yet very hard, because the bonds are strong. Carbon and silicon do this.' },
  nacl: { name: 'Sodium chloride', cell: cube, basis: [...FCC.map(f => ({ f: plus(f, [.5, 0, 0]), el: 0 })), ...FCC.map(f => ({ f, el: 1 }))], ions: ['Na⁺', 'Cl⁻'], radii: [1.02, 1.81], why: 'Chloride ions sit like the atoms in face-centered cubic. Sodium ions fill every gap that has six chlorides around it.' },
  cscl: { name: 'Cesium chloride', cell: cube, basis: [{ f: [.5, .5, .5], el: 0 }, { f: [0, 0, 0], el: 1 }], ions: ['Cs⁺', 'Cl⁻'], radii: [1.74, 1.81], why: 'Cesium is almost as big as chloride, so eight chlorides fit around it. It looks body-centered but isn’t: the middle ion is a different element.' },
  zns: { name: 'Zinc blende', cell: cube, basis: [...FCC.map(f => ({ f: plus(f, [.25, .25, .25]), el: 0 })), ...FCC.map(f => ({ f, el: 1 }))], ions: ['Zn²⁺', 'S²⁻'], radii: [0.60, 1.84], why: 'Zinc is small, so it sits between just four sulfides. It fills half of the gaps like that. Take away the difference between the two and you have diamond.' },
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = p => Math.hypot(...p)
export const place = (cell, f) => [0, 1, 2].map(k => f[0] * cell[0][k] + f[1] * cell[1][k] + f[2] * cell[2][k])

// Nearest neighbors of one atom in the endless crystal: [{ to: vector from the atom, el }]
export function neighbors(c, atom) {
  const all = []
  for (const b of c.basis) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) {
    const to = place(c.cell, [b.f[0] - atom.f[0] + i, b.f[1] - atom.f[1] + j, b.f[2] - atom.f[2] + k]), r = len(to); if (r > 1e-6) all.push({ to, r, el: b.el })
  }
  const least = Math.min(...all.map(a => a.r)); return all.filter(a => a.r < least * 1.001)
}
// Everything the page says about a structure, worked out from the positions.
export function facts(key) {
  const c = CRYSTALS[key], near = c.basis.map(b => neighbors(c, b)), d = near[0][0].r, sum = c.radii ? c.radii[0] + c.radii[1] : 2
  const r = (c.radii || [1, 1]).map(x => x * d / sum), volume = Math.abs(dot(c.cell[0], cross(c.cell[1], c.cell[2])))
  const packing = c.basis.reduce((s, b) => s + 4 / 3 * Math.PI * r[b.el] ** 3, 0) / volume
  return { d, r, volume, packing, count: c.basis.length, per: [0, 1].map(e => c.basis.filter(b => b.el === e).length), touch: near.map(n => n.length), ratio: c.radii ? c.radii[0] / c.radii[1] : null }
}
// The six walls of a block of n x n x n cells: { n: unit normal pointing in, d } with dot(n, p) + d >= 0 inside.
export function walls(c, n) {
  return [0, 1, 2].flatMap(k => {
    let u = cross(c.cell[(k + 1) % 3], c.cell[(k + 2) % 3]); u = u.map(x => x / len(u)); const h = dot(u, c.cell[k]); if (h < 0) u = u.map(x => -x)
    return [{ n: u, d: 0 }, { n: u.map(x => -x), d: Math.abs(h) * n }]
  })
}
// Atoms of a block. cut: also those outside whose edge reaches in, needed when spheres are sliced at the walls.
export function block(key, n, cut = false) {
  const c = CRYSTALS[key], f = facts(key), W = walls(c, n), out = []
  for (const b of c.basis) for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) for (let k = -1; k <= n; k++) {
    const g = [b.f[0] + i, b.f[1] + j, b.f[2] + k], pos = place(c.cell, g), slack = cut ? f.r[b.el] - 1e-6 : 1e-6
    if (W.every(w => dot(w.n, pos) + w.d > -slack)) out.push({ f: g, pos, el: b.el, layer: c.layers ? layerOf(c, pos, f.d) : 0 })
  }
  return out
}
// Close-packed layers sit sqrt(2/3) of an atom's width apart. 0, 1, 2 = A, B, C.
function layerOf(c, pos, d) { const n = c.layers.n, h = dot(pos, n) / len(n) / (d * Math.sqrt(2 / 3)); return ((Math.round(h) % c.layers.count) + c.layers.count) % c.layers.count }
// How one cell is shared out, in words for the cubic ones: corners 1/8, edges 1/4, faces 1/2, inside 1.
export function shares(key) {
  const c = CRYSTALS[key]; if (key === 'hcp') return null
  return [0, 1].map(el => {
    const n = [0, 0, 0, 0]; for (const a of block(key, 1)) if (a.el === el) n[a.f.filter(x => Math.abs(x) < 1e-6 || Math.abs(x - 1) < 1e-6).length]++
    return [['corner', 3, 8], ['edge', 2, 4], ['face', 1, 2], ['inside', 0, 1]].filter(([, i]) => n[i]).map(([where, i, part]) => ({ where, n: n[i], part }))
  }).filter(x => x.length)
}
