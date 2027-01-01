// node test/orbitals.test.mjs
import { KINDS, shape, psi, overlap, diatomic, verdict } from '../src/orbitals.js'
let bad = 0
const near = (name, got, want, tol = 1e-9) => { const ok = Math.abs(got - want) < tol; if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', name, got.toFixed(8), want.toFixed(8)) }
const e = Math.exp
// Closed forms (Mulliken et al. 1949, equal exponents, zeta = 1)
for (const R of [0.5, 1.4, 2, 4, 8]) {
  near(`1s-1s R=${R}`, diatomic('1s', '1s', 0, R), e(-R) * (1 + R + R * R / 3))
  near(`2p-2p pi R=${R}`, diatomic('2p', '2p', 1, R), e(-R) * (1 + R + 2 * R ** 2 / 5 + R ** 3 / 15))
  near(`2p-2p sigma R=${R}`, diatomic('2p', '2p', 0, R), e(-R) * (1 + R + R ** 2 / 5 - 2 * R ** 3 / 15 - R ** 4 / 15))
}
for (const k in KINDS) near(`${k} self-overlap at R=0`, overlap(shape(k), shape(k), [0, 0, 0]).S, 1, 1e-3)
// Independent check: brute-force 3D sum of psi*psi for tilted pairs, through a different route.
const qn = (...q) => { const l = Math.hypot(...q); return q.map(x => x / l) }
const qa = qn(0.3, -0.2, 0.5, 0.8), qb = qn(-0.1, 0.6, 0.2, 0.7), to = [2.1, 0.7, -0.9]
const kinds = Object.keys(KINDS)
for (const ka of kinds) for (const kb of kinds) {
  if (kinds.indexOf(kb) < kinds.indexOf(ka)) continue
  const a = shape(ka, qa), b = shape(kb, qb, -1), h = 0.25, L = 13
  let s = 0
  for (let x = -L; x <= L; x += h) for (let y = -L; y <= L; y += h) for (let z = -L; z <= L; z += h)
    s += psi(a, x + 1, y, z) * psi(b, x + 1 - to[0], y - to[1], z - to[2])
  near(`grid ${ka}-${kb}`, overlap(a, b, to).S, s * h ** 3, 4e-3)
}
const is = (name, got, want) => { const ok = got === want; if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', name, got) }
const z90 = [0, 0, Math.SQRT1_2, Math.SQRT1_2]
is('s beside p is zero by symmetry', verdict(overlap(shape('1s'), shape('2p'), [3, 0, 0])).why, 'symmetry')
is('parallel p is pi', verdict(overlap(shape('2p'), shape('2p'), [3, 0, 0])).bond, 'pi')
is('head-on p, facing lobes alike, is bonding', verdict(overlap(shape('2p', z90), shape('2p', z90, -1), [4, 0, 0])).type, 'bonding')
is('p with dxy side on is pi', verdict(overlap(shape('2p'), shape('3dxy'), [4, 0, 0])).bond, 'pi')
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0)
