// How ligands split the five d orbitals: the angular overlap model.
// Each ligand raises a d orbital by e_sigma x (how directly it points at the ligand)^2, plus an e_pi part for sideways overlap.
// Energies are in units of e_sigma at the normal bond length; the free metal's d level is 0.
// Scene axes: y is up. Chemistry's z is up, so chemistry (x, y, z) = scene (Z, X, Y).
const S = Math.sqrt
export const toScene = ([x, y, z]) => [y, z, x]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const axis = { x: [0, 0, 1], y: [1, 0, 0], z: [0, 1, 0] }
const tensor = f => [0, 1, 2].map(i => [0, 1, 2].map(j => f(i, j)))
const pair = (a, b) => tensor((i, j) => (a[i] * b[j] + b[i] * a[j]) / S(2))
export const D = [
  { name: 'dz²', Q: tensor((i, j) => S(1.5) * (axis.z[i] * axis.z[j] - (i === j ? 1 / 3 : 0))) },
  { name: 'dx²−y²', Q: tensor((i, j) => (axis.x[i] * axis.x[j] - axis.y[i] * axis.y[j]) / S(2)) },
  { name: 'dxy', Q: pair(axis.x, axis.y) },
  { name: 'dxz', Q: pair(axis.x, axis.z) },
  { name: 'dyz', Q: pair(axis.y, axis.z) },
]
// sigma: 1 when a dz2-like lobe points straight at n. pi: a vector across the bond.
export function reach(Q, n) {
  const Qn = Q.map(r => dot(r, n)), c = dot(Qn, n)
  return { s: S(1.5) * c, p: Qn.map((x, i) => S(2) * (x - c * n[i])) }
}

export const LIGANDS = {
  sigma: { label: 'Sigma only', eg: 'NH₃', epi: 0 },
  donor: { label: 'Pi donor', eg: 'Cl⁻', epi: 0.15 },
  acceptor: { label: 'Pi acceptor', eg: 'CO', epi: -0.2 },
}
// Strength against distance (1 = normal bond length): r^-5, faded to nothing as the bond breaks.
export const LOOSE = 1.55
export function strength(r) { const f = Math.min(1, Math.max(0, (1.75 - r) / 0.35)); return Math.max(r, 0.88) ** -5 * f * f * (3 - 2 * f) }

function jacobi(A) { // eigenvalues and eigenvectors of a small symmetric matrix
  const n = A.length, V = A.map((_, i) => A.map((_, j) => +(i === j))); A = A.map(r => [...r])
  for (let sweep = 0; sweep < 40; sweep++) {
    let off = 0
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      off += A[p][q] ** 2; if (Math.abs(A[p][q]) < 1e-14) continue
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + S(th * th + 1)), c = 1 / S(t * t + 1), s = t * c
      for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b }
      for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b }
      for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b }
    }
    if (off < 1e-24) break
  }
  return A.map((_, i) => ({ E: A[i][i], c: V.map(r => r[i]) })).sort((a, b) => a.E - b.E)
}

export const SAME = 0.03 // levels closer than this count as equal
// ligands: [{ n: unit direction, r: distance in bond lengths, epi: optional }]. Returns five levels, lowest first.
export function levels(ligands, epi = 0) {
  const H = D.map(() => D.map(() => 0))
  for (const { n, r, epi: own = epi } of ligands) { // a typed compound can mix ligands, each with its own pi part
    const k = strength(r); if (!k) continue
    const f = D.map(d => reach(d.Q, n))
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) H[i][j] += k * (f[i].s * f[j].s + own * dot(f[i].p, f[j].p))
  }
  const ev = jacobi(H), out = []
  // Equal levels can be mixed freely, so show the familiar orbitals wherever that's allowed.
  for (let a = 0; a < 5;) {
    let b = a + 1; while (b < 5 && ev[b].E - ev[b - 1].E < 1e-6) b++
    const span = ev.slice(a, b), got = []
    const proj = D.map((_, i) => { const v = D.map((_, k) => span.reduce((s, e) => s + e.c[i] * e.c[k], 0)); return { i, v, w: v[i] } }).sort((x, y) => y.w - x.w || x.i - y.i)
    for (const { v } of proj) {
      if (got.length === span.length) break
      const u = [...v]; for (const g of got) { const d = g.reduce((s, x, k) => s + x * u[k], 0); g.forEach((x, k) => { u[k] -= d * x }) }
      const l = Math.hypot(...u); if (l > 0.05) got.push(u.map(x => x / l))
    }
    got.forEach((c, k) => out.push({ E: span[k].E, c })); a = b
  }
  return out.map(({ E, c }) => {
    const top = c.reduce((m, x, i) => (Math.abs(x) > Math.abs(c[m]) ? i : m), 0), sg = c[top] < 0 ? -1 : 1
    return { E, c: c.map(x => x * sg), name: D[top].name, pure: c[top] ** 2, Q: tensor((i, j) => D.reduce((s, d, k) => s + sg * c[k] * d.Q[i][j], 0)) }
  })
}

// Put n electrons in. Low spin: pairing always wins over climbing. High spin: every orbital gets one first.
export function fill(E, n, spin) {
  const occ = E.map(() => 0)
  if (spin === 'high') { for (let k = 0; k < n; k++) occ[k % 5]++; }
  else for (let a = 0; a < 5 && n > 0;) {
    let b = a + 1; while (b < 5 && E[b] - E[a] < SAME) b++
    const take = Math.min(n, 2 * (b - a)); for (let k = 0; k < take; k++) occ[a + k % (b - a)]++
    n -= take; a = b
  }
  return { occ, unpaired: occ.filter(x => x === 1).length }
}

const c3 = [0, 120, 240].map(d => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180), 0]), t = 1 / S(3)
const raw = {
  octahedral: ['Octahedral', [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], 'dz² and dx²−y² point straight at the ligands and rise. The other three point between them and stay low.'],
  squarePyramid: ['Square pyramidal', [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]], 'An octahedron with one ligand gone. dz² has lost half its push, so it drops.'],
  squarePlanar: ['Square planar', [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], 'dx²−y² points at all four ligands and sits far above the rest. That big gap is why d⁸ metals like this shape. In real complexes dz² sits even lower than here.'],
  tetrahedral: ['Tetrahedral', [[t, t, t], [-t, -t, t], [t, -t, -t], [-t, t, -t]], 'No d orbital points straight at a ligand, so the split is upside down and only 4/9 as big as octahedral. That’s why these are nearly always high spin.'],
  trigonalBipyramid: ['Trigonal bipyramidal', [...c3, [0, 0, 1], [0, 0, -1]], 'dz² meets the two ligands on the axis and rises most. dxy and dx²−y² share the three around the middle.'],
  trigonalPlanar: ['Trigonal planar', c3, 'All three ligands lie flat, so dxy and dx²−y² rise most.'],
  linear: ['Linear', [[0, 0, 1], [0, 0, -1]], 'Only dz² points at the ligands, so only dz² rises.'],
}
export const SHAPES = Object.fromEntries(Object.entries(raw).map(([k, [name, dirs, why]]) => [k, { name, why, dirs: dirs.map(toScene) }]))

const angles = dirs => { const a = []; dirs.forEach((p, i) => dirs.slice(i + 1).forEach(q => a.push(Math.acos(Math.max(-1, Math.min(1, dot(p, q)))) * 180 / Math.PI))); return a.sort((x, y) => x - y) }
// Name a set of directions by comparing all its bond angles with each ideal shape's.
export function nameShape(dirs) {
  const n = dirs.length
  if (n < 2) return { key: null, title: n ? 'One ligand' : 'Bare metal', off: 0 }
  const mine = angles(dirs)
  const fit = Object.entries(SHAPES).filter(([, s]) => s.dirs.length === n).map(([key, s]) => { const a = angles(s.dirs); return { key, name: s.name, off: S(a.reduce((t, x, i) => t + (x - mine[i]) ** 2, 0) / a.length) } }).sort((a, b) => a.off - b.off)
  const [a, b] = fit
  if (a.off < 4) return { key: a.key, title: a.name, off: a.off }
  if (a.off < 13) return { key: a.key, title: `Distorted ${a.name.toLowerCase()}`, off: a.off }
  if (b && a.off + b.off < 1.35 * S(angles(SHAPES[a.key].dirs).reduce((t, x, i) => t + (x - angles(SHAPES[b.key].dirs)[i]) ** 2, 0) / mine.length)) return { key: null, title: `Between ${a.name.toLowerCase()} and ${b.name.toLowerCase()}`, off: a.off }
  return { key: null, title: `Irregular, ${n} ligands`, off: a.off }
}
