// Hydrogen-like orbitals and their exact two-centre overlap. Lengths are in bohr.
// The nuclear charge of each shell is chosen as Z = n, so every orbital falls off as exp(-r)
// and they are all of comparable size: 1s (Z=1), 2s and 2p (Z=2), 3d (Z=3).
//
// Orientation is held as a tensor, not as angles:
//   s: nothing    p: unit vector v, psi ~ v.r    d: symmetric traceless Q with Q:Q = 1, psi ~ r.Q.r

const S = Math.sqrt, PI = Math.PI
const fact = n => (n < 2 ? 1 : n * fact(n - 1))

// Radial part written as poly(r) * r^l * exp(-r); N normalises the integral of R^2 r^2 dr to 1.
// 2s is written as (r - 1) so its outer part, the part that bonds, is the positive one.
export const KINDS = {
  '1s': { l: 0, poly: () => 1, N: 2, label: '1s' },
  '2s': { l: 0, poly: r => r - 1, N: 2, label: '2s' },
  '2p': { l: 1, poly: () => 1, N: 2 / S(3), label: '2p' },
  '3dz2': { l: 2, poly: () => 1, N: S(2 ** 7 / fact(6)), label: '3dz²' },
  '3dxy': { l: 2, poly: () => 1, N: S(2 ** 7 / fact(6)), label: '3dxy' },
}
const Y0 = 1 / S(4 * PI), Y1 = S(3 / (4 * PI)), Y2 = S(15 / (8 * PI))

// q = [x, y, z, w] rotates the orbital from its reference pose.
export function rotate(q, v) {
  const [x, y, z, w] = q, [a, b, c] = v
  const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a)
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// Reference poses: p along y, dz2 axis along y, dxy lobes on the diagonals of the screen (xy) plane.
export function shape(kind, q = [0, 0, 0, 1], sign = 1) {
  const l = KINDS[kind].l
  if (l === 0) return { kind, l, sign }
  if (l === 1) return { kind, l, sign, v: rotate(q, [0, 1, 0]) }
  const Q = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  if (kind === '3dz2') {
    const n = rotate(q, [0, 1, 0]), k = S(3 / 2)
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Q[i][j] = k * (n[i] * n[j] - (i === j ? 1 / 3 : 0))
  } else {
    const a = rotate(q, [1, 0, 0]), b = rotate(q, [0, 1, 0]), k = 1 / S(2)
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Q[i][j] = k * (a[i] * b[j] + b[i] * a[j])
  }
  return { kind, l, sign, Q }
}

export function psi(o, x, y, z) {
  const K = KINDS[o.kind], r = S(x * x + y * y + z * z)
  let ang
  if (o.l === 0) ang = Y0
  else if (o.l === 1) ang = Y1 * (o.v[0] * x + o.v[1] * y + o.v[2] * z)
  else {
    const Q = o.Q
    ang = Y2 * (Q[0][0] * x * x + Q[1][1] * y * y + Q[2][2] * z * z + 2 * (Q[0][1] * x * y + Q[0][2] * x * z + Q[1][2] * y * z))
  }
  return o.sign * K.N * K.poly(r) * ang * Math.exp(-r)
}

// --- Overlap -------------------------------------------------------------------------------
// Prolate spheroidal coordinates make the integrand a polynomial times exp(-R xi), so
// Gauss-Laguerre x Gauss-Legendre quadrature is exact to rounding.
function legendre(n) {
  const out = []
  for (let i = 0; i < n; i++) {
    let x = Math.cos(PI * (i + 0.75) / (n + 0.5)), d = 1
    for (let k = 0; k < 60; k++) {
      let p0 = 1, p1 = x
      for (let j = 2; j <= n; j++) [p0, p1] = [p1, ((2 * j - 1) * x * p1 - (j - 1) * p0) / j]
      d = n * (x * p1 - p0) / (x * x - 1)
      const dx = p1 / d; x -= dx
      if (Math.abs(dx) < 1e-15) break
    }
    out.push([x, 2 / ((1 - x * x) * d * d)])
  }
  return out
}
function laguerre(n) {
  const L = (m, x) => { let a = 1, b = 1 - x; if (!m) return a; for (let k = 1; k < m; k++) [a, b] = [b, ((2 * k + 1 - x) * b - k * a) / (k + 1)]; return b }
  const roots = []
  let prev = 1, x0 = 0
  for (let x = 0.002; roots.length < n && x < 4 * n + 4; x += 0.002) {
    const f = L(n, x)
    if (f * prev < 0) {
      let a = x0, b = x
      for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (L(n, m) * prev > 0) a = m; else b = m }
      roots.push((a + b) / 2)
    }
    prev = f; x0 = x
  }
  return roots.map(x => [x, x / ((n + 1) ** 2 * L(n + 1, x) ** 2)])
}
const GL = legendre(12), LAG = laguerre(12)

// Overlap of kinds a (at origin) and b (at R along +n) for m = 0, 1, 2 about the line joining them.
export function diatomic(a, b, m, R) {
  const A = KINDS[a], B = KINDS[b]
  if (m > A.l || m > B.l) return 0
  R = Math.max(R, 1e-4)
  // r^l * angular part, with z and rho measured from that nucleus; the azimuth integrates separately.
  const ang = (l, z, rho2) => {
    if (l === 0) return Y0
    if (l === 1) return Y1 * (m === 0 ? z : 1)
    if (m === 0) return Y2 * S(3 / 2) * (z * z - (z * z + rho2) / 3)
    return m === 1 ? Y2 * S(2) * z : Y2 / S(2)
  }
  const az = m === 0 ? 2 * PI : PI
  let sum = 0
  for (const [t, wt] of LAG) {
    const xi = 1 + t / R
    for (const [eta, we] of GL) {
      const ra = R / 2 * (xi + eta), rb = R / 2 * (xi - eta)
      const za = R / 2 * (1 + xi * eta), zb = za - R
      const rho2 = R * R / 4 * (xi * xi - 1) * (1 - eta * eta)
      sum += wt * we * A.poly(ra) * B.poly(rb) * ang(A.l, za, rho2) * ang(B.l, zb, rho2) * rho2 ** m * ra * rb
    }
  }
  return az * A.N * B.N * (R / 2) * Math.exp(-R) * sum / R
}

// Split an orbital into its parts along the bond n: sigma (m=0), pi (m=1), delta (m=2).
function parts(o, n) {
  if (o.l === 0) return { s: 1 }
  if (o.l === 1) { const c = dot(o.v, n); return { s: c, p: o.v.map((x, i) => x - c * n[i]) } }
  const Qn = o.Q.map(row => dot(row, n)), c = dot(Qn, n)
  const p = Qn.map((x, i) => S(2) * (x - c * n[i])), s = S(3 / 2) * c
  const d = o.Q.map((row, i) => row.map((x, j) => x - 1.5 * c * (n[i] * n[j] - (i === j ? 1 / 3 : 0)) - (n[i] * p[j] + p[i] * n[j]) / S(2)))
  return { s, p, d }
}

// Overlap of two oriented orbitals; `to` is the vector from A to B.
export function overlap(a, b, to) {
  const R = S(dot(to, to)), n = R > 1e-6 ? to.map(x => x / R) : [1, 0, 0]
  const pa = parts(a, n), pb = parts(b, n), sg = a.sign * b.sign
  const w = [pa.s * pb.s, pa.p && pb.p ? dot(pa.p, pb.p) : 0, pa.d && pb.d ? pa.d.reduce((t, row, i) => t + dot(row, pb.d[i]), 0) : 0]
  const c = w.map((x, m) => (Math.abs(x) < 1e-12 ? 0 : sg * x * diatomic(a.kind, b.kind, m, R)))
  return { R, S: c[0] + c[1] + c[2], sigma: c[0], pi: c[1], delta: c[2], weights: w }
}

// Plain-language reading of an overlap.
export function verdict(o) {
  const big = Math.max(...o.weights.map(Math.abs))
  if (big < 0.02) return { type: 'none', why: 'symmetry' }
  const parts = [['sigma', o.sigma], ['pi', o.pi], ['delta', o.delta]].sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))
  if (Math.abs(o.S) < 0.01) return { type: 'none', why: Math.abs(parts[0][1]) < 0.01 && o.R > 5 ? 'distance' : 'cancel' }
  const mixed = Math.abs(parts[1][1]) > 0.25 * Math.abs(parts[0][1])
  return { type: o.S > 0 ? 'bonding' : 'antibonding', bond: parts[0][0], mixed }
}
