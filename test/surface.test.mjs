import { surfaceNet, sample } from '../src/surface.js'
import { shape, psi } from '../src/orbitals.js'
let bad = 0
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x) }
// A sphere: known area and volume, closed, facing outward.
const g = sample((x, y, z) => 3 - Math.hypot(x, y, z), [-4, -4, -4], [4, 4, 4], 0.25)
const check = (name, m) => {
  let vol = 0, area = 0, agree = 0; const E = new Map()
  for (let t = 0; t < m.idx.length; t += 3) {
    const I = [m.idx[t], m.idx[t + 1], m.idx[t + 2]], [a, b, c] = I.map(i => m.pos.slice(3 * i, 3 * i + 3))
    const u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i])
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
    area += Math.hypot(...n) / 2; vol += (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6
    if (n[0] * m.nor[3 * I[0]] + n[1] * m.nor[3 * I[0] + 1] + n[2] * m.nor[3 * I[0] + 2] >= -1e-6) agree++
    for (let e = 0; e < 3; e++) { const p = I[e], q = I[(e + 1) % 3]; E.set(p + '>' + q, (E.get(p + '>' + q) || 0) + 1) }
  }
  let open = 0; for (const k of E.keys()) { const [p, q] = k.split('>'); if (!E.has(q + '>' + p)) open++ }
  ok(name + ' closed', open === 0, open); ok(name + ' normals agree', agree > 0.99 * m.idx.length / 3, agree / (m.idx.length / 3))
  return { vol, area }
}
const s = check('sphere', surfaceNet(g.field, g.n, g.min, g.h, 0))
ok('sphere volume', Math.abs(s.vol / 113.1 - 1) < 0.02, s.vol); ok('sphere area', Math.abs(s.area / 113.1 - 1) < 0.02, s.area)
const d = shape('3dxy'), gd = sample((x, y, z) => psi(d, x, y, z), [-9, -9, -9], [9, 9, 9], 0.4)
const p = check('dxy +', surfaceNet(gd.field, gd.n, gd.min, gd.h, 0.03)), q = check('dxy -', surfaceNet(gd.field, gd.n, gd.min, gd.h, 0.03, -1))
ok('dxy lobes match', Math.abs(p.vol / q.vol - 1) < 0.02 && p.vol > 0, p.vol)
process.exit(bad ? 1 : 0)
