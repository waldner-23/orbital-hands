// Topic 2: ligands around a metal, and what their positions do to the five d orbitals.
import { THREE, $, $$, INK, scene, mat, solid, mesh, geo, touch, carry, screenPoint, setText } from './stage.js'
import { psi } from './orbitals.js'
import { surfaceNet, sample } from './surface.js'
import { readComplex } from './complex.js'
import { color } from './atoms.js'
import { ask } from './ask.js'
import { levels, fill, SHAPES, LIGANDS, LOOSE, nameShape, reach, toScene, SAME } from './ligandfield.js'

const L = 6.2 // a normal bond, in scene units
const group = new THREE.Group(); scene.add(group)
const len = p => Math.hypot(...p), unit = p => { const l = len(p) || 1; return p.map(x => x / l) }
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)

// Six ligands always exist; the ones a shape doesn't need are put away.
const lig = SHAPES.octahedral.dirs.map(d => ({ pos: d.map(x => x * L), out: false }))
let d = 6, spin = 'high', kind = 'sigma', shown = null, move = null, now = [], made = null // made: the compound someone typed in, if any
const complex = { lig, L, get levels() { return now }, get state() { return { d, spin, kind, shown, made } } }

// --- Shapes in the scene
const ball = new THREE.SphereGeometry(1, 32, 22), stick = new THREE.CylinderGeometry(1, 1, 1, 16)
const metal = mesh(group, mat('#3a4a4d', { roughness: 0.3 }), ball); metal.scale.setScalar(0.5)
const plain = mat('#e8b23a'), bright = mat('#e8b23a', { emissive: '#e8b23a', emissiveIntensity: 0.4 }), loose = mat('#8d9a98', { transparent: true, opacity: 0.45 })
const rod = mat('#8a9896'), balls = lig.map(() => { const m = mesh(group, plain, ball); m.scale.setScalar(0.62); return m }), rods = lig.map(() => mesh(group, rod, stick))
const skins = {}, skin = el => (skins[el] ||= [mat(color(el)), mat(color(el), { emissive: color(el), emissiveIntensity: 0.45 })])
const names = lig.map(() => { const el = document.createElement('span'); el.className = 'tag coordination'; el.setAttribute('aria-hidden', 'true'); el.hidden = true; document.body.append(el); return el })
const links = Array.from({ length: 10 }, () => mesh(group, rod, stick)) // two rods for each bridge of a chelate ring
const bar = (o, a, b, r) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), l = v.length(); o.visible = l > 1e-3; if (!o.visible) return; o.scale.set(r, l, r); o.position.fromArray(a.map((x, i) => (x + b[i]) / 2)); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(l)) }
const cloud = [mesh(group, solid[0]), mesh(group, solid[1])]
const axes = [['x', [1, 0, 0]], ['y', [0, 1, 0]], ['z', [0, 0, 1]]].map(([t, c]) => {
  const v = toScene(c), g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...v.map(x => -x * L * 1.32)), new THREE.Vector3(...v.map(x => x * L * 1.32))])
  group.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.22 })))
  const el = document.createElement('span'); el.className = 'axis coordination'; el.textContent = t; el.setAttribute('aria-hidden', 'true'); document.body.append(el)
  return { el, at: v.map(x => x * L * 1.4) }
})

// --- The d orbital in the middle. Rebuilt only when it changes.
let cloudKey = ''
function drawCloud(l, still) {
  const key = l.c.map(x => x.toFixed(still ? 3 : 2)).join() + still
  if (key === cloudKey) return
  cloudKey = key
  const o = { kind: '3dz2', l: 2, sign: 1, Q: l.Q }, R = 7.8, s = sample((x, y, z) => psi(o, x, y, z), [-R, -R, -R], [R, R, R], still ? 0.3 : 0.55)
  cloud.forEach((m, i) => { m.geometry.dispose(); m.geometry = geo(surfaceNet(s.field, s.n, s.min, s.h, 0.05, i ? -1 : 1)) })
}

// --- Ligands
const usable = i => !lig[i].out
const bound = () => lig.filter(l => !l.out && len(l.pos) < LOOSE * L)
function shift(i, dx, dy) {
  move = null
  const p = carry(lig[i].pos, dx, dy), r = len(p), k = Math.max(0.88 * L, Math.min(2.1 * L, r)) / (r || 1)
  lig[i].pos = p.map(x => x * k); touch()
}
// On letting go: a nearly normal bond length and a nearly ideal direction become exact.
const NEAT = [...[1, -1].flatMap(s => [[s, 0, 0], [0, s, 0], [0, 0, s]]), ...[1, -1].flatMap(a => [1, -1].flatMap(b => [1, -1].map(c => unit([a, b, c])))), ...[0, 60, 120, 180, 240, 300].map(a => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180), 0])].map(toScene)
function release(i) {
  const l = lig[i], r = len(l.pos), u = unit(l.pos), others = lig.filter((o, k) => k !== i && !o.out).map(o => unit(o.pos))
  const best = NEAT.filter(n => !others.some(o => dot(o, n) > 0.9)).reduce((a, n) => (dot(n, u) > dot(a, u) ? n : a), NEAT[0])
  const dir = dot(best, u) > Math.cos(9 * Math.PI / 180) ? best : u
  l.pos = dir.map(x => x * (Math.abs(r / L - 1) < 0.13 ? L : r)); touch()
}
// Glide to an ideal shape, each ligand taking the nearest free place, so the levels can be watched changing.
function setShape(key, placed) { // placed: ligand k goes to place k, for a compound with its own arrangement
  const free = lig.map((l, i) => i), jobs = []
  const pairs = placed ? SHAPES[key].dirs.map((n, k) => ({ k, i: k, n })) : SHAPES[key].dirs.flatMap((n, k) => lig.map((l, i) => ({ k, i, n, s: dot(unit(l.pos), n) - (l.out ? 3 : 0) }))).sort((a, b) => b.s - a.s), done = new Set()
  for (const p of pairs) if (!done.has(p.k) && free.includes(p.i)) { done.add(p.k); free.splice(free.indexOf(p.i), 1); jobs.push({ i: p.i, to: p.n, r1: L, stay: true }) }
  for (const i of free) if (!lig[i].out) jobs.push({ i, to: unit(lig[i].pos), r1: L * 2.1, stay: false })
  for (const j of jobs) { const l = lig[j.i]; if (l.out) { l.pos = j.to.map(x => x * L * 2.1); l.out = false } j.from = unit(l.pos); j.r0 = len(l.pos) }
  move = { jobs, t0: performance.now(), ms: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 900 }; touch()
}
function tick() {
  if (!move) return
  const x = Math.min(1, (performance.now() - move.t0) / move.ms), k = x * x * (3 - 2 * x)
  for (const j of move.jobs) {
    const a = Math.acos(Math.max(-1, Math.min(1, dot(j.from, j.to)))), s = Math.sin(a)
    const dir = x === 1 ? j.to : s < 1e-3 ? (dot(j.from, j.to) > 0 ? j.to : unit(j.from.map((v, i) => v * (1 - k) + j.to[i] * k + (i === 0 ? 0.01 : 0)))) : j.from.map((v, i) => (v * Math.sin((1 - k) * a) + j.to[i] * Math.sin(k * a)) / s)
    lig[j.i].pos = dir.map(v => v * (j.r0 + (j.r1 - j.r0) * k)); if (x === 1 && !j.stay) lig[j.i].out = true
  }
  if (x === 1) move = null
  touch()
}

// --- Level diagram: five real buttons, so each level can be clicked or reached by keyboard.
const box = $('#dlevels'), rows = [0, 1, 2, 3, 4].map(k => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i></i><u></u><span></span>'; b.onclick = () => { shown = now[k].name; touch() }; box.append(b); return b })
function drawLevels(occ) {
  const W = box.clientWidth, H = box.clientHeight, lo = Math.min(0, now[0].E), hi = Math.max(3.3, now[4].E), Y = E => H - 34 - (E - lo) / (hi - lo) * (H - 66)
  // Levels too close to read apart are drawn side by side.
  const sets = []; now.forEach((l, k) => { const s = sets.at(-1); if (s && Y(l.E) > Y(now[s[0]].E) - 40) s.push(k); else sets.push([k]) })
  const w = Math.min(62, W / Math.max(3, ...sets.map(s => s.length)))
  for (const s of sets) s.forEach((k, j) => {
    const b = rows[k], l = now[k]
    b.style.width = `${w}px`; b.style.left = `${W / 2 + (j - s.length / 2) * w}px`; b.style.top = `${Y(l.E) - 24}px`
    b.children[0].textContent = ['', '↑', '↑↓'][occ[k]]; b.children[2].textContent = l.pure > 0.8 ? l.name : 'mixed'
    b.setAttribute('aria-pressed', l === current()); b.setAttribute('aria-label', `${l.pure > 0.8 ? l.name : 'mixed orbital, mostly ' + l.name}, energy ${l.E.toFixed(2)}, ${occ[k]} electrons`)
  })
  box.style.setProperty('--free', `${Y(0)}px`)
}
const current = () => now.find(l => l.name === shown) || now[4]

const common = () => (!made ? kind : made.places.every(p => p.kind === made.places[0].kind) ? made.places[0].kind : null)
function about(l) {
  const at = bound().map(b => reach(l.Q, unit(b.pos))), head = at.filter(f => f.s * f.s > 0.6).length, some = at.filter(f => f.s * f.s > 0.08 && f.s * f.s <= 0.6).length
  const n = l.pure > 0.8 ? l.name : 'This mixed orbital', many = k => (k === 1 ? 'one ligand' : `${k} ligands`)
  if (!at.length) return 'With no ligands, all five d orbitals have the same energy.'
  if (head) return `Shown: ${n} points straight at ${many(head)}${some ? ` and partly at ${many(some)}` : ''}.`
  if (some) return `Shown: ${n} points partly at ${many(some)}.`
  return `Shown: ${n} points between the ligands.${common() === 'donor' ? ' Their filled p orbitals push it up a little from the side.' : common() === 'acceptor' ? ' Their empty orbitals pull it down from the side.' : ''}`
}

function draw(still, isLit) {
  const on = bound()
  now = levels(on.map(l => ({ n: unit(l.pos), r: len(l.pos) / L, ...(made && { epi: LIGANDS[made.places[lig.indexOf(l)]?.kind ?? kind].epi }) })), LIGANDS[kind].epi)
  // Two levels can both be "mostly" the same orbital when mixed; keep names distinct for picking.
  const seen = new Set(); for (const l of now) { if (seen.has(l.name)) l.name = ['dz²', 'dx²−y²', 'dxy', 'dxz', 'dyz'].find(n => !seen.has(n) && !now.some(o => o.name === n)); seen.add(l.name) }
  const l = current(), e = fill(now.map(x => x.E), d, spin)
  drawCloud(l, still)
  lig.forEach((g, i) => {
    const r = len(g.pos), held = isLit(i), free = r >= LOOSE * L; balls[i].visible = !g.out; rods[i].visible = !g.out && !free
    balls[i].position.fromArray(g.pos); const own = made?.places[i]; balls[i].material = free && !held ? loose : own ? skin(own.el)[held ? 1 : 0] : held ? bright : plain; balls[i].scale.setScalar(held ? 0.72 : 0.62)
    const t = Math.max(0.03, 0.13 * Math.min(1, (LOOSE * L - r) / (0.4 * L))); rods[i].scale.set(t, r, t); rods[i].position.fromArray(g.pos.map(x => x / 2))
    rods[i].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit(g.pos)))
  })
  metal.material.color.set(made ? '#5b6f78' : '#3a4a4d')
  const taken = []
  names.forEach((el, i) => { const own = made?.places[i], g = lig[i]; el.hidden = !own || g.out; if (el.hidden) return; if (el.textContent !== own.text) el.textContent = own.text; const r = len(g.pos), at = p => { const [x, y] = screenPoint(p); return [x * innerWidth, y * innerHeight] }, c = at(g.pos), o = at(g.pos.map(v => v * (1 + 1.25 / r))), far = Math.hypot(o[0] - c[0], o[1] - c[1]), k = far < 6 ? 0 : Math.max(1, 30 / far)
    taken[i] = k ? [c[0] + (o[0] - c[0]) * k, c[1] + (o[1] - c[1]) * k] : [c[0], c[1] - 30]; el.style.transform = `translate(${taken[i][0]}px, ${taken[i][1]}px) translate(-50%, -50%)` })
  links.forEach((o, i) => { const p = made?.links[i >> 1], [a, b] = p ? p.map(k => lig[k]) : []; o.visible = false; if (!p || a.out || b.out || len(a.pos) >= LOOSE * L || len(b.pos) >= LOOSE * L) return; const m = unit(a.pos.map((x, k) => x + b.pos[k])).map(x => x * L * 1.22); bar(o, i % 2 ? b.pos : a.pos, m, 0.13) })
  for (const a of axes) { const [x, y] = screenPoint(a.at); a.el.hidden = taken.some(t => t && Math.hypot(t[0] - x * innerWidth, t[1] - y * innerHeight) < 24); a.el.style.transform = `translate(${x * innerWidth}px, ${y * innerHeight}px) translate(-50%, -50%)` }
  const s = nameShape(on.map(b => unit(b.pos))), exact = s.key && s.off < 4 && on.every(b => Math.abs(len(b.pos) / L - 1) < 0.02)
  if (made) setText('#title', made.formula)
  else setText('#title', s.key && !exact && s.off < 4 ? `Stretched ${s.title.toLowerCase()}` : s.title)
  const flips = fill(now.map(x => x.E), d, 'high').unpaired !== fill(now.map(x => x.E), d, 'low').unpaired
  if (made) setText('#why', `${made.word}, d${high(d)}${flips ? `, ${spin} spin` : ''}. ${s.title}${made.shape === 'octahedral' && made.links.length && exact ? ' around the metal' : ''}. ${about(l)}`)
  else setText('#why', `${exact ? SHAPES[s.key].why + ' ' : ''}${about(l)}`)
  drawLevels(e.occ)
  const other = fill(now.map(x => x.E), d, spin === 'high' ? 'low' : 'high').unpaired
  setText('#spinText', `${e.unpaired} unpaired ${e.unpaired === 1 ? 'electron' : 'electrons'}, spin-only moment ${Math.sqrt(e.unpaired * (e.unpaired + 2)).toFixed(1)} BM.${other === e.unpaired ? ' High and low spin are the same here.' : ''}`)
  setText('#dn', `d${high(d)}`); $('#dcount').value = d
  $$('[data-shape]').forEach(b => b.setAttribute('aria-pressed', !!exact && b.dataset.shape === s.key))
  $$('[data-spin]').forEach(b => b.setAttribute('aria-pressed', b.dataset.spin === spin)); $$('[data-lig]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lig === common()))
}
const high = n => [...String(n)].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')

// --- Controls
const button = (to, text, key, value, act) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.dataset[key] = value; b.onclick = () => { act(); touch() }; $(to).append(b) }
for (const [k, s] of Object.entries(SHAPES)) button('#shapes', s.name, 'shape', k, () => { forget(); setShape(k) })
for (const [k, v] of Object.entries(LIGANDS)) button('#ligs', `${v.label}, like ${v.eg}`, 'lig', k, () => { forget(); kind = k })
for (const k of ['high', 'low']) button('#spins', `${k === 'high' ? 'High' : 'Low'} spin`, 'spin', k, () => { spin = k })
$('#dcount').addEventListener('input', e => { forget(); d = +e.target.value; touch() })
// Type a compound. Changing its metal, shape or ligands by the buttons turns it back into the plain model.
const typed = ask('#askMetal', text => {
  if (!text.trim()) return { error: 'Type a formula or a name first.' }
  const c = readComplex(text); if (!c) return { error: 'I see no metal with ligands there. Try [Co(NH3)6]3+, or look up molecules under Symmetry elements.' }
  if (c.error) return c
  made = c; d = c.d; spin = c.spin; shown = null; setShape(c.shape, true); return { note: c.notes.join(' ') }
})
function forget() { if (!made) return; made = null; typed.clear() }

export { complex }
let before = {}
export const coordinationTopic = {
  grab(i) { before[i] = lig[i].pos }, cancel(i) { if (before[i]) lig[i].pos = before[i]; touch() },
  group, draw, tick, shift, turn() {}, release, base: 44, usable, count: () => 6, screenOf: i => screenPoint(lig[i].pos),
  // Tap: show the next orbital up.
  tap() { shown = now[(now.indexOf(current()) + 1) % 5].name; touch() },
  meshes: () => balls.map((m, i) => [m, i]).filter(([, i]) => usable(i)),
}
