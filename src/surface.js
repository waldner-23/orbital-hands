// Surface nets: turns a sampled 3D field into a smooth mesh of the surface field = iso.
// field is a Float32Array of nx*ny*nz values, x fastest. Returns triangles with outward normals.
export function surfaceNet(field, [nx, ny, nz], [ox, oy, oz], h, iso, flip = 1) {
  const pos = [], nor = [], idx = [], sx = 1, sy = nx, sz = nx * ny
  const cell = new Int32Array(nx * ny * nz).fill(-1)
  const f = i => flip * field[i] - iso
  const corner = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz]
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  const v = new Float64Array(8)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0, c = k * sz + j * sy; i < nx - 1; i++, c++) {
    let mask = 0
    for (let q = 0; q < 8; q++) { v[q] = f(c + corner[q]); if (v[q] > 0) mask |= 1 << q }
    if (mask === 0 || mask === 255) continue
    let x = 0, y = 0, z = 0, n = 0
    for (const [a, b] of edges) {
      if ((v[a] > 0) === (v[b] > 0)) continue
      const t = v[a] / (v[a] - v[b])
      x += (a & 1) + t * ((b & 1) - (a & 1))
      y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1))
      z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++
    }
    x /= n; y /= n; z /= n
    // Gradient of the trilinear field at the vertex; outward is downhill.
    const l = (a, b, t) => a + (b - a) * t
    let gx = l(l(v[1] - v[0], v[3] - v[2], y), l(v[5] - v[4], v[7] - v[6], y), z)
    let gy = l(l(v[2] - v[0], v[3] - v[1], x), l(v[6] - v[4], v[7] - v[5], x), z)
    let gz = l(l(v[4] - v[0], v[5] - v[1], x), l(v[6] - v[2], v[7] - v[3], x), y)
    const m = -1 / (Math.hypot(gx, gy, gz) || 1)
    cell[c] = pos.length / 3
    pos.push(ox + (i + x) * h, oy + (j + y) * h, oz + (k + z) * h)
    nor.push(gx * m, gy * m, gz * m)
  }
  const quad = (a, b, c, d, fwd) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fwd ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, c = k * sz + j * sy + 1; i < nx - 1; i++, c++) {
    const in0 = f(c) > 0
    if (in0 !== f(c + sx) > 0) quad(cell[c - sy - sz], cell[c - sz], cell[c], cell[c - sy], in0)
    if (in0 !== f(c + sy) > 0) quad(cell[c - sx - sz], cell[c - sx], cell[c], cell[c - sz], in0)
    if (in0 !== f(c + sz) > 0) quad(cell[c - sx - sy], cell[c - sy], cell[c], cell[c - sx], in0)
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) }
}

// Sample fn(x, y, z) on a box.
export function sample(fn, min, max, h) {
  const n = min.map((a, i) => Math.ceil((max[i] - a) / h) + 1), out = new Float32Array(n[0] * n[1] * n[2])
  let c = 0
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) out[c++] = fn(min[0] + i * h, min[1] + j * h, min[2] + k * h)
  return { field: out, n, min, h }
}
