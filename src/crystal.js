// Topic 3: crystal structures you can take an atom out of. Positions and numbers come from lattice.js.
import { THREE, $, $$, INK, PLUS, MINUS, scene, renderer, mat, touch, carry, cam, setText, view3, aimCamera } from './stage.js'
import { CRYSTALS, facts, block, walls, shares, neighbors, place } from './lattice.js'

const GOLD = '#e8b23a', LAYERS = [GOLD, MINUS, PLUS], FIT = 7.9 // the model fills a ball of this radius, whatever is shown
const group = new THREE.Group(); scene.add(group); renderer.localClippingEnabled = true
const up = p => [p[0], p[2], -p[1]] // crystallographers' z points up
const len = p => Math.hypot(...p), add = (a, b) => a.map((x, i) => x + b[i])
let key = 'fcc', style = 'balls', cells = 1, layers = false
let want = [0, 0, 0] // where the hand has carried the atom
let atoms = [], picked = -1, holder = -1, // holder: the number the hand or mouse took it by; a rebuild can renumber atoms
  was = null, back = null, version = 0, info = facts(key), scale = 1, middle = [0, 0, 0], clip = []

// --- Materials: one per color and mood, made once
const made = new Map()
function paint(color, mood, cut) {
  const id = color + mood + cut
  if (!made.has(id)) made.set(id, mat(color, { ...(mood === 'lit' ? { emissive: color, emissiveIntensity: 0.4 } : mood === 'faint' ? { transparent: true, opacity: 0.13, depthWrite: false } : mood === 'ghost' ? { transparent: true, opacity: 0.55 } : {}) }))
  const m = made.get(id); m.clippingPlanes = cut ? clip : null; return m
}
const flat = new Map()
const face = color => { if (!flat.has(color)) flat.set(color, new THREE.MeshStandardMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.32), roughness: 0.8, side: THREE.DoubleSide })); const m = flat.get(color); m.clippingPlanes = clip; return m }

// --- Pools of shapes
const ball = [new THREE.SphereGeometry(1, 40, 28), new THREE.SphereGeometry(1, 24, 16)], disc = new THREE.CircleGeometry(1, 48), stick = new THREE.CylinderGeometry(1, 1, 1, 10)
const pool = g => { const list = []; let used = 0; return { start() { used = 0 }, next() { if (!list[used]) { const m = new THREE.Mesh(g, undefined); m.frustumCulled = false; group.add(m); list.push(m) } const m = list[used++]; m.visible = true; return m }, end() { for (let i = used; i < list.length; i++) list[i].visible = false }, list } }
const balls = pool(ball[0]), ghosts = pool(ball[0]), discs = pool(disc)
const rods = new THREE.InstancedMesh(stick, mat('#8a9896'), 3000); rods.frustumCulled = false; group.add(rods)
const frame = [0.75, 0.25].map(o => { const l = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: o })); l.frustumCulled = false; group.add(l); return l })

// --- The model
const at = p => up(p).map((x, i) => (x - middle[i]) * scale)
const mode = () => (style === 'cut' && picked >= 0 ? 'touch' : style) // a picked atom is shown whole
const size = el => info.r[el] * scale * (mode() === 'balls' ? 0.42 : 1)
function build() {
  const c = CRYSTALS[key], n = cells, m = mode(); info = facts(key)
  const corners = [0, 1].flatMap(i => [0, 1].flatMap(j => [0, 1].map(k => up(place(c.cell, [i * n, j * n, k * n])))))
  middle = [0, 1, 2].map(i => corners.reduce((s, p) => s + p[i], 0) / 8)
  scale = FIT / (Math.max(...corners.map(p => len(p.map((x, i) => x - middle[i])))) + (m === 'cut' ? 0 : Math.max(...info.r) * (m === 'balls' ? 0.42 : 1)))
  const old = picked >= 0 ? atoms[picked].f.join() : ''
  atoms = block(key, n, m === 'cut').map(a => ({ ...a, pos0: a.pos, home: at(a.pos), pos: at(a.pos) }))
  picked = old ? atoms.findIndex(a => a.f.join() === old) : -1
  clip = walls(c, n).map(w => { const u = up(w.n); return new THREE.Plane(new THREE.Vector3(...u), (w.d + u.reduce((s, x, i) => s + x * middle[i], 0)) * scale + 0.002) })
  const edges = k => { const o = []; for (const [i, j] of [[0, 0], [0, 1], [1, 0], [1, 1]]) for (const p of [[[0, i, j], [1, i, j]], [[i, 0, j], [i, 1, j]], [[i, j, 0], [i, j, 1]]]) for (const q of p) o.push(...at(place(c.cell, q.map(x => x * k)))); return o }
  frame.forEach((l, i) => l.geometry.setAttribute('position', new THREE.Float32BufferAttribute(edges(i ? n : 1), 3)))
  frame[1].visible = n > 1; back = null; version++; touch()
}
// The atoms an atom touches in the endless crystal. Those outside the block are shown as ghosts.
function around(i) {
  const a = atoms[i], c = CRYSTALS[key]
  return neighbors(c, { f: a.f }).map(n => { const home = add(a.home, up(n.to).map(x => x * scale)), k = atoms.findIndex(b => len(b.home.map((x, j) => x - home[j])) < 0.01); return { k, home, el: n.el } })
}

// --- Drawing
const Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = (...p) => new THREE.Vector3(...p)
function rod(i, a, b, t) { const d = V(...b).sub(V(...a)), l = d.length(); Q.setFromUnitVectors(Y, d.normalize()); M.compose(V(...a).add(V(...b)).multiplyScalar(0.5), Q, V(t, l, t)); rods.setMatrixAt(i, M) }
const color = a => (layers && CRYSTALS[key].layers ? LAYERS[a.layer] : CRYSTALS[key].ions ? [GOLD, MINUS][a.el] : GOLD)
let bonds = [], bondsOf = -1, drawn = ''
function draw(still, isLit) {
  // Turning or zooming only moves the camera; the model is redone when something in it changed.
  const now = [version, layers, holder, picked, picked >= 0 ? atoms[picked].pos : '', holder >= 0 ? '' : atoms.reduce((s, a, i) => (isLit(i) ? s + i + ' ' : s), '')].join('|')
  if (now === drawn) return
  drawn = now
  const m = mode(), cut = m === 'cut', near = picked >= 0 ? around(picked) : [], close = new Set(near.map(n => n.k)), g = ball[atoms.length > 60 ? 1 : 0]
  balls.start(); ghosts.start(); discs.start()
  atoms.forEach((a, i) => {
    const o = balls.next(), lit = holder >= 0 ? i === picked : isLit(i), mood = lit || i === picked ? 'lit' : picked >= 0 && !close.has(i) ? 'faint' : 'plain'
    o.geometry = g; o.position.fromArray(a.pos); o.scale.setScalar(size(a.el) * (lit && m === 'balls' ? 1.12 : 1)); o.material = paint(color(a), mood, cut); o.renderOrder = mood === 'faint' ? 1 : 0
    // Sliced spheres are hollow: close each cut with a disc.
    if (cut) for (const w of clip) { const h = w.distanceToPoint(V(...a.pos)) - 0.002, r = size(a.el); if (Math.abs(h) > r - 1e-3) continue
      const s = discs.next(); s.position.fromArray(a.pos).addScaledVector(w.normal, -h); s.quaternion.setFromUnitVectors(V(0, 0, 1), w.normal); s.scale.setScalar(Math.sqrt(r * r - h * h)); s.material = face(color(a)) }
  })
  for (const n of near) if (n.k < 0) { const o = ghosts.next(); o.position.fromArray(n.home); o.scale.setScalar(size(n.el)); o.material = paint(color({ el: n.el, layer: 0 }), 'ghost', false) }
  balls.end(); ghosts.end(); discs.end()
  let used = 0
  if (picked >= 0) { const t = m === 'balls' ? 0.07 : 0.05; for (const n of near) rod(used++, atoms[picked].pos, n.k < 0 ? n.home : atoms[n.k].pos, t) }
  else if (m === 'balls') {
    if (bondsOf !== version) { bondsOf = version; bonds = []; const d = info.d * scale; for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) if (Math.abs(len(atoms[i].home.map((x, k) => x - atoms[j].home[k])) - d) < 0.01) bonds.push([i, j]) }
    for (const [i, j] of bonds) if (used < 3000) rod(used++, atoms[i].pos, atoms[j].pos, Math.min(...info.r) * scale * 0.05 + 0.02)
  }
  rods.count = used; rods.instanceMatrix.needsUpdate = true
  words(near)
}

// --- What can be taken: atoms not hidden behind another. Worked out once per view.
let seen = [], seenKey = ''
function look() {
  const k = [version, view3.az, view3.el, view3.zoom, ...view3.look, innerWidth, innerHeight, picked, picked >= 0 ? atoms[picked].pos : ''].join()
  if (k === seenKey) return
  seenKey = k
  const f = cam.getWorldDirection(V()), tall = 1 / (2 * Math.tan(cam.fov * Math.PI / 360)), wide = innerWidth / innerHeight
  seen = atoms.map(a => { const p = V(...a.pos), depth = f.dot(p.clone().sub(cam.position)), s = p.project(cam); return { x: (s.x + 1) / 2, y: (1 - s.y) / 2, depth, r: size(a.el) / depth * tall } })
  for (const s of seen) s.free = s.depth > 0 && !seen.some(o => o !== s && o.depth > 0 && o.depth < s.depth - 0.01 && Math.hypot((o.x - s.x) * wide, o.y - s.y) < o.r)
}

// --- Holding
function settle(i) { if (picked >= 0 && picked !== i) atoms[picked].pos = atoms[picked].home; back = null }
function grab(i) {
  was = { i: picked, moved: 0 }; settle(i); const whole = style === 'cut' && picked < 0, id = atoms[i].f.join(); picked = i
  if (whole) build() // sliced view has extra atoms: rebuild, keeping this one if it's in the block
  if (picked < 0) { const [x, y, z] = place(CRYSTALS[key].cell, id.split(',').map(Number)), far = a => Math.hypot(a.pos0[0] - x, a.pos0[1] - y, a.pos0[2] - z); picked = atoms.reduce((b, a, k) => (far(a) < far(atoms[b]) ? k : b), 0) } // its center was outside the cell: take the nearest one inside
  holder = i; want = atoms[picked].pos; version++; touch()
}
function drop() { holder = -1; const cutAgain = style === 'cut'; if (picked >= 0) atoms[picked].pos = atoms[picked].home; picked = -1; back = null; version++; if (cutAgain) build(); touch() }
function shift(i, dx, dy) {
  if (picked < 0 || i !== holder) return
  want = carry(want, dx, dy); if (was) was.moved += Math.hypot(dx, dy); touch()
}
function release(i) {
  if (picked < 0 || i !== holder) return
  holder = -1
  if (was && was.i === picked && was.moved < 0.02) return drop() // taking the same atom again without moving it puts it away
  back = { from: atoms[picked].pos, t0: performance.now(), ms: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 450 }; touch()
}
// The hand's wish, on a leash: the atom follows 1 to 1 at first, then ever less, and never gets further than 0.6 of the way to a neighbor.
function leash() { const h = atoms[picked].home, o = want.map((x, i) => x - h[i]), l = len(o), most = 0.6 * info.d * scale; return l < 1e-6 ? h : h.map((x, i) => x + o[i] / l * most * Math.tanh(l / most)) }
let ticked = 0
function tick() {
  const now = performance.now(), dt = Math.min(60, now - ticked); ticked = now
  // The camera gives 20 to 30 positions a second; glide between them so it doesn't look jumpy.
  if (holder >= 0 && picked >= 0 && was?.moved) {
    const a = atoms[picked], to = leash(), gap = len(to.map((x, i) => x - a.pos[i])); if (gap < 1e-4) return
    const k = gap < 0.004 ? 1 : 1 - Math.exp(-dt / 35); a.pos = a.pos.map((x, i) => x + k * (to[i] - x)); touch(); return
  }
  if (!back || picked < 0) return
  const x = Math.min(1, (performance.now() - back.t0) / back.ms), k = 1 - (1 - x) ** 3, a = atoms[picked]
  a.pos = x === 1 ? a.home : a.home.map((h, i) => back.from[i] + (h - back.from[i]) * k); if (x === 1) back = null
  touch()
}

// --- Words and numbers
const FRACTION = { 1: '', 2: ' × ½', 4: ' × ¼', 8: ' × ⅛' }, plural = { corner: 'corners', edge: 'edges', face: 'faces' }
const sumUp = s => s.map(x => (x.where === 'inside' ? `${x.n} inside` : `${x.n} ${x.n === 1 ? x.where : plural[x.where]}${FRACTION[x.part]}`)).join(' + ')
function words(near) {
  const c = CRYSTALS[key], f = info, s = shares(key), a = atoms[picked], name = el => (c.ions ? c.ions[el] : 'atom')
  setText('#title', c.name)
  setText('#why', a ? `${c.ions ? `This ${name(a.el)}` : 'This atom'} touches ${near.length} ${c.ions ? `${name(1 - a.el)} ions` : 'others'}.${near.some(n => n.k < 0) ? ' The pale ones belong to the cells next door.' : ''}${len(a.pos.map((x, i) => x - a.home[i])) > 0.05 ? ' It goes back when you let go.' : ''}`
    : layers && c.layers ? (key === 'fcc' ? 'Three layers, then it repeats: A, B, C. They stack along the diagonal from corner to corner.' : 'Two layers, then it repeats: A, B, A, B. They stack straight up.') : c.why)
  setText('#cCount', c.ions ? `${f.per[0]} ${c.ions[0]} and ${f.per[1]} ${c.ions[1]}` : `${f.count} ${f.count === 1 ? 'atom' : 'atoms'}`)
  setText('#cSum', s ? (c.ions ? s.map((x, el) => `${c.ions[el]}: ${sumUp(x)}`).join('. ') : sumUp(s[0])) : 'Corner pieces add up to 1, plus 1 inside. This cell is a third of the six-sided prism in textbooks.')
  setText('#cNear', String(f.touch[0])); setText('#cPack', `${Math.round(f.packing * 100)}%`)
  setText('#cEdge', c.edge || `${key === 'cscl' ? '1.15' : key === 'zns' ? '2.31' : '2'} × both radii`)
  $('#cRatioRow').hidden = !f.ratio; if (f.ratio) setText('#cRatio', f.ratio.toFixed(2))
  $('#ionKey').hidden = !c.ions; if (c.ions) { setText('#ion0', c.ions[0]); setText('#ion1', c.ions[1]) }
  $('#layerKey').hidden = !(layers && c.layers); $('#layerC').hidden = c.layers?.count !== 3
  $('#layers').disabled = !c.layers; $('#layers').setAttribute('aria-pressed', layers && !!c.layers); $('#putBack').hidden = picked < 0
  $$('[data-crystal]').forEach(b => b.setAttribute('aria-pressed', b.dataset.crystal === key)); $$('[data-style]').forEach(b => b.setAttribute('aria-pressed', b.dataset.style === style)); $$('[data-cells]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.cells === cells))
}

// --- Controls
const STYLES = { balls: 'Balls', touch: 'Real size', cut: 'Cut to the cell' }
const button = (to, text, data, value, act) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.dataset[data] = value; b.onclick = () => { act(); build() }; $(to).append(b) }
const clear = () => { holder = -1; if (picked >= 0) atoms[picked].pos = atoms[picked].home; picked = -1; back = null }
for (const [k, c] of Object.entries(CRYSTALS)) button('#crystals', c.name, 'crystal', k, () => { clear(); key = k })
for (const [k, t] of Object.entries(STYLES)) button('#styles', t, 'style', k, () => { clear(); style = k })
for (const n of [1, 2, 3]) button('#cells', n === 1 ? 'One' : `${n} × ${n} × ${n}`, 'cells', n, () => { clear(); cells = n })
$('#layers').onclick = () => { clear(); layers = !layers; if (layers && cells < 2) cells = 2; build() }
$('#putBack').onclick = drop
build()

export const crystal = { get atoms() { return atoms }, get picked() { return picked }, get state() { return { key, style, cells, layers } }, get seen() { look(); return seen },
  // Milliseconds of work for one turned frame, whatever the screen's own pace is.
  cost() { const t = []; for (let i = 0; i < 9; i++) { view3.az += 0.02; aimCamera(); const a = performance.now(); draw(false, () => false); look(); t.push(performance.now() - a) } touch(); return t.sort((a, b) => a - b)[4] } }
export const crystalTopic = {
  group, draw, tick, shift, turn() {}, grab, release, base: 44, count: () => atoms.length, usable: i => { look(); return !!seen[i]?.free }, screenOf: i => { look(); const s = seen[i]; return s ? [s.x, s.y] : [-9, -9] },
  // A grab that was really a zoom: back to how it was.
  cancel(h) { if (h !== holder) return; holder = -1; const i = was?.i ?? -1; if (i < 0) drop(); else { atoms[picked].pos = atoms[picked].home; picked = i; version++; touch() } },
  // Tap: the next way of showing it.
  tap() { clear(); const k = Object.keys(STYLES); style = k[(k.indexOf(style) + 1) % 3]; build() },
  meshes: () => balls.list.slice(0, atoms.length).map((m, i) => [m, i]),
}
