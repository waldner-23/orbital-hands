import { levels, fill, SHAPES, nameShape, reach, D, strength } from '../src/ligandfield.js'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x) }
const at = (k, epi = 0, r = 1) => levels(SHAPES[k].dirs.map(n => ({ n, r })), epi)
// Textbook angular overlap energies, in e_sigma (e.g. Purcell & Kotz; Huheey), x100 for easy reading
const want = {
  octahedral: { 'dz²': 3, 'dx²−y²': 3, dxy: 0, dxz: 0, dyz: 0 }, tetrahedral: { 'dz²': 0, 'dx²−y²': 0, dxy: 4 / 3, dxz: 4 / 3, dyz: 4 / 3 },
  squarePlanar: { 'dz²': 1, 'dx²−y²': 3, dxy: 0, dxz: 0, dyz: 0 }, squarePyramid: { 'dz²': 2, 'dx²−y²': 3, dxy: 0, dxz: 0, dyz: 0 },
  trigonalBipyramid: { 'dz²': 2.75, 'dx²−y²': 1.125, dxy: 1.125, dxz: 0, dyz: 0 }, trigonalPlanar: { 'dz²': 0.75, 'dx²−y²': 1.125, dxy: 1.125, dxz: 0, dyz: 0 },
  linear: { 'dz²': 2, 'dx²−y²': 0, dxy: 0, dxz: 0, dyz: 0 } }
for (const k in want) { const l = at(k); ok(k, l.length === 5 && new Set(l.map(x => x.name)).size === 5 && l.every(x => Math.abs(x.E - want[k][x.name]) < 1e-9 && x.pure > 0.999), l.map(x => x.name + ' ' + x.E.toFixed(3)).join(', ')) }
const split = (k, e) => { const l = at(k, e); return l[4].E - l[0].E }
ok('tetrahedral split is 4/9 of octahedral', Math.abs(split('tetrahedral') / split('octahedral') - 4 / 9) < 1e-9)
ok('octahedral with pi: split = 3 - 4 e_pi', [0.15, -0.2].every(e => Math.abs(split('octahedral', e) - (3 - 4 * e)) < 1e-9))
ok('tetrahedral pi: e = 8/3 e_pi', Math.abs(at('tetrahedral', 0.15)[0].E - 0.4) < 1e-9)
// The sum over the five levels can't depend on direction: each ligand adds e_sigma + 2 e_pi
const rnd = [[1, 2, 3], [-2, 0.4, 1], [0.3, -1, -0.2]].map(v => v.map(x => x / Math.hypot(...v)))
const L = levels(rnd.map(n => ({ n, r: 1 })), 0.1)
ok('total is direction-free', Math.abs(L.reduce((s, x) => s + x.E, 0) - 3 * 1.2) < 1e-9)
ok('orbitals stay orthonormal', L.every((a, i) => L.every((b, j) => Math.abs(a.c.reduce((s, x, k) => s + x * b.c[k], 0) - +(i === j)) < 1e-9)))
// The whole complex turned in space must keep its levels
const c = Math.cos(0.7), s = Math.sin(0.7), T = SHAPES.squarePyramid.dirs.map(([x, y, z]) => [c * x - s * y, s * x + c * y, z])
ok('turning the complex changes nothing', levels(T.map(n => ({ n, r: 1 }))).every((l, i) => Math.abs(l.E - at('squarePyramid')[i].E) < 1e-9))
const u = (k, n, spin) => fill(at(k).map(l => l.E), n, spin).unpaired
const row = (k, spin) => [...Array(11).keys()].map(n => u(k, n, spin)).join('')
ok('octahedral high spin 0..10', row('octahedral', 'high') === '01234543210', row('octahedral', 'high'))
ok('octahedral low spin 0..10', row('octahedral', 'low') === '01232101210', row('octahedral', 'low'))
ok('square planar d8 low spin is diamagnetic', u('squarePlanar', 8, 'low') === 0)
ok('tetrahedral d7 has 3 unpaired', u('tetrahedral', 7, 'high') === 3 && u('tetrahedral', 7, 'low') === 3)
for (const k in SHAPES) ok('names ' + k, nameShape(SHAPES[k].dirs).title === SHAPES[k].name)
const half = SHAPES.tetrahedral.dirs.map(([x, y, z]) => { const v = [x, y * 0.35, z], l = Math.hypot(...v); return v.map(q => q / l) })
ok('flattened tetrahedron', /^Between/.test(nameShape(half).title), nameShape(half).title)
ok('strength: 1 at normal length, 0 when pulled off', Math.abs(strength(1) - 1) < 1e-12 && strength(1.8) === 0 && strength(1.2) < 0.5)
process.exit(bad ? 1 : 0)
