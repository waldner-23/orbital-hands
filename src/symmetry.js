// Finds a molecule's symmetry elements from its atom positions, and names its point group. No drawing here.
const D = Math.PI / 180, cos = a => Math.cos(a * D), sin = a => Math.sin(a * D)
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = p => Math.hypot(...p), unit = p => { const l = len(p) || 1; return p.map(x => x / l) }
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const ring = (el, n, r, z = 0, from = 0) => Array.from({ length: n }, (_, i) => [el, r * cos(from + i * 360 / n), r * sin(from + i * 360 / n), z])
const both = list => [...list, ...list.map(([el, x, y, z]) => [el, -x, -y, -z])]
const T = 1.09 / Math.sqrt(3)

// Idealized shapes, lengths in angstrom, main axis along z.
export const MOLECULES = {
  water: { name: 'Water', formula: 'H₂O', atoms: [['O', 0, 0, 0], ['H', 0.96 * sin(52.25), 0, -0.96 * cos(52.25)], ['H', -0.96 * sin(52.25), 0, -0.96 * cos(52.25)]] },
  ammonia: { name: 'Ammonia', formula: 'NH₃', atoms: [['N', 0, 0, 0.38], ...ring('H', 3, 0.94)] },
  bf3: { name: 'Boron trifluoride', formula: 'BF₃', atoms: [['B', 0, 0, 0], ...ring('F', 3, 1.31)] },
  xef4: { name: 'Xenon tetrafluoride', formula: 'XeF₄', atoms: [['Xe', 0, 0, 0], ...ring('F', 4, 1.95)] },
  methane: { name: 'Methane', formula: 'CH₄', atoms: [['C', 0, 0, 0], ['H', T, T, T], ['H', -T, -T, T], ['H', -T, T, -T], ['H', T, -T, -T]] },
  sf6: { name: 'Sulfur hexafluoride', formula: 'SF₆', atoms: [['S', 0, 0, 0], ...ring('F', 4, 1.56), ['F', 0, 0, 1.56], ['F', 0, 0, -1.56]] },
  benzene: { name: 'Benzene', formula: 'C₆H₆', atoms: [...ring('C', 6, 1.39), ...ring('H', 6, 2.48)] },
  ethane: { name: 'Ethane, staggered', formula: 'C₂H₆', atoms: both([['C', 0, 0, 0.77], ...ring('H', 3, 1.02, 1.16)]) },
  allene: { name: 'Allene', formula: 'C₃H₄', atoms: [['C', 0, 0, 0], ['C', 0, 0, 1.31], ['C', 0, 0, -1.31], ['H', 0.93, 0, 1.87], ['H', -0.93, 0, 1.87], ['H', 0, 0.93, -1.87], ['H', 0, -0.93, -1.87]] },
  dce: { name: 'trans-Dichloroethene', formula: 'C₂H₂Cl₂', atoms: both([['C', 0, 0.665, 0], ['Cl', 1.48, 1.52, 0], ['H', -0.94, 1.2, 0]]) },
  peroxide: { name: 'Hydrogen peroxide', formula: 'H₂O₂', atoms: [['O', 0, 0.73, 0], ['O', 0, -0.73, 0], ['H', 0.95 * sin(56), 0.9, 0.95 * cos(56)], ['H', -0.95 * sin(56), -0.9, 0.95 * cos(56)]] },
  co2: { name: 'Carbon dioxide', formula: 'CO₂', atoms: [['C', 0, 0, 0], ['O', 0, 0, 1.16], ['O', 0, 0, -1.16]] },
}
// Atoms around their middle, which every symmetry element passes through.
export const positions = key => center(MOLECULES[key].atoms)
export function center(a) {
  const mid = [1, 2, 3].map(k => a.reduce((s, p) => s + p[k], 0) / a.length)
  return a.map(([el, ...p]) => ({ el, p: p.map((x, i) => x - mid[i]) }))
}
const COVALENT = { H: 0.31, B: 0.84, C: 0.76, N: 0.71, O: 0.66, F: 0.57, P: 1.07, S: 1.05, Cl: 1.02, Fe: 1.2, Xe: 1.40 }
export function bonds(atoms) {
  const out = []
  atoms.forEach((a, i) => atoms.forEach((b, j) => { if (j <= i) return; const d = len(a.p.map((x, k) => x - b.p[k])); if (d > COVALENT[a.el] + COVALENT[b.el] + 0.25 || (a.el === 'H' && b.el === 'H')) return
    const pair = a.el === 'C' && 'CO'.includes(b.el); out.push({ i, j, order: pair && d < 1.36 ? 2 : pair && d < 1.42 ? 1.5 : 1 }) }))
  return out
}

// --- The operations
export function rotate(p, u, a) { const c = Math.cos(a), s = Math.sin(a), k = dot(u, p) * (1 - c), x = cross(u, p); return p.map((v, i) => v * c + x[i] * s + u[i] * k) }
export const reflect = (p, n, m = 1) => { const d = 2 * m * dot(p, n); return p.map((x, i) => x - d * n[i]) } // m from 0 to 1: part of the way
export const same = (atoms, f, off = 0.01) => atoms.every(a => { const q = f(a.p); return atoms.some(b => b.el === a.el && Math.abs(q[0] - b.p[0]) < off && len(q.map((x, i) => x - b.p[i])) < off) })
const TAU = 2 * Math.PI, near = (a, b) => Math.abs(dot(a, b)) > 0.9999

// Eigenvalues (biggest first) and eigenvectors of a symmetric matrix.
function eigen(A) {
  const n = A.length, V = A.map((_, i) => A.map((_, j) => +(i === j))); A = A.map(r => [...r])
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      off += A[p][q] ** 2; if (Math.abs(A[p][q]) < 1e-13) continue
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c
      for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b }
      for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b }
      for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b }
    }
    if (off < 1e-22) break
  }
  return A.map((_, i) => ({ e: A[i][i], v: V.map(r => r[i]) })).sort((a, b) => b.e - a.e)
}
const spread = atoms => [0, 1, 2].map(i => [0, 1, 2].map(j => atoms.reduce((s, a) => s + a.p[i] * a.p[j], 0)))

// off: how far an atom may miss its match, in angstrom. Exact shapes use 0.01, looked-up ones a wider first pass.
export function elements(atoms, off = 0.01) {
  if (atoms.every(a => Math.hypot(a.p[0], a.p[1]) < 1e-6)) { // linear: endless many, so show one of each
    const i = same(atoms, p => p.map(x => -x)), z = [0, 0, 1]
    return [{ kind: 'axis', n: Infinity, u: z }, ...(i ? [{ kind: 'axis', n: 2, u: [1, 0, 0], endless: true }, { kind: 'plane', u: z, type: 'h' }] : []), { kind: 'plane', u: [0, 1, 0], type: 'v', endless: true }, ...(i ? [{ kind: 'center' }] : [])]
  }
  // An operation swaps atoms of one kind at one distance from the middle. So its axis or normal is an atom, a sum or a difference of
  // two such atoms, a principal axis of the whole molecule, or (cubic groups) the middle of three atoms or a line across two mirrors.
  const dirs = [], put = v => { if (len(v) < 0.1) return; v = unit(v); if (!dirs.some(d => near(d, v))) dirs.push(v) }, sum = (a, b, k = 1) => a.map((x, i) => x + k * b[i])
  const axes = eigen(spread(atoms)); put([0, 0, 1]); axes.forEach(a => put(a.v))
  const sets = []; for (const a of atoms) { const s = sets.find(s => s[0].el === a.el && Math.abs(len(s[0].p) - len(a.p)) < 2 * off); s ? s.push(a) : sets.push([a]) }
  const round = axes[0].e - axes[2].e < 0.05 * axes[0].e
  for (const s of sets) s.forEach((a, i) => { put(a.p); s.slice(i + 1).forEach(b => { put(sum(a.p, b.p)); put(sum(a.p, b.p, -1)) }) })
  if (round) for (const s of sets) if (s.length > 2 && s.length < 13) s.forEach((a, i) => s.slice(i + 1).forEach((b, j) => s.slice(i + j + 2).forEach(c => put(sum(sum(a.p, b.p), c.p)))))
  const out = [], tried = u => {
    const n = [8, 7, 6, 5, 4, 3, 2].find(n => same(atoms, p => rotate(p, u, TAU / n), off)); if (n) out.push({ kind: 'axis', n, u })
    if (same(atoms, p => reflect(p, u), off)) out.push({ kind: 'plane', u })
    const s = [16, 14, 12, 10, 8, 7, 6, 5, 4, 3].find(n => same(atoms, p => reflect(rotate(p, u, TAU / n), u), off)); if (s) out.push({ kind: 'improper', n: s, u })
  }
  dirs.forEach(tried)
  if (round) { const from = dirs.length, m = out.filter(e => e.kind === 'plane'); m.forEach((a, i) => m.slice(i + 1).forEach(b => put(cross(a.u, b.u)))); dirs.slice(from).forEach(tried) }
  if (same(atoms, p => p.map(x => -x), off)) out.push({ kind: 'center' })
  return out
}
// A looked-up shape is a little uneven. Find what nearly fits, then make it fit exactly: average the table of atom-to-atom products
// over the operations and read the positions back from it. Keeps the uneven shape if atoms would have to move far.
export function symmetrize(raw) {
  const atoms = center(raw.map(a => [a.el, ...a.p])), n = atoms.length, self = atoms.map((_, i) => i)
  const off = 0.13, wide = eigen(spread(atoms)).map(x => Math.sqrt(Math.max(0, x.e) / n)), dims = wide[1] < 0.03 ? 1 : wide[2] < 0.03 ? 2 : 3
  let maps = [self]
  if (dims > 1) {
    const go = f => { const m = atoms.map(a => { const q = f(a.p); let best = -1, least = Infinity; atoms.forEach((b, j) => { if (b.el !== a.el) return; const d = len(q.map((x, i) => x - b.p[i])); if (d < least) { least = d; best = j } }); return best }); return new Set(m).size === n ? m : null }
    const first = elements(atoms, off).map(e => go(e.kind === 'center' ? p => p.map(x => -x) : e.kind === 'plane' ? p => reflect(p, e.u) : e.kind === 'axis' ? p => rotate(p, e.u, TAU / e.n) : p => reflect(rotate(p, e.u, TAU / e.n), e.u))).filter(Boolean)
    const have = new Set([self.join()]); for (let k = 0; k < maps.length && maps.length <= 120; k++) for (const g of first) { const m = maps[k].map(i => g[i]), id = m.join(); if (!have.has(id)) { have.add(id); maps.push(m) } }
    if (maps.length > 120) maps = [self]
  } else { const line = atoms.map((a, i) => [dot(a.p, eigen(spread(atoms))[0].v), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]), m = []; line.forEach((i, k) => { m[i] = line[n - 1 - k] }); if (m.every((j, i) => atoms[j].el === atoms[i].el && Math.abs(len(atoms[i].p) - len(atoms[j].p)) < off)) maps.push(m) }
  const G = atoms.map((_, i) => atoms.map((_, j) => maps.reduce((s, m) => s + dot(atoms[m[i]].p, atoms[m[j]].p), 0) / maps.length))
  const top = eigen(G).slice(0, dims); let P = self.map(i => [0, 1, 2].map(k => (k < dims ? top[k].v[i] * Math.sqrt(Math.max(0, top[k].e)) : 0)))
  // Lay it over the original (the table can't tell left from right), which also shows how far atoms moved.
  const fit = Q => { const H = [0, 1, 2].map(i => [0, 1, 2].map(j => Q.reduce((s, q, k) => s + q[i] * atoms[k].p[j], 0))); const det = dot(H[0], cross(H[1], H[2])); return { H, det } }
  if (dims === 3 && fit(P).det < 0) P = P.map(([x, y, z]) => [x, y, -z])
  const apart = Q => Math.max(...self.flatMap(i => self.map(j => Math.abs(len(Q[i].map((x, k) => x - Q[j][k])) - len(atoms[i].p.map((x, k) => x - atoms[j].p[k]))))))
  const moved = apart(P)
  if (moved > 0.3) return { atoms, maps: [self], moved: 0 }
  // Linear molecules lie along z; otherwise the long way across the screen.
  return { atoms: atoms.map((a, i) => ({ el: a.el, p: dims === 1 ? [0, 0, P[i][0]] : P[i] })), maps, moved }
}
// How many operations there are, counting "do nothing". Used to check the list against the textbook order of the group.
export function order(atoms, list) {
  const turns = Array.from({ length: 119 }, (_, k) => (k + 1) * TAU / 120).concat([7, 14, 16].flatMap(n => Array.from({ length: n - 1 }, (_, k) => (k + 1) * TAU / n))).filter((a, i, l) => Math.abs(a - Math.PI) > 1e-6 && l.findIndex(b => Math.abs(a - b) < 1e-6) === i)
  const seen = []; for (const e of list) if (e.u && !seen.some(u => near(u, e.u))) seen.push(e.u)
  return 1 + list.reduce((s, e) => s + (e.kind === 'axis' ? e.n - 1 : e.kind === 'improper' ? 0 : 1), 0) + seen.reduce((s, u) => s + turns.filter(a => same(atoms, p => reflect(rotate(p, u, a), u))).length, 0)
}

const DIGITS = '₀₁₂₃₄₅₆₇₈₉'
// Names the group with the questions from class, keeps the answers, and gives each mirror plane its letter.
export function pointGroup(atoms, list) {
  const ax = list.filter(e => e.kind === 'axis'), planes = list.filter(e => e.kind === 'plane'), center = list.some(e => e.kind === 'center'), S = u => list.find(e => e.kind === 'improper' && near(e.u, u))?.n || 0
  const steps = [], ask = (q, a) => { steps.push([q, a]); return a }, done = (letter, sub) => ({ letter, sub, steps, main })
  let main = [...ax].sort((a, b) => b.n - a.n || S(b.u) - S(a.u))[0] || null
  const top = main?.n
  if (top === Infinity) { ask('Linear?', 'Yes'); ask('Center?', center ? 'Yes' : 'No'); return done(center ? 'D' : 'C', center ? '∞h' : '∞v') }
  ask('Linear?', 'No')
  if (!main) { ask('Any axis?', 'No'); ask('Mirror plane?', planes.length ? 'Yes' : 'No'); if (planes.length) return done('C', 's'); ask('Center?', center ? 'Yes' : 'No'); return done('C', center ? 'i' : '1') }
  const high = ax.filter(e => e.n > 2)
  if (high.length > 1) {
    ask('Several axes above C₂?', `Yes, ${high.filter(e => e.n === top).length} C${DIGITS[top]}`)
    ask('Center?', center ? 'Yes' : 'No'); for (const p of planes) p.type = top === 4 && ax.some(e => e.n === 4 && near(e.u, p.u)) ? 'h' : 'd'
    if (top === 5) { for (const p of planes) p.type = ''; return done('I', center ? 'h' : '') }
    return top === 4 ? done('O', center ? 'h' : '') : done('T', center ? 'h' : planes.length ? 'd' : '')
  }
  ask('Several axes above C₂?', 'No'); ask('Highest axis?', `C${DIGITS[top]}`)
  const flat = ax.filter(e => e.n === 2 && Math.abs(dot(e.u, main.u)) < 1e-3).length, h = planes.find(p => near(p.u, main.u))
  ask('C₂ at right angles to it?', flat ? `Yes, ${flat}` : 'No'); ask('Mirror plane across it?', h ? 'Yes' : 'No')
  const up = planes.filter(p => p !== h), inside = p => atoms.filter(a => Math.abs(dot(a.p, p.u)) < 1e-3).length, most = Math.max(...up.map(inside))
  for (const p of up) p.type = flat && !h ? 'd' : flat && top % 2 === 0 && inside(p) < most ? 'd' : 'v'
  if (h) { h.type = 'h'; return done(flat ? 'D' : 'C', `${top}h`) }
  ask('Mirror planes along it?', up.length ? `Yes, ${up.length}` : 'No')
  if (up.length) return done(flat ? 'D' : 'C', `${top}${flat ? 'd' : 'v'}`)
  return !flat && S(main.u) > top ? done('S', `${S(main.u)}`) : done(flat ? 'D' : 'C', `${top}`)
}
// What symmetry alone decides: a dipole needs a direction no operation changes; a molecule is chiral only without any mirror-type operation.
export function follows(list, group) {
  return { polar: group.letter === 'C' && !group.sub.endsWith('h') && group.sub !== 'i', chiral: !list.some(e => e.kind !== 'axis') }
}
export const study = key => studyAtoms(positions(key), bonds(positions(key)))
export function studyAtoms(atoms, bonds) {
  const list = elements(atoms), group = pointGroup(atoms, list), rank = { axis: 0, plane: 1, center: 2, improper: 3 }, t = { h: 0, v: 1, d: 2 }
  list.sort((a, b) => rank[a.kind] - rank[b.kind] || (b.n || 0) - (a.n || 0) || (t[a.type] ?? 0) - (t[b.type] ?? 0) || (b === group.main) - (a === group.main))
  const more = { order: group.main?.n === Infinity ? Infinity : order(atoms, list), ...follows(list, group) }
  if (!list.length) list.push({ kind: 'axis', n: 1, u: [0, 0, 1] }) // no symmetry: only a full turn is left
  return { atoms, list, group, bonds, ...more }
}
// Turned so the main axis stands up (z), as in the drawings in books.
export function upright(atoms, bonds) {
  const s = studyAtoms(atoms, bonds), u = s.group.main?.u || s.list.find(e => e.kind === 'plane')?.u, x = u && cross(u, [0, 0, 1]); if (!u || len(x) < 1e-9) return s
  return studyAtoms(atoms.map(a => ({ ...a, p: rotate(a.p, unit(x), Math.atan2(len(x), u[2])) })), bonds)
}
