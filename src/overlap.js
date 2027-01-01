// Topic 1: two orbitals and their overlap.
import { THREE, $, $$, PLUS, MINUS, INK, SOFT, LINE, rot, ID, scene, mat, solid, mesh as put, geo, touch, carry, camQuat, screenPoint, ctx2d as ctx, setText } from './stage.js'
import { KINDS, shape, psi, overlap, verdict } from './orbitals.js'
import { surfaceNet, sample } from './surface.js'
import { qmul, slerp } from './gestures.js'

const GOOD = '#5d7f2e', BADC = '#7a3f73'
const group = new THREE.Group(); scene.add(group)
const mesh = m => put(group, m)
const orb = [{ kind: '2p', q: ID, sign: 1, pos: [-1.6, 0, 0] }, { kind: '2p', q: ID, sign: 1, pos: [1.6, 0, 0] }]
let view = 'orbitals'
const PRESETS = [
  ['Head-on', '2p', rot(0, 0, 1, -90), '2p', rot(0, 0, 1, 90), 4.4],
  ['Side by side', '2p', ID, '2p', ID, 3.2],
  ['Can’t overlap', '1s', ID, '2p', ID, 3],
  ['d with p', '3dxy', ID, '2p', ID, 4.6],
  ['d face to face', '3dxy', rot(0, 1, 0, 90), '3dxy', rot(0, 1, 0, 90), 3.4],
]

// The orbital a hand is reaching for or holding is lit up.
const lit = [PLUS, MINUS].map(c => mat(c, { emissive: c, emissiveIntensity: 0.38 }))
const ghost = [PLUS, MINUS].map(c => mat(c, { transparent: true, opacity: 0.2, depthWrite: false }))
const part = [GOOD, BADC].map(c => mat(c, { transparent: true })) // drawn after the ghosts, so they aren't tinted
const aoMesh = [[mesh(solid[0]), mesh(solid[1])], [mesh(solid[0]), mesh(solid[1])]]
const field = [mesh(solid[0]), mesh(solid[1])]
const nuclei = [0, 1].map(() => { const n = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), new THREE.MeshBasicMaterial({ color: INK, depthTest: false, transparent: true })); n.renderOrder = 5; group.add(n); return n })
const axis = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.5, depthTest: false }))
axis.frustumCulled = false; axis.renderOrder = 4; group.add(axis)

const ISO = 0.04, cache = {}
function aoGeo(kind) {
  if (cache[kind]) return cache[kind]
  const o = shape(kind), s = sample((x, y, z) => psi(o, x, y, z), [-8.5, -8.5, -8.5], [8.5, 8.5, 8.5], 0.28)
  return cache[kind] = [1, -1].map(f => geo(surfaceNet(s.field, s.n, s.min, s.h, ISO, f)))
}
const shapes = () => orb.map(o => shape(o.kind, o.q, o.sign))
const between = () => orb[1].pos.map((x, i) => x - orb[0].pos[i])

function buildField(o, fine) {
  const [a, b] = shapes(), P = orb[0].pos, Q = orb[1].pos, pad = 6.5
  const min = P.map((x, i) => Math.min(x, Q[i]) - pad), max = P.map((x, i) => Math.max(x, Q[i]) + pad)
  const A = (x, y, z) => psi(a, x - P[0], y - P[1], z - P[2]), B = (x, y, z) => psi(b, x - Q[0], y - Q[1], z - Q[2])
  const n = 1 / Math.sqrt(Math.max(0.08, 2 + 2 * o.S))
  const f = view === 'combined' ? (x, y, z) => n * (A(x, y, z) + B(x, y, z)) : (x, y, z) => A(x, y, z) * B(x, y, z)
  const s = sample(f, min, max, fine ? 0.3 : 0.5), iso = view === 'combined' ? ISO : 0.0022
  field.forEach((m, i) => { m.geometry.dispose(); m.geometry = geo(surfaceNet(s.field, s.n, s.min, s.h, iso, i ? -1 : 1)); m.material = (view === 'combined' ? solid : part)[i] })
}

// --- Words
const WORDS = {
  sigma: ['Sigma overlap', 'The lobes meet head-on, along the line between the nuclei.'],
  pi: ['Pi overlap', 'The lobes meet above and below (or beside) the line between the nuclei, not on it.'],
  delta: ['Delta overlap', 'Two d orbitals meet face to face, four lobes at once.'],
}
function words(o) {
  const v = verdict(o)
  if (v.type === 'none') return ['No net overlap', {
    symmetry: 'Every bit of same-sign overlap is cancelled by an equal bit of opposite-sign overlap. Moving closer won’t help. Turning one might.',
    cancel: 'At this distance the same-sign and opposite-sign parts happen to cancel. Move a little and it returns.',
    distance: 'The orbitals are too far apart to feel each other.' }[v.why]]
  const [t, d] = WORDS[v.bond]
  return [`${t}, ${v.type}`, `${d} ${v.type === 'bonding' ? 'Same signs meet, so the wave builds up between the nuclei.' : 'Opposite signs meet, so the wave is cut between the nuclei.'}${v.mixed ? ' It’s tilted, so more than one kind is mixed in.' : ''}`]
}

// --- Curve and levels
const RMAX = 12
function drawCurve(o) {
  const [g, w, h] = ctx($('#curve')), [a, b] = shapes(), n = o.R > 1e-6 ? between().map(x => x / o.R) : [1, 0, 0]
  const X = r => 6 + r / RMAX * (w - 12), Y = s => h / 2 - s * (h / 2 - 7)
  g.strokeStyle = LINE; g.lineWidth = 1; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke()
  g.strokeStyle = INK; g.lineWidth = 2; g.beginPath()
  for (let i = 0; i <= 80; i++) { const r = Math.max(0.01, i / 80 * RMAX), s = overlap(a, b, n.map(x => x * r)).S; g[i ? 'lineTo' : 'moveTo'](X(r), Y(s)) }
  g.stroke()
  g.fillStyle = o.S > 0.01 ? GOOD : o.S < -0.01 ? BADC : SOFT; const x = X(Math.min(o.R, RMAX)), y = Y(o.S)
  g.strokeStyle = g.fillStyle; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill()
}
function drawLevels(o) {
  const [g, w, h] = ctx($('#mo')), s = Math.min(0.75, Math.abs(o.S)), mid = h * 0.6
  const lo = mid + h * 0.62 * s / (1 + s), hi = mid - h * 0.2 * s / (1 - s) - h * 0.08 * Math.min(1, s * 4)
  const line = (x, y, on, l = 40) => { g.strokeStyle = on ? INK : LINE; g.lineWidth = on ? 4 : 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke() }
  g.setLineDash([3, 4]); g.strokeStyle = LINE; g.lineWidth = 1
  for (const y of [lo, hi]) { g.beginPath(); g.moveTo(40, mid); g.lineTo(65, y); g.moveTo(105, y); g.lineTo(130, mid); g.stroke() }
  g.setLineDash([]); line(0, mid, true); line(130, mid, true)
  if (s < 0.01) line(65, mid, true); else { line(65, lo, o.S > 0); line(65, hi, o.S < 0) }
  $('#moText').textContent = (s < 0.01 ? 'Energy: nothing splits.' : `Energy: you’re holding the ${o.S > 0 ? 'lower, bonding' : 'upper, antibonding'} level.`) + ' A sketch that treats both atoms as equal in energy.'
}

function draw(still, isLit) {
  const o = overlap(...shapes(), between())
  orb.forEach((b, i) => aoGeo(b.kind).forEach((g, k) => {
    const m = aoMesh[i][k]; m.geometry = g; m.material = (view === 'overlap' ? ghost : isLit(i) ? lit : solid)[b.sign > 0 ? k : 1 - k]
    m.visible = view !== 'combined'; m.position.fromArray(b.pos); m.quaternion.fromArray(b.q); m.renderOrder = view === 'overlap' ? 2 : 0
  }))
  field.forEach(m => { m.visible = view !== 'orbitals'; m.renderOrder = 3 }); if (view !== 'orbitals') buildField(o, still)
  orb.forEach((b, i) => { nuclei[i].position.fromArray(b.pos); axis.geometry.attributes.position.setXYZ(i, ...b.pos) }); axis.geometry.attributes.position.needsUpdate = true
  const [t, y] = words(o); setText('#title', t)
  const why = view === 'overlap' ? `${y} Green is where signs match, purple where they clash.` : y
  setText('#why', why)
  $('#S').textContent = (Math.abs(o.S) < 0.005 ? 0 : o.S).toFixed(2).replace('-', '−'); $('#R').textContent = `${(o.R * 0.529177).toFixed(2)} Å`
  $('#dist').value = o.R; $('#dist').setAttribute('aria-valuetext', `${(o.R * 0.529177).toFixed(2)} ångström, overlap ${o.S.toFixed(2)}`)
  drawCurve(o); drawLevels(o)
  $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view))
  $$('.pick .kinds button').forEach(b => b.setAttribute('aria-pressed', orb[b.closest('.pick').dataset.side].kind === b.dataset.kind))
}

// --- Moves, shared by hands and mouse
const shift = (i, dx, dy) => { orb[i].pos = carry(orb[i].pos, dx, dy).map(x => Math.max(-9, Math.min(9, x))); touch() }
function turn(i, q) {
  const c = camQuat(), inv = [-c[0], -c[1], -c[2], c[3]]
  orb[i].q = slerp(ID, qmul(qmul(qmul(c, q), inv), orb[i].q), 1); touch()
}
// On letting go, a nearly straight orbital becomes exactly straight, so "zero" is really zero.
const NEAT = (() => {
  const gens = [rot(1, 0, 0, 90), rot(0, 1, 0, 90)], all = [ID], same = (a, b) => Math.abs(a.reduce((s, x, i) => s + x * b[i], 0)) > 0.999
  for (let i = 0; i < all.length; i++) for (const g of gens) { const q = qmul(g, all[i]); if (!all.some(p => same(p, q))) all.push(q) }
  return all.concat(...[[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => all.map(q => qmul(rot(...a, 45), q))))
})()
function neaten(i) {
  const o = orb[i], other = orb[1 - i]
  const ax = q => { const m = shape('2p', q).v; return m }
  let best = null, score = Math.cos(15 * Math.PI / 180)
  for (const q of NEAT) {
    const s = o.kind === '3dxy' ? 2 * Math.abs(o.q.reduce((t, x, k) => t + x * q[k], 0)) ** 2 - 1 : ax(o.q).reduce((t, x, k) => t + x * ax(q)[k], 0)
    if (s > score) { score = s; best = q }
  }
  if (best) o.q = best
  for (const k of [1, 2]) if (Math.abs(o.pos[k] - other.pos[k]) < 0.45) o.pos[k] = other.pos[k]
  touch()
}
const flip = i => { orb[i].sign *= -1; touch() }
$$('.pick').forEach(f => {
  const i = +f.dataset.side
  for (const k in KINDS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.kind = k; b.textContent = KINDS[k].label; b.onclick = () => { orb[i].kind = k; touch() }; f.querySelector('.kinds').append(b) }
  f.querySelector('[data-act=flip]').onclick = () => flip(i)
  f.querySelector('[data-act=turn]').onclick = () => { orb[i].q = qmul(rot(0, 0, 1, -45), orb[i].q); touch() }
})
$$('[data-view]').forEach(b => { b.onclick = () => { view = b.dataset.view; touch() } })
for (const [name, ka, qa, kb, qb, R] of PRESETS) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = name
  b.onclick = () => { Object.assign(orb[0], { kind: ka, q: qa, sign: 1, pos: [-R / 2, 0, 0] }); Object.assign(orb[1], { kind: kb, q: qb, sign: 1, pos: [R / 2, 0, 0] }); touch() }
  $('#presets').append(b)
}
$('#dist').addEventListener('input', e => {
  const to = between(), R = Math.hypot(...to), n = R > 1e-6 ? to.map(x => x / R) : [1, 0, 0], mid = orb[0].pos.map((x, i) => (x + orb[1].pos[i]) / 2)
  orb.forEach((o, i) => { o.pos = mid.map((m, k) => m + (i ? 1 : -1) * n[k] * Math.max(0.05, +e.target.value) / 2) }); touch()
})

let before = {}
export const overlapTopic = {
  grab(i) { before[i] = { pos: orb[i].pos, q: orb[i].q } }, cancel(i) { Object.assign(orb[i], before[i]); touch() },
  group, draw, shift, turn, release: neaten, tap: flip, base: 34,
  count: () => 2, usable: () => true, screenOf: i => screenPoint(orb[i].pos),
  meshes: () => (view === 'combined' ? [] : aoMesh.flatMap((p, i) => p.map(m => [m, i]))),
}
export const probe = { orb, get view() { return view }, overlap: () => overlap(...shapes(), between()) }
