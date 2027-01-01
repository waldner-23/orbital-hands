import { MOLECULES, study, same, rotate, reflect, dot, len } from '../src/symmetry.js'
let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) bad++ }
// Character tables: group, order, axes, planes h/v/d, center, S axes, polar, chiral
const book = {
  water: ['C2v', 4, '1C2', '2v', 0, '', 1, 0], ammonia: ['C3v', 6, '1C3', '3v', 0, '', 1, 0], bf3: ['D3h', 12, '1C3 3C2', '1h 3v', 0, '1S3', 0, 0], xef4: ['D4h', 16, '1C4 4C2', '1h 2v 2d', 1, '1S4', 0, 0],
  methane: ['Td', 24, '4C3 3C2', '6d', 0, '3S4', 0, 0], sf6: ['Oh', 48, '3C4 4C3 6C2', '3h 6d', 1, '4S6 3S4', 0, 0], benzene: ['D6h', 24, '1C6 6C2', '1h 3v 3d', 1, '1S6', 0, 0], ethane: ['D3d', 12, '1C3 3C2', '3d', 1, '1S6', 0, 0],
  allene: ['D2d', 8, '3C2', '2d', 0, '1S4', 0, 0], dce: ['C2h', 4, '1C2', '1h', 1, '', 0, 0], peroxide: ['C2', 2, '1C2', '', 0, '', 1, 1], co2: ['D∞h', Infinity, '1C∞ 1C2', '1h 1v', 1, '', 0, 0],
}
const tally = a => { const m = new Map(); a.forEach(x => m.set(x, (m.get(x) || 0) + 1)); return [...m].map(([k, n]) => n + k).join(' ') }
for (const k in MOLECULES) {
  const s = study(k), L = s.list, got = [s.group.letter + s.group.sub, s.order, tally(L.filter(e => e.kind === 'axis').map(e => 'C' + (e.n === Infinity ? '∞' : e.n))), tally(L.filter(e => e.kind === 'plane').map(e => e.type)), +L.some(e => e.kind === 'center'), tally(L.filter(e => e.kind === 'improper').map(e => 'S' + e.n)), +s.polar, +s.chiral]
  ok(`${k}: elements, group, order, polar, chiral`, !!book[k] && got.join('|') === book[k].join('|'), got.join(' | '))
  ok(`${k}: steps lead to the answer, first element is the main axis`, s.group.steps.length > 1 && L[0] === s.group.main)
  ok(`${k}: every operation maps it onto itself, half of one does not`, L.every(e => {
    const full = e.kind === 'axis' ? p => rotate(p, e.u, e.n === Infinity ? 1 : 2 * Math.PI / e.n) : e.kind === 'plane' ? p => reflect(p, e.u) : e.kind === 'center' ? p => p.map(x => -x) : p => reflect(rotate(p, e.u, 2 * Math.PI / e.n), e.u)
    return same(s.atoms, full) && (e.kind !== 'axis' || e.n === Infinity || !same(s.atoms, p => rotate(p, e.u, Math.PI / e.n)))
  }))
}
const count = k => tally(study(k).bonds.map(b => 'x' + b.order)), B = { water: '2x1', ammonia: '3x1', bf3: '3x1', xef4: '4x1', methane: '4x1', sf6: '6x1', benzene: '6x1.5 6x1', ethane: '7x1', allene: '2x2 4x1', dce: '2x1 1x2 2x1', peroxide: '3x1', co2: '2x2' }
for (const k in B) { const n = s => s.split(' ').map(x => x.split('x').map(Number)).reduce((m, [a, o]) => (m[o] = (m[o] || 0) + a, m), {}); ok(`${k}: bonds`, JSON.stringify(n(count(k))) === JSON.stringify(n(B[k])), count(k)) }
process.exit(bad ? 1 : 0)
