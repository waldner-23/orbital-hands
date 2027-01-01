import { CRYSTALS, facts, neighbors, block, walls, shares } from '../src/lattice.js'
let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) bad++ }
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e, dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
// Textbook values
const P = Math.PI, book = { sc: [1, 6, P / 6, 1], bcc: [2, 8, Math.sqrt(3) * P / 8, Math.sqrt(3) / 2], fcc: [4, 12, P / (3 * Math.SQRT2), Math.SQRT1_2], hcp: [2, 12, P / (3 * Math.SQRT2), 1], diamond: [8, 4, Math.sqrt(3) * P / 16, Math.sqrt(3) / 4], nacl: [8, 6, null, .5], cscl: [2, 8, null, Math.sqrt(3) / 2], zns: [8, 4, null, Math.sqrt(3) / 4] }
for (const [k, [n, cn, pack, d]] of Object.entries(book)) {
  const f = facts(k); ok(`${k}: ${n} atoms, ${cn} neighbors, spacing, packing`, f.count === n && f.touch.every(t => t === cn) && near(f.d, d) && (pack === null || near(f.packing, pack)), (f.packing * 100).toFixed(1) + '%')
}
for (const k of ['nacl', 'cscl', 'zns']) {
  const c = CRYSTALS[k], f = facts(k); ok(`${k}: equal numbers, every neighbor is the other ion`, f.per[0] === f.per[1] && c.basis.every(b => neighbors(c, b).every(x => x.el !== b.el)))
  // No two spheres overlap, so the slices never run into each other.
  const a = block(k, 1, true); let gap = 9; a.forEach((p, i) => a.slice(i + 1).forEach(q => { gap = Math.min(gap, Math.hypot(...p.pos.map((x, j) => x - q.pos[j])) - f.r[p.el] - f.r[q.el]) })); ok(`${k}: ions touch but don't overlap`, near(gap, 0, 1e-9), gap.toFixed(4))
}
// Radius ratio rule: 4, 6 and 8 neighbors above 0.225, 0.414 and 0.732
ok('radius ratios fit the neighbor counts', facts('zns').ratio > .225 && facts('zns').ratio < .414 && facts('nacl').ratio > .414 && facts('nacl').ratio < .732 && facts('cscl').ratio > .732, ['zns', 'nacl', 'cscl'].map(k => facts(k).ratio.toFixed(2)).join(' '))
for (const k in CRYSTALS) { const s = shares(k); if (s) ok(`${k}: shared pieces add up`, s.every((x, el) => near(x.reduce((t, y) => t + y.n / y.part, 0), facts(k).per[el])), s.map(x => x.map(y => `${y.n} ${y.where}/${y.part}`).join(' + ')).join(' | ')) }
// The sliced picture itself: the filled part of the block, measured with random points, is the packing.
let seed = 11; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
for (const k in CRYSTALS) {
  const c = CRYSTALS[k], f = facts(k), a = block(k, 1, true); let hit = 0; const N = 60000
  for (let i = 0; i < N; i++) { const g = [rnd(), rnd(), rnd()], p = [0, 1, 2].map(q => g[0] * c.cell[0][q] + g[1] * c.cell[1][q] + g[2] * c.cell[2][q]); if (a.some(b => (b.pos[0] - p[0]) ** 2 + (b.pos[1] - p[1]) ** 2 + (b.pos[2] - p[2]) ** 2 < f.r[b.el] ** 2)) hit++ }
  ok(`${k}: the sliced cell is filled as calculated`, near(hit / N, f.packing, .008), `${(hit / N * 100).toFixed(1)}% vs ${(f.packing * 100).toFixed(1)}%`)
}
// Layers: in a close-packed layer every atom touches 6 in its own layer and 3 in each layer beside it.
for (const [k, order] of [['fcc', 3], ['hcp', 2]]) {
  const a = block(k, 3), f = facts(k); let full = 0, right = 0
  for (const p of a) { const t = a.filter(q => q !== p && near(Math.hypot(...p.pos.map((x, j) => x - q.pos[j])), f.d, 1e-6)); if (t.length < 12) continue; full++; if (t.filter(q => q.layer === p.layer).length === 6 && new Set(a.map(q => q.layer)).size === order) right++ }
  ok(`${k}: layers repeat every ${order}, 6 neighbors within a layer`, full > 5 && full === right, `${right}/${full} atoms`)
}
for (const k in CRYSTALS) ok(`${k}: walls hold the block`, block(k, 2).every(a => walls(CRYSTALS[k], 2).every(w => dot(w.n, a.pos) + w.d > -1e-5)), [1, 2, 3].map(n => block(k, n).length).join(' '))
process.exit(bad ? 1 : 0)
