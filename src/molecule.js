// Topic 4: carry out a symmetry operation yourself. The maths is in symmetry.js.
import { THREE, $, $$, INK, PLUS, scene, mat, touch, carry, cam, screenPoint, setText } from './stage.js'
import { find, ringOf } from './build.js'
import { ask } from './ask.js'
import { color, size, isGroup } from './atoms.js'
import { MOLECULES, study, upright, center, bonds, rotate, reflect, dot, cross, len, unit } from './symmetry.js'

const group = new THREE.Group(); scene.add(group)
const R = 5.3, TAU = 2 * Math.PI, GOLD = '#e8b23a', DIGIT = n => (n === Infinity ? '∞' : [...String(n)].map(c => '₀₁₂₃₄₅₆₇₈₉'[c]).join(''))
const up = p => [p[0], p[2], -p[1]], add = (a, b, k = 1) => a.map((x, i) => x + k * b[i]), mul = (a, k) => a.map(x => x * k)

let thin = 1 // smaller balls and sticks when a big molecule has to fit
let key = 'ammonia', name = '', info, atoms = [], list = [], which = 0, all = false, numbers = true
// The operation so far: turned by a (radians), m of the way through the plane or center (0 to 1). want is the hand's, shown is what's drawn.
let want = { a: 0, m: 0 }, shown = { a: 0, m: 0 }, hold = null, play = null, said = ''
const op = () => list[which], step = e => TAU / e.n

// --- Shapes in the scene
const ball = new THREE.SphereGeometry(1, 36, 24), tube = new THREE.CylinderGeometry(1, 1, 1, 14), disc = new THREE.CircleGeometry(1, 72)
const rim = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 73 }, (_, i) => new THREE.Vector3(Math.cos(i * TAU / 72), Math.sin(i * TAU / 72), 0)))
const pool = make => { const items = []; let used = 0; return { items, start() { used = 0 }, next() { let o = items[used]; if (!o) { o = make(); o.frustumCulled = false; group.add(o); items.push(o) } used++; o.visible = true; return o }, end() { for (let i = used; i < items.length; i++) items[i].visible = false } } }
const balls = pool(() => new THREE.Mesh(ball)), ghosts = pool(() => new THREE.Mesh(ball)), rods = pool(() => new THREE.Mesh(tube)), poles = pool(() => new THREE.Mesh(tube)), sheets = pool(() => new THREE.Mesh(disc)), rims = pool(() => new THREE.LineLoop(rim))
const skins = {}, skin = el => (skins[el] ||= (c => ({ plain: mat(c), lit: mat(c, { emissive: el === 'C' ? '#7d9296' : c, emissiveIntensity: el === 'H' ? 0.25 : 0.45 }), ghost: mat(c, { transparent: true, opacity: 0.24, depthWrite: false }) }))(color(el)))
const rodSkin = mat('#8a9896'), poleSkin = [mat(INK), mat(INK, { transparent: true, opacity: 0.35 })]
const sheetSkin = [0.3, 0.1].map(opacity => new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })), rimSkin = [0.9, 0.4].map(opacity => new THREE.LineBasicMaterial({ color: '#a87812', transparent: true, opacity }))
const dotMark = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: PLUS, depthTest: false, transparent: true })); dotMark.scale.setScalar(0.26); dotMark.renderOrder = 9; group.add(dotMark)
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), V = p => new THREE.Vector3(...p)
function bar(o, a, b, r, skin) { const d = V(b).sub(V(a)), l = d.length(); o.visible = l > 1e-3; o.material = skin; o.scale.set(r, l, r); o.position.copy(V(a).add(V(b)).multiplyScalar(0.5)); if (l > 1e-3) o.quaternion.setFromUnitVectors(Y, d.divideScalar(l)) }
const span = (cls, text = '') => { const el = document.createElement('span'); el.className = `${cls} symmetry`; el.setAttribute('aria-hidden', 'true'); el.textContent = text; document.body.append(el); return el }
const mark = span('axis'), tags = []

// --- The operation
function move(p, s) {
  const e = op()
  if (e.kind === 'center') return mul(p, 1 - 2 * s.m)
  const q = s.a ? rotate(p, e.u, s.a) : p
  return s.m ? reflect(q, e.u, s.m) : q
}
const turns = e => e.kind === 'axis' || e.kind === 'improper'
const rest = () => ({ a: 0, m: 0 })
// Where the operation would come to rest from here: the nearest place the molecule looks the same.
function goal(s) {
  const e = op()
  if (e.kind === 'axis') return { a: e.n === Infinity ? s.a : Math.round(s.a / step(e)) * step(e), m: 0 }
  if (e.kind === 'improper') return s.m > 0.5 ? { a: Math.sign(s.a) * step(e), m: 1 } : rest()
  return { a: 0, m: s.m > 0.5 ? 1 : 0 }
}
const at = (s, t) => Math.abs(s.a - t.a) < 0.02 && Math.abs(s.m - t.m) < 0.01
// Landed: the atoms keep their new places, and the next operation starts from there.
function land(s) {
  const e = op(), moved = Math.abs(s.a) > 0.02 || s.m > 0.5
  if (moved) {
    atoms.forEach(a => { a.p = move(a.p, s) }); const deg = Math.round(Math.abs(s.a) * 180 / Math.PI)
    said = e.kind === 'axis' ? (e.n === Infinity ? 'Any angle at all works here.' : `Turned ${deg}°, and it looks the same.`) : e.kind === 'plane' ? 'Reflected, and it looks the same.' : e.kind === 'center' ? 'Pulled through the center, and it looks the same.' : `Turned ${deg}° and reflected, and it looks the same.`
    if (idle()) said = 'Every atom lies on this plane, so nothing moves. That counts as symmetry too.'
    else if (e.n !== Infinity) said += swapped()
  }
  want = rest(); shown = rest()
}
function swapped() {
  const n = atoms.filter(a => len(add(a.p, a.first, -1)) > 0.05 * R).length
  return !numbers ? '' : n ? ` ${n} of ${atoms.length} atoms are away from where they started.` : ' Every atom is back where it started.'
}

// --- By hand. The atom goes where the hand goes as far as the operation allows it.
const seen = (i, st) => { const [x, y] = screenPoint(move(atoms[i].p, st)); return [x * innerWidth / innerHeight, y] }
const off = (i, st) => { const q = seen(i, st); return (q[0] - hold.cur[0]) ** 2 + (q[1] - hold.cur[1]) ** 2 }
// Turn to where the held atom is nearest the hand, looking only a little way round so it never jumps to the far side.
// Seen edge-on, the circle folds back on itself: there it keeps going the way it was going.
function turnTo(i) {
  for (let round = 0; round < 4; round++) {
    const from = want.a; let best = from, least = Infinity
    for (const [half, n] of [[0.6, 20], [0.03, 10]]) { const mid = best; for (let k = -n; k <= n; k++) { const a = mid + half * k / n, c = off(i, { a, m: 0 }) + 2e-5 * Math.abs(a - from) - 4e-5 * (hold.dir || 0) * (a - from); if (c < least - 1e-9) { least = c; best = a } } }
    want.a = best; if (Math.abs(best - from) > 0.01) hold.dir = Math.sign(best - from); if (Math.abs(best - from) < 0.5) break
  }
}
function pushTo(i) { let best = 0, least = Infinity; for (let k = 0; k <= 100; k++) { const c = off(i, { a: want.a, m: k / 100 }); if (c < least) { least = c; best = k / 100 } } want.m = best }
const travel = i => { const p = seen(i, { a: want.a, m: 0 }), q = seen(i, { a: want.a, m: 1 }); return Math.hypot(p[0] - q[0], p[1] - q[1]) }
const flat = () => atoms.every(a => Math.abs(dot(a.p, op().u)) < 0.02 * R)
const idle = () => { const e = op(); if (e.n === 1) return false; const t = { a: e.n && e.n !== Infinity ? step(e) : 0, m: e.kind === 'axis' ? 0 : 1 }; return e.n !== Infinity && atoms.every(a => len(add(move(a.p, t), a.p, -1)) < 0.02 * R) }
const view = () => { const f = cam.getWorldDirection(new THREE.Vector3()); return [f.x, f.y, f.z] }
function turnBy(w) {
  const e = op(), f = view(), facing = Math.abs(dot(e.u, f)), h = hold
  if (facing > 0.8) { // looking along the axis: go around it
    const r = add(h.at, mul(e.u, dot(h.at, e.u)), -1), l = Math.max(len(r), 0.4 * R); return dot(cross(r, w), e.u) / (l * l)
  }
  const front = unit(add(mul(f, -1), mul(e.u, dot(f, e.u)))), way = cross(e.u, front) // the way the near side moves
  return h.sign * dot(w, way) / Math.max(h.r, 0.45 * R)
}
function pushBy(w) {
  const e = op(), f = view(), p = shownBase(hold.i), full = e.kind === 'center' ? mul(p, -2) : mul(e.u, -2 * dot(p, e.u))
  const flat = add(full, mul(f, dot(full, f)), -1), l = len(flat)
  if (l > 0.5 * R) return dot(w, flat) / (l * l)
  // This atom hardly moves on screen: use the direction of the whole pull, or sideways if it comes straight at you.
  hold.way ||= (() => { const n = e.kind === 'center' ? [0, 0, 0] : add(e.u, mul(f, dot(e.u, f)), -1); return len(n) > 0.35 ? unit(n) : l > 1 ? unit(flat) : null })()
  if (hold.way) { const d = dot(w, hold.way); if (!hold.push && Math.abs(d) > 1e-4) hold.push = Math.sign(d); return (hold.push || 1) * d / R }
  const side = cross(f, [0, 1, 0]), d = dot(w, unit(side)); if (!hold.push && Math.abs(d) > 1e-4) hold.push = Math.sign(d); return (hold.push || 1) * d / R
}
const shownBase = i => (op().kind === 'improper' ? rotate(atoms[i].p, op().u, want.a) : atoms[i].p)
function grab(i) {
  if (hold) return
  if (play) { land(play.to); play = null }
  const e = op(), p = atoms[i].p, r = e.u ? add(p, mul(e.u, dot(p, e.u)), -1) : p
  hold = { i, cur: seen(i, rest()), at: p, r: len(r), sign: dot(r, view()) > 0.15 * R ? -1 : 1 }; said = ''; touch() // an atom on the far side goes the other way
}
function shift(i, dx, dy) {
  if (hold?.i !== i) return
  const w = add(carry(hold.at, dx, dy), hold.at, -1), e = op()
  hold.cur = [hold.cur[0] + dx * innerWidth / innerHeight, hold.cur[1] - dy]
  const turn = () => (hold.r > 0.2 * R ? turnTo(i) : (want.a += turnBy(w))), push = () => (travel(i) > 0.05 ? pushTo(i) : (want.m = Math.max(0, Math.min(1, want.m + pushBy(w)))))
  if (e.kind === 'axis') turn()
  else if (e.kind !== 'improper') push()
  else { // first all the way round, then through the plane
    const most = step(e)
    if (Math.abs(want.a) !== most) { turn(); if (Math.abs(want.a) > most - 0.12) { want.a = Math.sign(want.a) * most; hold.way = hold.push = null; hold.pause = performance.now(); if (flat()) want.m = 1 } } // in a flat molecule the reflection moves nothing
    else if (performance.now() - hold.pause > 350) push()
  }
  hold.at = add(hold.at, w); touch()
}
function release(i) { if (hold?.i !== i) return; hold = null; glide(goal(want)) }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
function glide(to, ms = 350) { play = { from: { ...shown }, to, t0: performance.now(), ms: calm() ? 1 : ms }; want = { ...to }; touch() }
function perform() {
  hold = null; if (play) { land(play.to); play = null }
  const e = op(); said = ''; glide(e.kind === 'axis' ? { a: e.n === Infinity ? 1.2 : step(e), m: 0 } : e.kind === 'improper' ? { a: step(e), m: 1 } : { a: 0, m: 1 }, e.kind === 'improper' ? 2600 : 1400)
}
let ticked = 0
function tick() {
  const now = performance.now(), dt = Math.min(60, now - ticked); ticked = now
  if (play) {
    const x = Math.min(1, (now - play.t0) / play.ms), ease = v => v * v * (3 - 2 * v), { from, to } = play, two = op().kind === 'improper' && play.ms > 1000
    const ka = two ? ease(Math.min(1, x * 2)) : ease(x), km = two ? ease(Math.max(0, x * 2 - 1)) : ease(x) // turn first, then reflect
    shown = { a: from.a + (to.a - from.a) * ka, m: from.m + (to.m - from.m) * km }
    if (x === 1) { play = null; land(to) }
    touch()
  } else if (hold) {
    // A light catch near each match, and a glide between camera frames.
    const g = goal(want), e = op(), caught = e.n !== Infinity && Math.abs(want.a - g.a) < 0.09 && Math.abs(want.m - g.m) < 0.06 ? g : want
    if (Math.abs(caught.a - shown.a) + Math.abs(caught.m - shown.m) < 1e-4) return
    const k = 1 - Math.exp(-dt / 35); shown = { a: shown.a + k * (caught.a - shown.a), m: shown.m + k * (caught.m - shown.m) }; touch()
  }
}

// --- Drawing
function pole(e, strong) { const o = poles.next(), l = R * 1.32; bar(o, mul(e.u, -l), mul(e.u, l), strong ? 0.07 : 0.035, poleSkin[strong ? 0 : 1]) }
function sheet(e, strong) { for (const [p, s] of [[sheets, sheetSkin], [rims, rimSkin]]) { const o = p.next(); o.scale.setScalar(R * 1.22); o.quaternion.setFromUnitVectors(Z, V(e.u)); o.material = s[strong ? 0 : 1]; o.renderOrder = 3 } }
function draw(still, isLit) {
  const e = op(), busy = !!(hold || play), now = atoms.map(a => move(a.p, shown))
  for (const p of [balls, ghosts, rods, poles, sheets, rims]) p.start()
  atoms.forEach((a, i) => {
    const lit = hold ? hold.i === i : !play && isLit(i), o = balls.next(); o.position.fromArray(now[i]); o.material = skin(a.el)[lit ? 'lit' : 'plain']; o.scale.setScalar(size(a.el) * thin * (lit ? 1.12 : 1))
    if (busy) { const g = ghosts.next(); g.position.fromArray(a.p); g.material = skin(a.el).ghost; g.scale.setScalar(size(a.el) * thin * 1.04); g.renderOrder = 2 }
  })
  for (const b of info.bonds) {
    const p = now[b.i], q = now[b.j]
    if (b.order === 1) { bar(rods.next(), p, q, 0.13 * thin, rodSkin); continue }
    // The second line of a double bond lies in the plane of what's attached.
    const d = unit(add(q, p, -1)); let s = null
    for (const c of info.bonds) { if (c === b) continue; const [me, other] = [b.i, b.j].includes(c.i) ? [c.i, c.j] : [b.i, b.j].includes(c.j) ? [c.j, c.i] : []; if (me === undefined) continue; const v = add(now[other], now[me], -1), w = add(v, mul(d, dot(v, d)), -1); if (len(w) > 0.3) { s = unit(w); break } }
    s ||= unit(Math.abs(d[1]) < 0.9 ? cross(d, [0, 1, 0]) : cross(d, [0, 0, 1]))
    if (b.order === 3) for (const k of [-0.24, 0, 0.24]) bar(rods.next(), add(p, s, k * thin), add(q, s, k * thin), 0.07 * thin, rodSkin)
    else if (b.order === 2) for (const k of [-0.17, 0.17]) bar(rods.next(), add(p, s, k * thin), add(q, s, k * thin), 0.09 * thin, rodSkin)
    else { bar(rods.next(), p, q, 0.13 * thin, rodSkin); const l = len(add(q, p, -1)), mid = mul(add(p, q), 0.5), inn = b.ring ? unit(add(mul(b.ring.reduce((t, k) => add(t, now[k]), [0, 0, 0]), 1 / b.ring.length), mid, -1)) : s, out = (b.ring ? 0.42 : 0.3) * thin; bar(rods.next(), add(add(p, inn, out), d, 0.25 * l), add(add(q, inn, out), d, -0.25 * l), 0.05 * thin, rodSkin) }
  }
  list.forEach((x, i) => { const on = i === which; if (!on && !all) return; if (x.kind === 'axis') pole(x, on); else if (x.kind === 'plane') sheet(x, on); else if (x.kind === 'improper' && on) { pole(x, true); sheet(x, true) } })
  dotMark.visible = e.kind === 'center' || (all && list.some(x => x.kind === 'center'))
  for (const p of [balls, ghosts, rods, poles, sheets, rims]) p.end()
  // Labels
  const put = (el, p) => { const [x, y] = screenPoint(p); el.style.transform = `translate(${x * innerWidth}px, ${y * innerHeight}px) translate(-50%, -50%)` }
  mark.innerHTML = sign(e)
  const f = view(), side = e.kind === 'plane' ? unit(add([0, 1, 0], mul(e.u, e.u[1]), -1)) : null
  put(mark, e.kind === 'center' ? [0.75, 0.75, 0] : e.kind === 'plane' ? mul(len(add([0, 1, 0], mul(e.u, e.u[1]), -1)) > 0.2 ? side : unit(cross(e.u, f)), R * 1.33) : mul(e.u, R * 1.43 * (Math.abs(e.u[1]) > 0.05 ? Math.sign(e.u[1]) : dot(e.u, f) > 0 ? -1 : 1)))
  atoms.forEach((a, i) => {
    const el = tags[i] ||= span('tag'), group = isGroup(a.el), text = group ? a.el : a.el === 'link' ? '' : String(i + 1), covered = now.some((q, j) => j !== i && hides(q, size(atoms[j].el) * thin, now[i]))
    if (el.textContent !== text) el.textContent = text; el.hidden = !(numbers || group) || covered; el.dataset.dark = ['C', 'N', 'O', 'Br', 'I'].includes(a.el); if (!el.hidden) put(el, now[i])
  })
  for (let i = atoms.length; i < tags.length; i++) tags[i].hidden = true
  words()
}
function hides(q, r, p) { const o = cam.position, d = [p[0] - o.x, p[1] - o.y, p[2] - o.z], l = len(d), u = mul(d, 1 / l), v = [q[0] - o.x, q[1] - o.y, q[2] - o.z], k = dot(v, u); return k > 0 && k < l - 0.1 && len(add(v, u, -k)) < r }

// --- Words
const sub = s => `<sub>${s}</sub>`, sign = e => (e.kind === 'axis' ? `C${sub(e.n === Infinity ? '∞' : e.n)}` : e.kind === 'improper' ? `S${sub(e.n)}` : e.kind === 'center' ? 'i' : `σ${e.type ? sub(e.type) : ''}`)
const kindOf = e => [e.kind, e.n, e.type].join(), sets = () => { const m = new Map(); list.forEach((e, i) => { const k = kindOf(e); m.has(k) ? m.get(k).push(i) : m.set(k, [i]) }); return [...m.values()] }
const NAMES = e => ({ axis: 'rotation axis', plane: 'mirror plane', center: 'center of inversion', improper: 'turn, then reflect' })[e.kind]
function tell() {
  const e = op(), still = !turns(e) && idle(); if (still && (hold || play)) return 'Nothing moves: every atom lies on this plane.'
  const deg = Math.round(Math.abs(shown.a) * 180 / Math.PI), n = e.n && Math.round(360 / e.n)
  if (play?.ms > 1000) return e.kind === 'axis' ? `Turning, ${deg}°.` : e.kind === 'center' ? 'Pulling every atom through the center.' : shown.m || e.kind === 'plane' ? 'Reflecting through the plane.' : `First turning it ${n}°.`
  if (hold || play) {
    const g = goal(want), there = at(shown, g) && (Math.abs(g.a) > 0.02 || g.m > 0.5)
    if (e.kind === 'axis') return e.n === Infinity ? `Turned ${deg}°. Any angle works.` : there ? `Turned ${deg}°. It matches the pale copy.` : `Turned ${deg}°. It matches every ${n}°.`
    if (e.kind === 'improper') return there ? 'It matches the pale copy.' : deg < n - 1 ? `First turn it ${n}°. Now at ${deg}°.` : 'Now pull it through the plane.'
    return there ? 'It matches the pale copy.' : e.kind === 'plane' ? 'Pull it all the way through the plane.' : 'Pull it all the way through the center.'
  }
  if (said) return said
  if (e.n === 1) return 'This shape has no symmetry at all: only a full turn, 360°, brings it back.'
  if (idle()) return 'Every atom already lies on this plane, so reflecting moves nothing. That’s why flat molecules always have one.'
  if (e.kind === 'axis') return e.n === Infinity ? 'Drag an atom to turn it. Along a straight molecule, any angle works.' : `Drag an atom to turn it around the C${DIGIT(e.n)} axis. It should look the same after ${n}°.`
  if (e.kind === 'plane') return `Drag an atom to the other side of the mirror. The rest follows.${!e.type ? '' : e.type === 'h' ? ' This plane lies across the main axis.' : e.type === 'v' ? ' This plane contains the main axis.' : 'TO'.includes(info.group.letter) ? '' : info.group.sub.endsWith('h') ? ' This plane contains the main axis and passes between the outer atoms.' : ' This plane contains the main axis and runs between the C₂ axes.'}`
  if (e.kind === 'center') return 'Drag an atom through the middle to the opposite side. The rest follows.'
  return flat() ? `Drag an atom to turn it ${n}°. The reflection comes with it: this molecule is flat, so that part moves nothing.` : `Drag an atom to turn it ${n}°, then pull it through the plane. Only the two together count.`
}
let built = ''
function words() {
  setText('#title', name); setText('#why', tell())
  const id = [key, name, info.order, which, all, numbers].join(); if (id === built) return; built = id
  const g = info.group; $('#pg').innerHTML = `${g.letter}${sub(g.sub)}`
  $('#pgNote').textContent = `${info.order === Infinity ? 'Endless operations' : `${info.order} operations`}, counting “do nothing”. ${info.polar ? 'Polar' : 'Not polar'}, ${info.chiral ? 'chiral: no mirror, center or S axis.' : 'not chiral.'}`
  $('#ops').replaceChildren(...sets().map(ids => {
    const e = list[ids[0]], on = ids.includes(which), b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', on)
    b.innerHTML = `<b>${sign(e)}</b><span>${NAMES(e)}</span><i>${e.endless ? 'endless' : ids.length === 1 ? '' : on ? `${ids.indexOf(which) + 1} of ${ids.length}` : ids.length}</i>`
    b.onclick = () => { pick(on ? ids[(ids.indexOf(which) + 1) % ids.length] : ids[0]); requestAnimationFrame(() => requestAnimationFrame(() => $('#ops [aria-pressed=true]')?.focus())) }; return b
  }))
  $('#steps').replaceChildren(...[...g.steps, ['Point group', null]].flatMap(([q, a]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = q; if (a === null) d.innerHTML = `<b>${g.letter}${sub(g.sub)}</b>`; else d.textContent = a; return [t, d] }))
  $$('[data-molecule]').forEach(b => b.setAttribute('aria-pressed', b.dataset.molecule === key)); $('#showAll').setAttribute('aria-pressed', all); $('#numberAtoms').setAttribute('aria-pressed', numbers)
}

// --- Controls
function settle() { hold = null; if (play) { land(play.to); play = null } want = rest(); shown = rest() }
function pick(i) { settle(); which = i; said = ''; touch() }
function load(k) {
  typed?.clear(); show(k, MOLECULES[k].name, study(k))
}
function show(k, title, found) {
  hold = play = null; want = rest(); shown = rest(); key = k; name = title; info = found; which = 0; said = ''
  for (const b of info.bonds) if (b.order === 1.5) b.ring = ringOf(info.bonds, b)
  const s = R / Math.max(...info.atoms.map(a => len(a.p))); thin = Math.min(1, Math.max(0.3, s / 1.9)); atoms = info.atoms.map(a => { const p = up(a.p).map(x => x * s); return { el: a.el, p, first: p } }); list = info.list.map(e => (e.u ? { ...e, u: up(e.u) } : e)); touch()
}
for (const [k, m] of Object.entries(MOLECULES)) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = m.formula.replace(/[₀-₉]/g, c => `<sub>${'₀₁₂₃₄₅₆₇₈₉'.indexOf(c)}</sub>`); b.title = m.name; b.setAttribute('aria-label', m.name); b.dataset.molecule = k; b.onclick = () => load(k); $('#molecules').append(b) }
$('#perform').onclick = perform; $('#showAll').onclick = () => { all = !all; touch() }; $('#numberAtoms').onclick = () => { numbers = !numbers; if (said) said = ''; touch() }
// Type a compound: built here when the formula is enough, otherwise its shape comes from PubChem.
let typed = null
typed = ask('#askMolecule', async text => {
  const m = await find(text); if (m.error) return m
  if (m.key) { show(m.key, MOLECULES[m.key].name, study(m.key)); return { note: '' } }
  const found = upright(center(m.atoms), m.bonds || bonds(center(m.atoms))); show('', m.name, found); return { note: m.note }
})
load(key)

export const symmetry = { get atoms() { return atoms }, get list() { return list }, get which() { return which }, get shown() { return shown }, get busy() { return !!(hold || play) }, get holding() { return hold?.i ?? -1 }, get info() { return info }, R, pick, load, get name() { return name }, path: (i, s) => screenPoint(move(atoms[i].p, s)), settle() { if (hold) release(hold.i); settle() }, get want() { return want } }
export const symmetryTopic = {
  group, draw, tick, grab, shift, release, turn() {}, base: 44, tilt: 0.42, count: () => atoms.length, usable: () => true, screenOf: i => screenPoint(move(atoms[i].p, shown)),
  cancel(i) { if (hold?.i !== i) return; hold = null; glide(rest(), 200) },
  // Tap: the next element.
  tap() { const s = sets(), n = s.findIndex(x => x.includes(which)); pick(s[(n + 1) % s.length][0]) },
  meshes: () => balls.items.slice(0, atoms.length).map((m, i) => [m, i]),
}
