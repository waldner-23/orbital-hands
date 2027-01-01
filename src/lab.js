// Topic 5: a laboratory. One long bench with three places: titration, solutions, instruments.
// The chemistry is in solution.js, the glass and the instrument models in labware.js.
import { THREE, $, $$, INK, PLUS, MINUS, scene, mat, touch, cam, aimCamera, screenPoint, setText, view3, ctx2d } from './stage.js'
import { SAMPLES, INDICATORS, SOLIDS, FLASK, PIPETTE, pH, color, endpoint, result, need, molar, tint, vessel } from './solution.js'
import { SPECTRA, LOW, HIGH, DARK, RUN, PARTS, PEAK, absorbance, uvSample, detector, lcMg, fresh, stepUV, stepAAS, stepLC, aasResult, lcResult } from './instruments.js'
import { add, box, rod, glass, softMat, liquid, shadow, screen, hplc, aas, uvvis } from './labware.js'

const group = new THREE.Group(); scene.add(group)
const B = -5.4, STEP = 34 // bench height, and the walk from one place to the next
const PLACES = ['titration', 'solutions', 'instruments'], SIM = 'https://virtual-instrument-lab.pages.dev/'
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x) }, expo = (l, lo, hi) => (l <= 0 ? 0 : lo * (hi / lo) ** clamp(l))
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
let place = 0

// --- The room
const top = mat('#f2f5f3', { roughness: 0.75 }), wood = mat('#c9a878', { roughness: 0.8 }), pale = mat('#f3f5f3', { roughness: 0.6 }), trim = mat('#b9c7c6', { roughness: 0.6 }), dark = mat(INK, { roughness: 0.5 }), steel = mat('#93a3a4', { roughness: 0.35, metalness: 0.3 })
box(group, STEP * 2 + 46, 0.5, 13, top, STEP, B - 0.5, -1.2); box(group, STEP * 2 + 46, 1.1, 12.6, wood, STEP, B - 1.6, -1.3)
const at = PLACES.map((_, i) => { const g = new THREE.Group(); g.position.x = i * STEP; group.add(g); return g })

// --- State of the two experiments
const T = { sample: 'acetic', c: 0.1, ind: null, drops: 0, added: 0, mixed: 0, theta: 0, stir: false, swirl: 0, points: [], whole: false, said: '' }
const S = { solid: 'copper', boat: 0, load: 0, beaker: { solid: 0, g: 0, v: 0 }, pip: { g: 0, v: 0 }, A: { g: 0, v: 0 }, F: { g: 0, v: 0 }, poured: false, rinsed: false }
let M = fresh()
const goalG = () => need(S.solid)

// --- Things you can pick up. home and pos are the middle of the base; spout is where it pours from; they lean toward what they pour into.
const items = []
function item(id, st, x, y, o) {
  const g = new THREE.Group(); at[st].add(g)
  const it = { id, st, g, home: [x, y], pos: [x, y], shown: [x, y, 0, 0], held: false, roll: 0, level: 0, grip: [0, 1], reach: 4.2, max: 0, spout: () => [0, 0], to: () => [], ...o, i: items.length }
  const [w, h, dy = 0, dx = 0] = it.size; it.proxy = add(g, new THREE.BoxGeometry(w, h, w), new THREE.MeshBasicMaterial(), dx, dy + h / 2); it.proxy.visible = false; it.z = o.z ?? 0; it.shown[3] = it.z; g.position.set(x, y, it.z)
  items.push(it); return it
}
const NAMES = []
function name(st, x, text, y = B - 0.05, z = 2.6, of = null) { const el = document.createElement('span'); el.className = 'name lab'; el.setAttribute('aria-hidden', 'true'); document.body.append(el); NAMES.push({ el, st, p: [x + st * STEP, y, z], text, of }) }

// Titration
const DX = { phenolphthalein: -11, bromothymol: -8, methyl: -5.2 }, flaskHome = [0, B + 0.62], TAP = [0, 0.95]
const erl = vessel([[1.5, 0], [1.66, 0.2], [0.58, 2.8], [0.58, 3.7]], 70, 2.6)
const flask = item('flask', 0, ...flaskHome, { size: [3, 3.8], grip: [-0.9, 1.2] })
glass(flask.g, [[1.55, 0], [1.72, 0.2], [0.63, 2.82], [0.63, 3.62], [0.76, 3.74], [0.7, 3.8]])
const flaskLiquid = liquid(flask.g, erl), plume = add(flask.g, new THREE.SphereGeometry(1, 28, 18), softMat()); plume.renderOrder = 3
box(at[0], 4.2, 0.55, 3.6, pale, 0, B); box(at[0], 4.2, 0.07, 3.6, trim, 0, B + 0.55); shadow(at[0], 7, 5.4, 0, B); rod(at[0], 0.2, 0.12, dark, 1.6, B + 0.2, 1.8).rotation.x = Math.PI / 2
const bar = rod(flask.g, 0.09, 0.8, pale, 0, 0.1); bar.rotation.z = Math.PI / 2; bar.position.y = 0.14; bar.renderOrder = 1
// Buret: 0 at the top, 50 at the bottom
const ZERO = 6.75, FIFTY = 1.95, tubeY = v => ZERO + (FIFTY - ZERO) * v / 50
rod(at[0], 0.09, 13.4, steel, 2.3, B, -1.9); box(at[0], 3.4, 0.25, 2, dark, 2.6, B, -2.9)
for (const y of [5.6, 2.6]) { const a = box(at[0], 2.6, 0.16, 0.16, dark, 1.2, y, -1); a.rotation.y = 0.75; const ring = add(at[0], new THREE.TorusGeometry(0.34, 0.07, 10, 28), dark, 0, y + 0.08); ring.rotation.x = Math.PI / 2 }
glass(at[0], [[0.09, -1.02], [0.12, 0.3], [0.13, 1.5], [0.3, 1.85], [0.3, 7.15], [0.36, 7.2]].map(([r, y]) => [r, y]), { body: 0.08 })
const buretLiquid = add(at[0], new THREE.CylinderGeometry(0.255, 0.255, 1, 28), new THREE.MeshStandardMaterial({ color: '#8fb6bc', transparent: true, opacity: 0.55, depthWrite: false })); buretLiquid.renderOrder = 2
{ const p = []; for (let v = 0; v <= 50; v++) { const y = tubeY(v), w = v % 10 === 0 ? 0.3 : v % 5 === 0 ? 0.23 : 0.14; p.push(-0.27, y, 0.14, -0.27 + w, y, 0.31) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: INK })); l.renderOrder = 5; at[0].add(l) }
const tapBody = rod(at[0], 0.24, 0.9, pale, 0, TAP[1] - 0.45); tapBody.rotation.x = Math.PI / 2
const tap = item('tap', 0, ...TAP, { size: [1.6, 0.9, -0.45, 0.7], grip: [0, 0] })
const lever = new THREE.Group(); tap.g.add(lever); lever.position.z = 0.55; { const a = box(lever, 1.7, 0.34, 0.2, mat(PLUS), 0.62, -0.17); tap.lit = a.material; rod(lever, 0.27, 0.24, mat(PLUS), 0, -0.12).rotation.x = Math.PI / 2 }
const LEVER = 1.35, OPEN = 0.2 // radians before anything flows
const flowRate = () => (T.theta < OPEN ? 0 : expo((T.theta - OPEN) / (Math.PI / 2 - OPEN), 0.06, 1.7)) // mL a second
for (const [k, d] of Object.entries(INDICATORS)) {
  const c = `rgb(${(d.colors[0] ? d.colors[k === 'methyl' ? 1 : 0] : [236, 226, 228]).join()})`
  const it = item(k, 0, DX[k], B, { size: [1.3, 2.6], grip: [0, 1.2], max: 2.25, spout: () => [0, 2.62], to: () => (T.ind && T.ind !== k && T.added ? [] : [{ id: 'flask', side: -1, p: [flask.shown[0] - 0.25, flask.shown[1] + 3.85], in: flask }]) })
  add(it.g, new THREE.CylinderGeometry(0.56, 0.56, 1.35, 32), mat(c, { roughness: 0.35 }), 0, 0.72); rod(it.g, 0.6, 0.09, mat(c), 0, 0); rod(it.g, 0.3, 0.3, mat(c), 0, 1.4); rod(it.g, 0.36, 0.34, dark, 0, 1.66); add(it.g, new THREE.CylinderGeometry(0.06, 0.2, 0.62, 20), pale, 0, 2.3)
  box(it.g, 0.75, 0.6, 0.04, pale, 0, 0.42, 0.55); box(it.g, 0.5, 0.06, 0.02, dark, 0, 0.72, 0.58)
  shadow(at[0], 2.2, 2.2, DX[k], B); name(0, DX[k], () => d.name)
}
name(0, 0, () => (SAMPLES[T.sample].name), B - 0.05, 2.7)

// Solutions
const X = { jar: -10.6, scale: -6.9, beaker: -2.7, wash: 0.7, A: 4.3, F: 7.8, pip: 11 }, PAN = B + 1.02
const cup = vessel([[1.05, 0], [1.05, 2.7]], 90, 2.5), bulb = d => { const p = [[0.95 + d, 0]]; for (let i = 0; i <= 24; i++) { const y = 0.05 + 2.55 * i / 24, ball = Math.sqrt(Math.max(0, 1.3 ** 2 - (y - 0.93) ** 2)), t = smooth((y - 1.5) / 1.1); p.push([ball * (1 - t) + 0.27 * t + d, y]) } return [...p, [0.27 + d, 5]] }, volPro = bulb(0), vol = vessel(volPro, FLASK, 3.9), MARK = 3.9
rod(at[1], 0.95, 1.9, mat('#e3dccb', { roughness: 0.7 }), X.jar, B); rod(at[1], 0.98, 0.2, dark, X.jar, B + 1.75); box(at[1], 1.2, 0.8, 0.05, pale, X.jar, B + 0.5, 0.93); shadow(at[1], 3.6, 3.4, X.jar, B)
const jarPowder = add(at[1], new THREE.CylinderGeometry(0.8, 0.8, 0.05, 28), mat('#fff'), X.jar, B + 1.95)
const powderOf = () => [jarPowder, scoop, heap, sunk].forEach(m => m.material.color.set(SOLIDS[S.solid].powder))
box(at[1], 3.5, 0.72, 3.4, pale, X.scale, B); rod(at[1], 1.25, 0.12, steel, X.scale, B + 0.86); rod(at[1], 0.3, 0.2, dark, X.scale, B + 0.7); shadow(at[1], 5.4, 5, X.scale, B)
const readout = screen(at[1], 1.9, 0.46, X.scale + 0.45, B + 0.36, 1.72)
const volume = x => { const g = new THREE.Group(); g.position.set(x, B, 0); at[1].add(g); glass(g, [...bulb(0.045), [0.39, 5.08]]); const r = add(g, new THREE.TorusGeometry(0.315, 0.025, 8, 36), mat(PLUS), 0, MARK); r.rotation.x = Math.PI / 2; r.renderOrder = 5; shadow(at[1], 4, 3.8, x, B); return liquid(g, vol, 0.02) }
const liquidA = volume(X.A), liquidF = volume(X.F)
const spatula = item('spatula', 1, X.jar, B + 1.9, { size: [0.9, 3.4], grip: [0, 2.2], max: 0.62, spout: s => [-s * 0.1, 0.1], to: () => (S.load > 1e-5 ? [{ id: 'boat', side: -1, p: [X.scale, PAN + 0.75], ok: () => !boat.held && !boat.away }] : [{ id: 'jar', side: 1, p: [X.jar, B + 1.85], from: true }]) })
{ const h = rod(spatula.g, 0.07, 3.2, steel, 0, 0.4); h.rotation.z = -0.12; add(spatula.g, new THREE.SphereGeometry(0.34, 20, 12), steel, 0, 0.25).scale.set(1, 0.3, 0.8) }
const scoop = add(spatula.g, new THREE.SphereGeometry(0.3, 18, 12), mat('#fff'), 0, 0.33)
const boat = item('boat', 1, X.scale, PAN, { size: [2.4, 1.2], grip: [0, 0.5], max: 1.15, spout: s => [-s * 1.05, 0.42], to: () => [{ id: 'beaker', side: -1, p: [X.beaker - 0.3, B + 2.95], ok: () => !beaker.held }] })
{ const o = add(boat.g, new THREE.LatheGeometry([[0.55, 0.03], [0.9, 0.12], [1.08, 0.42]].map(p => new THREE.Vector2(...p)), 6), mat('#ffffff', { side: THREE.DoubleSide, roughness: 0.7 })); add(o, new THREE.CylinderGeometry(0.56, 0.56, 0.04, 6), mat('#ffffff'), 0, 0.03) }
const heap = add(boat.g, new THREE.ConeGeometry(1, 1, 28), mat('#fff', { roughness: 0.9 }))
const beaker = item('beaker', 1, X.beaker, B, { size: [2.3, 2.8], grip: [0, 1.3], max: 1.5, spout: s => [-s * 1.02, 2.72], to: () => (S.beaker.v > 0.56 ? [{ id: 'A', side: -1, p: [X.A, B + 5.05] }] : []) })
glass(beaker.g, [[1.02, 0], [1.1, 0.08], [1.1, 2.62], [1.18, 2.74]]); const beakerLiquid = liquid(beaker.g, cup), sunk = add(beaker.g, new THREE.ConeGeometry(1, 1, 28), mat('#fff', { roughness: 0.9 })); shadow(at[1], 3.6, 3.4, X.beaker, B)
{ const p = []; for (let v = 20; v <= 80; v += 20) p.push(-0.25, cup.level(v), 1.08, 0.25, cup.level(v), 1.08); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.6 })); l.renderOrder = 5; beaker.g.add(l) }
const wash = item('wash', 1, X.wash, B, { size: [1.8, 3.4], grip: [0, 1.3], max: 0.32, spout: s => [-s * 1.35, 3.25], to: () => [{ id: 'beaker', side: 1, p: [X.beaker + 0.5, B + 2.9], ok: () => !beaker.held }, { id: 'A', side: -1, p: [X.A, B + 5.05] }, { id: 'F', side: -1, p: [X.F, B + 5.05] }] })
rod(wash.g, 0.8, 2.1, mat('#dfeaec', { roughness: 0.4 })); add(wash.g, new THREE.CylinderGeometry(0.35, 0.8, 0.45, 32), mat('#dfeaec', { roughness: 0.4 }), 0, 2.32); rod(wash.g, 0.42, 0.35, mat(MINUS), 0, 2.5); box(wash.g, 1, 0.7, 0.04, mat(MINUS), 0, 0.8, 0.8)
const nozzle = add(wash.g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 2.8], [0, 3.3], [-0.35, 3.62], [-0.85, 3.55], [-1.35, 3.25]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 24, 0.07, 10), pale); shadow(at[1], 2.8, 2.8, X.wash, B)
const pipette = item('pipette', 1, X.pip, B + 0.5, { size: [1.1, 6.6], grip: [0, 3.4], reach: 6.2, to: () => (S.pip.v >= PIPETTE - 1e-6 || (S.pip.v > 0 && S.pip.out) ? [{ id: 'F', side: 1, p: [X.F, B + 5.1] }] : S.A.v > 12 ? [{ id: 'A', side: 1, p: [X.A, B + 0.5], from: true }] : []) })
const PIP = [[0.04, 0], [0.09, 0.5], [0.1, 2.2], [0.36, 2.6], [0.36, 3.7], [0.1, 4.1], [0.1, 6.4]], pipV = vessel(PIP, PIPETTE, 5)
glass(pipette.g, PIP, { body: 0.12 }); const pipLiquid = liquid(pipette.g, pipV, 0.01); rod(pipette.g, 0.3, 0.75, mat(PLUS), 0, 6.3); { const r = add(pipette.g, new THREE.TorusGeometry(0.11, 0.02, 8, 24), dark, 0, 5); r.rotation.x = Math.PI / 2 }
box(at[1], 1.9, 0.3, 1.9, dark, X.pip, B); rod(at[1], 0.06, 4.6, steel, X.pip + 0.7, B, -0.5); box(at[1], 0.8, 0.12, 0.3, steel, X.pip + 0.35, B + 4.4, -0.35); shadow(at[1], 3.2, 3.2, X.pip, B)
for (const [x, f] of [[X.jar, () => SOLIDS[S.solid].label], [X.scale, () => 'Balance'], [X.beaker, () => 'Beaker'], [X.wash, () => 'Water'], [X.A, () => 'Stock, 100 mL'], [X.F, () => 'Diluted, 100 mL'], [X.pip, () => 'Pipette, 10 mL']]) name(1, x, f)

// Instruments
const TOOLS = [
  { id: 'hplc', name: 'HPLC', make: hplc, x: -9.4, grip: [-0.25, 5.6], path: '#/sim', w: 7, h: 7.6, what: 'Separates what’s dissolved in a sample and measures each part. Its simulator lets you set the column, mobile phase and flow, then inject.' },
  { id: 'aas', name: 'Flame AAS', make: aas, x: 0.4, grip: [2.55, 4.1], path: '#/sim/aas', w: 8, h: 5, what: 'Measures one metal at a time by the light its atoms absorb in a flame. Its simulator covers lamps, flames, standards and interferences.' },
  { id: 'uvvis', name: 'UV-Vis', make: uvvis, x: 9.6, grip: [-1.7, 2.5], path: '#/sim/uvvis', w: 6.4, h: 3.2, what: 'Measures how much light a colored or UV-absorbing solution takes in. Its simulator covers blanks, scans and Beer’s law.' },
]
let tool = null
for (const t of TOOLS) { const it = item(t.id, 2, t.x, B, { size: [t.w * 0.9, t.h], grip: [0, t.h * 0.45], fixed: true }); t.model = t.make(it.g); t.it = it; shadow(at[2], t.w * 1.4, 7, t.x, B); name(2, t.x, () => t.name, B - 0.05, 3.2) }

// What you put in them. Each stands in front of its instrument; near the right spot it goes in, and stays when you let go.
const FRONT = 3.2, TOOL = Object.fromEntries(TOOLS.map(t => [t.id, t]))
const yours = () => { const o = S.F.v > 1 ? S.F : S.A.v > 1 ? S.A : null; return o && { s: S.solid, c: conc(o) } }
const clear = (c, o = 0.6) => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: o, roughness: 0.2 })
function load(id, of, dx, label, slot, o) { const t = TOOL[of], it = item(id, 2, t.x + dx, B, { z: FRONT, of, label, reach: 2.6, to: () => [{ id: of, side: 1, p: [t.x + slot[0], B + slot[1]], z: slot[2], dock: true }], ...o }); shadow(at[2], 1.5, 1.4, t.x + dx, B, FRONT); name(2, t.x + dx, () => label, B - 0.05, FRONT + 1, of); return it }
for (const [id, dx, label, c] of [['standard', -2.4, 'Standard', '#9fc3dc'], ['tablet', 0.2, 'Tablet', '#ecdcb0']]) { const it = load(id, 'hplc', dx, label, [-1.11, 3.38, 1.95], { size: [1, 1.2], grip: [0, 0.5] }); rod(it.g, 0.27, 0.62, clear(c, 0.85)).renderOrder = 2; rod(it.g, 0.2, 0.2, mat(id === 'tablet' ? PLUS : MINUS), 0, 0.62) }
for (const [id, dx, label, s] of [['blank', -3.9, 'Blank', 0], ['two', -2.5, '2 mg/L', 0.25], ['four', 2.2, '4 mg/L', 0.5], ['unknown', 3.6, 'Unknown', 0.35]]) { const it = load(id, 'aas', dx, label, [-0.2, 0.25, 2.5], { reach: 2, size: [1, 1.4], grip: [0, 0.6] }); glass(it.g, [[0.36, 0], [0.4, 0.06], [0.4, 1.15]]); rod(it.g, 0.35, 0.75, clear(new THREE.Color('#b9d2d6').lerp(new THREE.Color('#3f8fd0'), s), 0.75), 0, 0.03).renderOrder = 2; box(it.g, 0.5, 0.26, 0.03, mat(id === 'unknown' ? PLUS : '#f3f5f3'), 0, 0.25, 0.4) }
const fill = {}
for (const [id, dx, label] of [['water', -2.7, 'Water'], ['mystery', -1.3, 'KMnO₄'], ['yours', 0.1, 'Yours']]) { const it = load(id, 'uvvis', dx, label, [1.6, 2, 0.5], { size: [1, 1.5], grip: [0, 0.7] }); fill[id] = box(it.g, 0.5, 0.95, 0.5, clear('#a9c6ca', 0.4), 0, 0.05); fill[id].renderOrder = 2; box(it.g, 0.6, 1.35, 0.6, clear('#dfeaec', 0.3)).renderOrder = 3; box(it.g, 0.6, 0.1, 0.6, mat(PLUS), 0, 1.3) }
const knob = item('flame', 2, TOOL.aas.x + 2.55, B + 1.9, { z: 1.85, of: 'aas', knob: true, size: [1, 0.8], grip: [0, 0.3] }); { const k = rod(knob.g, 0.3, 0.25, mat(PLUS), 0, 0.15); k.rotation.x = Math.PI / 2; box(knob.g, 0.08, 0.5, 0.06, pale, 0, 0.03, 0.15) } name(2, TOOL.aas.x + 2.55, () => (M.aas.flame ? 'Flame on' : 'Flame off'), B + 3.1, 1.9, 'aas')
const vials = items.filter(i => i.of && !i.knob), inside = of => vials.find(i => i.of === of && (i.over || i.docked)), idIn = of => inside(of)?.id ?? null
const eject = of => { for (const v of vials) if (v.of === of) v.docked = v.over = false }
function putIn(it) { const was = it.docked; eject(it.of); it.docked = !was; touch() }
function toggleFlame() { M.aas.flame = !M.aas.flame; touch() }

// --- Walking
let fly = null
function spot(p, t) { return t ? { look: [p * STEP + t.x, B + t.h / 2 - (t.id === 'hplc' ? 0.5 : 0), 0], base: t.id === 'hplc' ? 29 : 27 } : { look: [p * STEP + (p === 1 ? 0.3 : p === 0 ? -2.6 : 0), p === 0 ? 0.45 : 0, 0], base: 42 } }
function goTo(p, t = null, now = false) {
  p = clamp(p, 0, PLACES.length - 1); for (const it of items) if (it.held) drop(it); auto = null
  place = p; tool = t; const to = spot(p, t); document.body.dataset.place = PLACES[p]
  glide(to, now ? 1 : 900); T.said = ''; labTopic.home = to.look; labTopic.base = to.base; touch()
  if (now) moveView(1)
}
const glide = (to, ms, wide) => { fly = { from: { look: [...view3.home], base: view3.base, off: wide && { zoom: view3.zoom, look: view3.look.map((v, i) => v - view3.home[i]) } }, to, t: 0, ms: calm() ? 1 : ms } }
// Zoomed in, a bottle and what it pours into don't fit on the screen together: step back, with the bottle still in your fingers.
const seen = ([x, y]) => x > 0.05 && x < 0.95 && y > 0.06 && y < 0.94 - $('#deck').offsetHeight / innerHeight
function stepBack(it) { if (view3.zoom < 0.97 && it.to().some(r => !seen(screenPoint([r.p[0] + it.st * STEP, r.p[1] + 1.2, 0])))) glide(spot(place, tool), 500, true) }
function keepInHand() { const it = items.filter(i => i.held && i !== tap && !i.fixed && !i.knob); if (!it.length) return; aimCamera(); for (const i of it) { const p = onBench(i.cur, i.z); if (p) i.pos = [p[0] - i.st * STEP, p[1]] } }
function moveView(dt) {
  if (!fly) return
  fly.t += dt * 1000; const k = smooth(fly.t / fly.ms), look = fly.from.look.map((a, i) => a + k * (fly.to.look[i] - a))
  view3.look = view3.look.map((v, i) => v + look[i] - view3.home[i]); view3.home = look; view3.base = fly.from.base + k * (fly.to.base - fly.from.base)
  const o = fly.from.off; if (o) { view3.zoom = o.zoom + k * (1 - o.zoom); view3.look = look.map((v, i) => v + o.look[i] * (1 - k)) }
  keepInHand()
  if (fly.t >= fly.ms) fly = null; touch()
}
// An open-hand swipe walks along the bench. The view follows the hand, as when sliding: swipe left to go right.
let swept = 0, sweptAt = 0, clock = 0
function walk(dx) { const now = clock * 1000; if (now - sweptAt > 400) swept = 0; if (swept === null) { sweptAt = now; return } sweptAt = now; swept += dx; if (Math.abs(swept) > (tool ? 0.5 : 0.16)) /* at an instrument your hand goes back and forth for vials: only a real swipe leaves */ { const p = place - Math.sign(swept); swept = null; if (tool) goTo(place); else if (p >= 0 && p < PLACES.length) goTo(p) } }

// --- Moving by hand: the pinch point's move on screen becomes a move in the plane of the glassware.
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3()
const onBench = ([x, y], z = 0) => { plane.constant = -z; ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), cam); return ray.ray.intersectPlane(plane, hit) ? [hit.x, hit.y] : null }
const world = it => { const g = it.fixed && tool?.it === it ? tool.grip : it.grip; return [it.shown[0] + g[0] + it.st * STEP, it.shown[1] + g[1], it.z ? it.shown[3] : 0] } // walked up to, you take the instrument by its screen
const tapEnd = () => [TAP[0] + LEVER * Math.cos(T.theta), TAP[1] - LEVER * Math.sin(T.theta), 0.6]
const screenOf = i => screenPoint(items[i] === tap ? tapEnd() : world(items[i]))
function grab(i) {
  const it = items[i]; auto = null; T.said = ''; it.held = true; it.roll = 0; it.moved = 0
  it.cur = screenPoint(it === tap ? [...tapEnd().slice(0, 2), 0] : [it.shown[0] + it.st * STEP, it.shown[1], it.z ? it.shown[3] : 0]); it.pos = it.shown.slice(0, 2); it.docked = it.over = false; if (it !== tap && it !== flask && !it.fixed) stepBack(it)
  if (it === tap) it.lever = [2.4 * LEVER * Math.cos(T.theta), 2.4 * LEVER * Math.sin(T.theta)] // a longer lever than it looks, for a finer touch
  if (it === spatula && S.load < 1e-5) S.load = 0.45 * goalG()
  touch()
}
function shift(i, dx, dy) {
  const it = items[i]; if (!it.held) return
  it.moved += Math.hypot(dx, dy); const was = onBench(it.cur, it.z); it.cur = [it.cur[0] + dx, it.cur[1] - dy]; const now = onBench(it.cur, it.z); if (!was || !now) return
  const mx = now[0] - was[0], my = now[1] - was[1]
  if (it.fixed || it.knob) return
  if (it === tap) { it.lever = [it.lever[0] + mx, it.lever[1] - my]; turnTap(); return touch() }
  it.pos = [clamp(it.pos[0] + mx, -13, 13), it.pos[1] + my]
  if (it === flask) { it.pos = [clamp(it.pos[0], -0.75, 0.75), clamp(it.pos[1], flaskHome[1], flaskHome[1] + 0.35)]; T.swirl = Math.min(1, T.swirl + Math.hypot(mx, my) * 0.35) }
  touch()
}
function turnTap() { const [x, y] = tap.lever; T.theta = clamp((Math.hypot(x, y) < 0.3 ? T.theta : Math.max(x, y) < 0 ? (y > x ? Math.PI / 2 : 0) : Math.atan2(y, x)) + tap.roll, 0, Math.PI / 2) }
// The wrist: rolling the hand tips what it holds, or turns the tap.
function turn(i, q) {
  const it = items[i]; if (!it.held || it.fixed) return
  it.roll += 2 * Math.atan2(q[2], q[3]) * -1; it.roll = Math.atan2(Math.sin(it.roll), Math.cos(it.roll)) // clockwise is positive
  if (it === tap) turnTap(); touch()
}
function drop(it) { it.held = false; it.level = 0; it.roll = 0; it.rec = null; if (it === tap && T.theta < OPEN + 0.06) T.theta = 0; if (it.over) { eject(it.of); it.docked = true } touch() }
function release(i) { const it = items[i]; if (!it.held) return; drop(it); if (it.fixed && it.moved < 0.12) pickTool(TOOLS.find(t => t.it === it)); if (it.knob && it.moved < 0.12) toggleFlame() }
function tapped(i) {
  const it = items[i]
  if (it === tap) { if (T.theta > 0) T.theta = 0; else addTitrant(0.05, true) } else if (it === wash) { const to = fillStep(); if (to) pourWater(to, 0.05) } else if (it.knob) toggleFlame(); else if (it.of) putIn(it); else if (it.fixed) openSim(TOOLS.find(t => t.it === it))
  touch()
}
const pickTool = t => goTo(2, tool === t ? null : t)

// --- What pours, and how fast
const drops = [], dropGeo = new THREE.SphereGeometry(0.085, 14, 10)
for (let i = 0; i < 24; i++) { const o = add(group, dropGeo, new THREE.MeshStandardMaterial({ roughness: 0.2 })); o.visible = false; drops.push({ o, on: false }) }
const streams = [0, 1, 2].map(() => { const o = add(group, new THREE.CylinderGeometry(1, 1, 1, 12), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.75, roughness: 0.2 })); o.visible = false; return o }); let flowing = 0
const css3 = c => new THREE.Color().setRGB(...c.rgb.map(v => v / 255), THREE.SRGBColorSpace).lerp(new THREE.Color('#8fb0b5'), 1 - c.strength)
function fall(x, y, to, c, size = 1, spread = 0) { const d = drops.find(d => !d.on); if (!d) return; d.on = true; d.v = 0; d.to = to; d.o.visible = true; d.o.scale.setScalar(size); d.o.position.set(x + (Math.random() - 0.5) * spread, y, (Math.random() - 0.5) * spread); d.o.material.color.copy(c) }
function stream(x, y, to, c, rate) { const o = streams[flowing++]; if (!o || y <= to) return; o.visible = true; const r = 0.035 + 0.012 * Math.sqrt(rate); o.scale.set(r, y - to, r); o.position.set(x, (y + to) / 2, 0); o.material.color.copy(c) }
const due = {}
// Slow flow leaves as whole drops of 0.05 mL, fast flow as a stream.
function emit(key, rate, dt, x, y, to, c) {
  if (rate <= 0) return 0
  if (rate > 0.5) { stream(x, y, to, c, rate); return rate * dt }
  due[key] = (due[key] || 0) + rate * dt; if (due[key] < 0.05) return 0
  due[key] -= 0.05; fall(x, y, to, c); return 0.05
}
const WATER = { rgb: [143, 176, 181], strength: 1 }
function addTitrant(v, show) {
  if (v <= 0) return; v = Math.min(v, 50 - T.added); if (v <= 1e-9) { T.theta = 0; return } // run dry
  T.added += v; T.said = ''; if (show) fall(0, -0.1, flask.shown[1] + erl.level(volume0()), css3(WATER)); touch()
}
const volume0 = () => SAMPLES[T.sample].take + T.added
const conc = o => molar(S.solid, o.g, o.v), surface = o => B + vol.level(o.v)
function pourWater(id, v) { const o = id === 'beaker' ? S.beaker : S[id]; const room = (id === 'beaker' ? 85 : vol.holds - 0.5) - o.v; v = Math.min(v, Math.max(0, room)); if (S.poured && id === 'beaker' && v) S.rinsed = true; o.v += v; touch(); return v }
function act(it, rec, l, dt) {
  const x = rec.p[0] + it.st * STEP, y = rec.p[1]
  if (it.st === 0) { // indicator
    const id = it.id; if (T.ind !== id) { T.ind = id; T.drops = 0 }
    const c = color(id, id === 'methyl' ? 3.7 : 5); if (emit(id, 0.05 * (1 + 2 * l), dt, x, y, flask.shown[1] + erl.level(volume0()), css3(c.strength > 0.5 ? c : WATER)) && T.drops < 3) { T.drops++; T.said = '' }
    return
  }
  const G = goalG()
  if (it === spatula) {
    if (rec.from) { S.load = Math.min(0.45 * G, S.load + G * 1.5 * dt); if (S.load < 0.44 * G) return; return }
    const m = Math.min(S.load, expo(l, 0.002, 0.5) * G * dt); S.load -= m; S.boat += m; if (Math.random() < 0.2 + 0.6 * l) fall(x, y, PAN + 0.3, new THREE.Color(SOLIDS[S.solid].powder), 0.45, 0.3)
  } else if (it === boat) { const m = Math.min(S.boat, expo(l, 0.05, 1.4) * G * dt); S.boat -= m; if (S.boat < 1e-6) S.boat = 0; if (m && Math.random() < 0.7) fall(x, y, B + 0.2, new THREE.Color(SOLIDS[S.solid].powder), 0.6, 0.6); S.beaker.solid += m }
  else if (it === beaker) {
    const b = S.beaker, v = Math.min(b.v - 0.5, vol.holds - 1 - S.A.v, emit('beaker', expo(l, 0.4, 16), dt, x, y, surface(S.A), css3(tint(S.solid, conc(b))))); if (v <= 0) return
    const f = v / b.v; S.A.g += (b.g + b.solid) * f; b.g -= b.g * f; b.solid -= b.solid * f; b.v -= v; S.A.v += v; S.poured = true
  } else if (it === wash) { const o = rec.id === 'beaker' ? S.beaker : S[rec.id]; pourWater(rec.id, emit('wash', expo(l, 0.12, 14), dt, x, y, rec.id === 'beaker' ? B + cup.level(o.v) : surface(o), css3(WATER))) }
  else if (it === pipette) {
    const p = S.pip
    if (rec.from) { const v = Math.min(PIPETTE - p.v, 4 * (0.3 + l) * dt); p.g += S.A.g * v / S.A.v; S.A.g -= S.A.g * v / S.A.v; S.A.v -= v; p.v += v; if (p.v > PIPETTE - 1e-6) { p.v = PIPETTE; p.out = false } } else { const v = Math.min(p.v, emit('pip', expo(l, 0.8, 5), dt, x, y, surface(S.F), css3(tint(S.solid, conc(p))))); if (v > 0) { const f = v / p.v; S.F.g += p.g * f; p.g -= p.g * f; p.v -= v; S.F.v += v; p.out = p.v > 1e-6; if (!p.out) p.v = p.g = 0 } }
  }
}
// Which step of the solution are we on? Read from the bench itself, so it's right however you got there.
function stage() {
  const b = S.beaker, G = goalG()
  if (!S.poured) {
    if (S.boat < 0.985 * G && b.solid + b.g < 1e-6) return 'weigh'
    if (S.boat > 0) return 'tip'
    if (b.v < 30) return 'water'; if (b.solid > 1e-6) return 'dissolve'; return 'pour'
  }
  if (b.v > 0.56 && S.A.v < 95) return 'pour'
  if (!S.rinsed && S.A.v < 80 && S.F.v === 0) return 'rinse'
  if (S.pip.v === 0 && S.F.v === 0) return S.A.v < 99.9 ? 'fill' : 'pipette'
  if (S.pip.v > 0) return S.pip.v < PIPETTE && !S.pip.out ? 'pipette' : 'drain'
  return S.F.v < 99.9 ? 'dilute' : 'done'
}
const fillStep = () => ({ water: 'beaker', rinse: 'beaker', fill: 'A', dilute: 'F' })[stage()]

// --- "Do this step for me": the same moves, made by the page
let auto = null
const JOBS = {
  weigh: () => { const left = goalG() - S.boat; return S.boat >= 0.9995 * goalG() ? null : { it: spatula, rate: left * 1.6 / goalG(), lo: 0.002, hi: 0.5 } },
  tip: () => (S.boat > 0 ? { it: boat, l: 0.8 } : null), water: () => (S.beaker.v < 40 ? { it: wash, to: 'beaker', l: 0.9 } : null), rinse: () => (S.beaker.v < 15 ? { it: wash, to: 'beaker', l: 0.85 } : null),
  pour: () => (S.beaker.v > 0.56 ? { it: beaker, l: 0.8 } : null), fill: () => fillJob('A'), dilute: () => fillJob('F'),
  pipette: () => (S.pip.v < PIPETTE ? { it: pipette, l: 0.8 } : null), drain: () => (S.pip.v > 0 ? { it: pipette, l: 0.7 } : null), dissolve: () => (S.beaker.solid > 1e-6 ? {} : null),
}
const fillJob = id => { const left = FLASK - S[id].v; return left > 0.026 ? { it: wash, to: id, rate: left * 1.2, lo: 0.12, hi: 14 } : null }
function runAuto(dt) {
  if (!auto) return
  const job = auto.ind ? (T.ind === auto.ind && T.drops >= 3 ? null : { it: items.find(i => i.id === auto.ind), l: 0.8 }) : JOBS[auto.kind]()
  if (!job) { const it = auto.it; auto = null; if (it) drop(it); return }
  if (!job.it) return touch()
  const it = auto.it = job.it, recs = it.to(), rec = job.to ? recs.find(r => r.id === job.to) : recs[0]; if (!rec) { auto = null; drop(it); return }
  const l = job.l ?? clamp(Math.log(Math.max(job.rate, job.lo * 1.01) / job.lo) / Math.log(job.hi / job.lo), 0.01, 0.95), p = full(it, rec), y = p[1] + (rec.from ? 0 : (1 - l) * it.reach * 0.65)
  it.auto = true; it.only = rec.id; const k = 1 - Math.exp(-dt / 0.13); it.pos = [it.pos[0] + k * (p[0] - it.pos[0]), it.pos[1] + k * (y - it.pos[1])]; touch()
}

// --- Poses: near something it can pour into, the thing moves over it and leans. The closer your hand, the faster it pours.
const leaned = (a, [x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
const full = (it, r) => { const t = leaned(r.side * it.max, it.spout(r.side)); return [r.p[0] - t[0], r.p[1] - t[1]] }
function pose(it, dt) {
  const live = it !== tap && (it.held || it.auto); const spotIn = it.docked && it.to()[0]; let to = [...(live ? it.pos : spotIn ? spotIn.p : it.home), 0, spotIn && !live ? spotIn.z : it.z + (live && !it.z ? 1.3 : 0)]
  it.level = 0; it.rec = null
  if (live && it !== flask) {
    let rec = null, d = it.reach
    for (const r of it.to()) { if ((r.ok && !r.ok()) || (it.only && it.only !== r.id)) continue; const p = full(it, r), e = Math.hypot(it.pos[0] - p[0], it.pos[1] - p[1]); if (e < d) { d = e; rec = r } }
    if (rec) {
      const s = smooth((it.reach - d) / (it.reach * 0.35)), wrist = it.max ? clamp((-rec.side * it.roll - 0.35) / 1.1) : 0
      const l = s > 0.9 ? clamp(1 - d / (it.reach * 0.65) + wrist) : 0, a = rec.side * it.max * (l > 0 ? 0.45 + 0.55 * l : 0.45 * s), t = leaned(a, it.spout(rec.side))
      to = [to[0] + s * (rec.p[0] - t[0] - to[0]), to[1] + s * (rec.p[1] - t[1] - to[1]), a, rec.dock ? it.z + s * (rec.z - it.z) : 1.3 * (1 - s)]; it.level = l; it.rec = rec; it.side = rec.side
    }
    to[1] = Math.max(to[1], it.st === 1 && it !== beaker && it !== wash ? B + 0.1 : B)
  }
  const k = 1 - Math.exp(-dt / (live ? 0.045 : 0.11)), far = to.reduce((s, v, i) => s + Math.abs(v - it.shown[i]), 0)
  it.away = !live && far > 0.05; it.shown = far < 0.002 ? to : it.shown.map((v, i) => v + k * (to[i] - v)); if (far > 0.002) touch()
  it.g.position.set(it.shown[0], it.shown[1], it.shown[3]); it.g.rotation.z = it.shown[2]
  // Pours only once it has really arrived there.
  if (it.of) { const over = !!(live && it.rec && it.level > 0 && far < 0.7); if (over) for (const v of vials) if (v !== it && v.of === it.of) v.docked = false; it.over = over; return }
  if (it.rec && it.level > 0 && far < 0.7) { act(it, it.rec, it.level, dt); touch() }
}
const LOCAL = () => (SAMPLES[T.sample].by === 'NaOH' ? 12 : 1.6) // pH right where a drop lands
function step(dt) {
  clock += dt; flowing = 0; for (const o of streams) o.visible = false
  moveView(dt); for (const it of items) it.auto = it.only = null; runAuto(dt); for (const it of items) if (!it.fixed && !it.knob) pose(it, dt)
  if (place === 2) { const a = stepUV(M.uv, idIn('uvvis'), dt, yours()), b = stepAAS(M.aas, idIn('aas'), dt), c = stepLC(M.lc, idIn('hplc'), dt); if (a || b || c) touch() }
  // Buret
  const r = flowRate(); if (r > 0) { addTitrant(emit('buret', r, dt, 0, -0.1, flask.shown[1] + erl.level(volume0()), css3(WATER))); touch() }
  T.swirl *= Math.exp(-dt / 0.5); const gap = T.added - T.mixed
  if (gap > 1e-6) { T.mixed += gap * (1 - Math.exp(-dt / (T.stir ? 0.25 : 2.6 - 2.35 * Math.min(1, T.swirl * 1.6)))); if (T.added - T.mixed < 0.002) T.mixed = T.added; touch() }
  const last = T.points.at(-1); if (!last || T.mixed - last[0] >= 0.05 || (T.mixed === T.added && T.mixed > last[0])) T.points.push([T.mixed, pH(T.sample, T.c, T.mixed)])
  if (T.stir && place === 0) { bar.rotation.y += dt * 14; touch() }
  // Dissolving
  const b = S.beaker; if (b.solid > 0 && b.v > 10) { const m = Math.min(b.solid, goalG() * dt / 5); b.solid -= m; if (b.solid < 1e-6) { b.g += b.solid; b.solid = 0 } b.g += m; touch() }
  for (const d of drops) if (d.on) { d.v += 40 * dt; d.o.position.y -= d.v * dt; if (d.o.position.y <= d.to) { d.on = false; d.o.visible = false } touch() }
}
let ticked = 0
function tick() { const now = performance.now(), dt = Math.min(0.06, (now - ticked) / 1000); ticked = now; if (dt > 0) step(dt) }

// --- Drawing
const near = c => ({ rgb: c.rgb, strength: c.strength })
function draw(still, isLit) {
  for (const it of items) { const on = it.held || it.auto || isLit(it.i); if (on === it.on) continue; it.on = on; if (it === tap) tap.lit.emissive.set(on ? '#7a2408' : '#000'); it.g.traverse(o => { if (o.userData.glass) o.material.uniforms.lit.value = on ? 1 : 0; else if (o.isMesh && o !== it.proxy && it !== tap && !it.fixed && o.material.emissive && !o.material.transparent && (o.userData.own ||= (o.material = o.material.clone(), true))) o.material.emissive.set(on ? '#3a2a10' : '#000') }) }
  const bulk = color(T.ind, pH(T.sample, T.c, T.mixed)), k = T.ind ? Math.min(1, T.drops / 3) : 0, v = volume0()
  flaskLiquid.set(v, { rgb: bulk.rgb, strength: 0.8 * bulk.strength * k }, clamp((flask.pos[0] - flask.shown[0]) * 0.9, -0.35, 0.35))
  const spotC = color(T.ind, LOCAL()), loose = T.added - T.mixed, h = erl.level(v); plume.visible = k > 0 && loose > 0.004; plume.material.uniforms.color.value.copy(css3({ ...near(spotC), strength: 1 })); plume.material.uniforms.opacity.value = Math.min(0.75, loose * 5) * spotC.strength * k * (spotC.rgb.join() === bulk.rgb.join() ? 1 - bulk.strength : 1)
  const pr = Math.min(erl.radius(h) * 0.85, 0.35 + Math.cbrt(loose) * 0.9); plume.scale.set(pr, Math.min(h * 0.4, pr * 0.6), pr); plume.position.y = h * 0.62
  const y = tubeY(T.added); buretLiquid.scale.y = y - 1.8; buretLiquid.position.y = (y + 1.8) / 2; buretLiquid.visible = y > 1.85; lever.rotation.z = -T.theta
  // Solutions
  const G = goalG(), pile = (m, g, s) => { const r = Math.cbrt(g / G) * s; m.visible = g > 1e-6; m.scale.set(r, r * 0.5, r) }
  pile(heap, S.boat, 0.72); heap.position.y = 0.06 + heap.scale.y / 2; pile(sunk, S.beaker.solid, 0.8); sunk.position.y = 0.05 + sunk.scale.y / 2; const sc = Math.cbrt(S.load / (0.45 * G)); scoop.visible = S.load > 1e-6; scoop.scale.set(sc, sc * 0.55, sc * 0.8)
  beakerLiquid.set(S.beaker.v > 0.6 ? S.beaker.v : 0, tint(S.solid, conc(S.beaker)), beaker.shown[2]); liquidA.set(S.A.v, tint(S.solid, conc(S.A))); liquidF.set(S.F.v, tint(S.solid, conc(S.F))); pipLiquid.set(S.pip.v, tint(S.solid, conc(S.pip)))
  nozzle.scale.x = wash.side === -1 ? -1 : 1; readout.write(boat.held || boat.auto || boat.away ? '–' : `${S.boat.toFixed(3)} g`)
  for (const n of NAMES) { const [x, y] = screenPoint(n.p); n.el.hidden = n.st !== place || (n.of ? n.of !== tool?.id : !!tool) || view3.zoom < 0.55 || view3.zoom > 1.25; if (!n.el.hidden) { setTag(n.el, n.text()); n.el.style.transform = `translate(${x * innerWidth}px, ${y * innerHeight}px) translate(-50%, 0)` } }
  if (place === 2) meters()
  words(); closeup(); if (place === 0) curve()
}
const setTag = (e, t) => { if (e.textContent !== t) e.textContent = t }

// --- Words
const pct = x => { const a = Math.abs(100 * x); return `${a < 10 ? a.toFixed(1) : Math.round(a)}%` }, off = e => (Math.abs(e) < 0.0005 ? 'exactly right' : `${pct(e)} too ${e > 0 ? 'high' : 'low'}`)
function tellTitration() {
  const s = SAMPLES[T.sample]
  if (T.said) return T.said
  if (auto?.ind || (!T.ind && Object.keys(INDICATORS).some(k => items.find(i => i.id === k).held))) return 'Hold it over the flask. It tips by itself and lets the drops fall.'
  if (!T.ind) return 'Pick an indicator and hold its bottle over the flask.'
  if (T.drops < 3) return `${T.drops} of 3 drops.`
  if (!T.added) return tap.held ? 'Turn it down slowly. The further, the faster.' : `Take the red tap and turn it down to let ${s.by} in.`
  if (T.added >= 50) return 'The buret is empty. Refill it to start again.'
  if (T.added - T.mixed > 0.02 && !T.stir) return flask.held ? 'Swirling mixes it. Watch whether the color stays.' : 'Swirl the flask, so the color can spread. By camera, your other hand can do it while you pour.'
  return tap.held || T.theta ? 'When the color starts to linger, go drop by drop.' : 'Has the color changed for good? Then check your result.'
}
function check() {
  if (!T.ind || !T.added) { T.said = T.ind ? 'Let some titrant in first.' : 'Add an indicator first, or there’s nothing to see.'; return touch() }
  const e = endpoint(T.sample, T.c, T.ind), c = result(T.sample, T.added, e.n), err = c / T.c - 1, s = SAMPLES[T.sample]; T.theta = 0; T.shownC = true
  T.said = `${T.added.toFixed(2)} mL gives ${c.toFixed(4)} mol/L. The real value is ${T.c.toFixed(4)}: ${off(err)}.` + (Math.abs(e.error) > 0.02 ? ` ${INDICATORS[T.ind].name} changes at the wrong pH for this one.` : Math.abs(err) > 0.02 ? (err > 0 ? ' You went past the end point.' : ' The end point is still ahead.') : '') + (s.ends > 1 ? ` This indicator shows the ${e.n === 1 ? 'first' : 'second'} step.` : ''); touch()
}
function tellSolution() {
  const G = goalG(), g = S.boat, s = SOLIDS[S.solid], f3 = x => x.toFixed(3)
  return ({
    weigh: () => (g ? `${f3(g)} g so far. You want ${f3(G)} g.` : `Weigh ${f3(G)} g. Hold the spatula over the white boat; higher up, less falls.`),
    tip: () => `${f3(g)} g weighed. Tip the boat into the beaker.`, water: () => `Pour in about 40 mL of water. ${S.beaker.v.toFixed(0)} mL so far.`, dissolve: () => 'It’s dissolving. Give it a moment.',
    pour: () => 'Pour it all into the stock flask.', rinse: () => 'Some is still clinging to the beaker. Rinse it with a little water.', 
    fill: () => (S.A.v < 90 ? 'Fill the stock flask with water, up to the red line.' : 'Nearly there. Stop when the bottom of the curve sits on the line.'),
    pipette: () => (S.A.v > 100.15 ? `${(S.A.v - 100).toFixed(1)} mL over the line, so the stock is a little weak. ` : '') + 'Now take 10 mL of the stock with the pipette.', drain: () => 'Let the pipette run out into the second flask.',
    dilute: () => (S.F.v < 90 ? 'Fill the second flask up to the red line.' : 'Nearly there. Stop on the line.'),
    done: () => `Done. The diluted solution is ${conc(S.F).toFixed(5)} mol/L, aimed at ${s.c / 10}: ${off(conc(S.F) / (s.c / 10) - 1)}.`,
  })[stage()]()
}
let built = ''
function words() {
  setText('#title', place === 0 ? 'Titration' : place === 1 ? 'Make a solution, then dilute it' : tool ? tool.name : 'Instruments')
  setText('#why', place === 0 ? tellTitration() : place === 1 ? tellSolution() : tool ? tellTool() : 'Pinch an instrument, or pick one below, to walk up and use it.')
  if (place === 0) { setText('#vRead', `${T.added.toFixed(2)} mL`); setText('#pRead', T.ind || T.added ? pH(T.sample, T.c, T.mixed).toFixed(2) : '–') }
  if (place === 1) { setText('#gRead', `${(S.boat || S.beaker.solid + S.beaker.g + S.A.g + S.pip.g + S.F.g).toFixed(3)} g`); setText('#aRead', S.A.v >= 99 || S.F.v || S.pip.v ? `${conc(S.A).toFixed(4)} mol/L` : '–'); setText('#fRead', S.F.v >= 99 ? `${conc(S.F).toFixed(5)} mol/L` : '–'); $('#doStep').disabled = !!auto || stage() === 'done' }
  $('#turnTap').textContent = T.theta ? 'Close the tap' : 'Open the tap'
  const id = [place, T.sample, T.ind, T.stir, T.whole, S.solid, tool?.id, M.aas.flame, idIn('uvvis'), idIn('aas'), idIn('hplc')].join(); if (id === built) return; built = id
  $$('[data-place-to]').forEach(b => b.setAttribute('aria-pressed', PLACES[place] === b.dataset.placeTo)); $$('[data-sample]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sample === T.sample)); $$('[data-ind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ind === T.ind)); $$('[data-solid]').forEach(b => b.setAttribute('aria-pressed', b.dataset.solid === S.solid)); $$('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === tool?.id))
  $('#stirrer').setAttribute('aria-pressed', T.stir); $('#wholeCurve').setAttribute('aria-pressed', T.whole)
  document.body.dataset.tool = tool?.id ?? ''; $('#useIt').hidden = !tool; if (tool) $('#openSim').textContent = `Open the full ${tool.name} simulator`; $('#light').hidden = tool?.id !== 'aas'; $('#light').textContent = M.aas.flame ? 'Put the flame out' : 'Light the flame'
  $$('[data-load]').forEach(b => { const v = vials.find(i => i.id === b.dataset.load); b.hidden = v.of !== tool?.id; b.setAttribute('aria-pressed', inside(v.of) === v) })
}

const mM = c => (c >= 0.01 ? `${c.toFixed(3)} mol/L` : `${(c * 1000).toFixed(3)} mmol/L`), mgL = v => `${v.toFixed(v < 10 ? 2 : 1)} mg/L`
function tellTool() {
  const id = idIn(tool.id), going = 'Lift one of the '
  if (tool.id === 'uvvis') {
    const m = M.uv, d = m.done[id]
    if (id === 'yours' && !yours()) return 'That one is empty. Make a solution at the Solutions bench and it’s here when you come back.'
    if (id && m.x < 1) return 'It’s measuring how much light gets through, color by color.'
    if (id === 'water') return 'Zero set. Whatever you measure now is the solution alone.'
    if (d) return !PEAK[d.s][1] ? 'A flat line: this salt takes in no visible light.' : d.dark ? 'Too dark: almost no light gets through, so the top is cut off. Dilute it more.' : !d.zero ? 'This includes the cuvette and the water. Measure the water first, then this one again.' : `The peak at ${d.nm} nm is ${d.a.toFixed(3)} high. That means ${mM(d.a / PEAK[d.s][1])}.`
    return m.zero ? 'Now a colored one. It takes in most light at its peak.' : `${going}cuvettes into the dark opening. Start with water, to set the zero.`
  }
  if (tool.id === 'aas') {
    const m = M.aas, r = aasResult(m), left = ['blank', 'two', 'four'].filter(k => !(k in m.points)).length
    if (!m.flame) return 'Light the flame first: pinch the red knob and let go.'
    if (id && !(id in m.points)) return 'Hold it at the thin tube until the line is steady.'
    if (r !== null) return `Against the standards, the unknown holds ${mgL(r)} of copper.`
    return left ? 'Hold the vials under the thin tube one by one: the blank and both standards. They make the scale.' : 'The scale is ready. Now the unknown.'
  }
  const m = M.lc, r = lcResult(m)
  if (m.going) return id && id !== m.id ? 'One at a time. It goes in when this run ends.' : 'It’s running. What clings to the column least comes out first.'
  if (r) return `The tablet solution holds ${PARTS.map((p, i) => `${p.name.toLowerCase()} ${r[i].toFixed(1)}`).join(', ')} mg/L.`
  return m.done.standard ? 'The standard holds 50 mg/L of each. Now run the tablet and compare.' : m.done.tablet ? 'Three parts, but how much of each? Run the standard to find out.' : `${going}vials up to the gap in the dark window. The standard shows where each part comes out.`
}

// --- What the instruments draw: on their own screen, and larger beside the bench
function plot(g, W, H, id, big) {
  const c = big ? { line: PLUS, ink: '#4d6265', grid: '#a9bab9' } : { line: '#e8b23a', ink: '#c5d3d2', grid: '#3a5053' }, L = big ? 30 : W * 0.05, R = W - (big ? 8 : W * 0.05), t = big ? 14 : H * 0.12, b = big ? H - 20 : H * 0.88
  const X = v => L + (R - L) * v, Y = v => b - (b - t) * Math.max(-0.02, Math.min(1.02, v)), text = (s, x, y, al = 'center') => { g.textAlign = al; g.fillText(s, x, y) }
  const line = (n, f, to = 1) => { g.strokeStyle = c.line; g.lineWidth = big ? 2 : H * 0.03; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= n * to; i++) g[i ? 'lineTo' : 'moveTo'](X(i / n), Y(f(i / n))); g.stroke() }
  g.font = '12px "Avenir Next",sans-serif'; g.fillStyle = c.ink; g.textBaseline = 'middle'; g.strokeStyle = c.grid; g.lineWidth = big ? 1 : H * 0.012; g.beginPath(); g.moveTo(L, b); g.lineTo(R, b); g.moveTo(L, t); g.lineTo(L, b); g.stroke()
  const axis = (top, xs) => { if (!big) return; g.fillStyle = c.ink; text(top, L - 4, t, 'right'); text('0', L - 4, b, 'right'); g.textBaseline = 'alphabetic'; for (const [v, s, al] of xs) text(s, X(v), H - 5, al) }
  if (id === 'uvvis') {
    const m = M.uv, o = uvSample(m, m.id, yours()), top = Math.max(0.5, Math.min(DARK, Math.ceil((o ? o.c * PEAK[o.s][1] + 0.15 : 0.3) * 2) / 2)); axis(top, [[0, LOW, 'left'], [0.5, (LOW + HIGH) / 2], [1, `${HIGH} nm`, 'right']])
    if (m.id && m.x > 0) line(big ? 220 : 120, x => absorbance(o, LOW + x * (HIGH - LOW), m.with || (m.id === 'water' && m.x === 1)) / top, m.x)
  } else if (id === 'aas') {
    const m = M.aas, tr = m.trace; axis('0.5', [[0.5, 'last 24 seconds']]); if (tr.length > 1) { g.strokeStyle = c.line; g.lineWidth = big ? 2 : H * 0.03; g.beginPath(); tr.forEach(([s, a], i) => g[i ? 'lineTo' : 'moveTo'](X(1 - (m.clock - s) / 24), Y(a / 0.5))); g.stroke() }
  } else {
    const m = M.lc, mg = m.id ? lcMg(m, m.id) : null, top = 80; axis('', [[0, '0', 'left'], [1, `${RUN} min`, 'right']]); if (mg) { line(big ? 420 : 200, x => detector(mg, x * RUN) / top, m.t / RUN); if (big) { g.fillStyle = INK; for (const p of PARTS) if (m.t > p.t + 0.2) text(p.name, X(p.t / RUN), Y(detector(mg, p.t) / top) - 8) } }
  }
}
const screens = Object.fromEntries(TOOLS.map(t => [t.id, t.model.userData.screen]))
function meters() {
  const m = M, u = yours(), key = { uvvis: [m.uv.id, m.uv.x, m.uv.zero, u?.c, m.uv.c], aas: [m.aas.clock, m.aas.flame], hplc: [m.lc.id, m.lc.t, ...m.lc.mg] }
  for (const t of TOOLS) screens[t.id].paint(key[t.id].join() || '-', (g, W, H) => plot(g, W, H, t.id, false))
  const paint = (id, o) => { const k = o ? tint(o.s, o.c) : { rgb: [169, 198, 202], strength: 0 }; fill[id].material.color.copy(css3(k)); fill[id].material.opacity = 0.4 + 0.45 * k.strength }
  paint('mystery', { s: 'permanganate', c: 6 * m.uv.c }) /* drawn stronger, or the pink hardly shows */; paint('yours', u); fill.yours.visible = !!u
  // Copper colors the flame green.
  const f = TOOL.aas.model.userData.flame, s = clamp(m.aas.sig * 2.4); f.visible = m.aas.flame; f.children[0].material.color.set('#5fa3d8').lerp(new THREE.Color('#3fb86a'), s); f.children[0].scale.y = 1.5 + 0.06 * Math.sin(m.aas.clock * 17)
  if (!tool) return
  const id = tool.id, d = m.uv.done[m.uv.id], rows = id === 'uvvis' ? [['Zero', m.uv.zero ? 'set' : 'not set'], ['Peak', d && PEAK[d.s][1] ? `${d.nm} nm` : '–'], ['Absorbance', d ? (d.dark ? 'over 3' : d.a.toFixed(3)) : '–']] : id === 'aas' ? [['Absorbance', m.aas.flame ? m.aas.sig.toFixed(3) : '–'], ...[['blank', 'Blank'], ['two', '2 mg/L'], ['four', '4 mg/L'], ['unknown', 'Unknown']].map(([k, n]) => [n, k in m.aas.points ? m.aas.points[k].toFixed(3) : '–'])] : [...PARTS.map((p, i) => [p.name, m.lc.done[m.lc.id] && !m.lc.going ? m.lc.done[m.lc.id][i].toFixed(1) : '–'])]
  rows.forEach(([a, v], i) => { const [dt, dd] = [$('#toolRead').children[2 * i], $('#toolRead').children[2 * i + 1]]; setTag(dt, a); setTag(dd, v) }); [...$('#toolRead').children].forEach((e, i) => { e.hidden = i >= 2 * rows.length })
  setText('#closeText', id === 'uvvis' ? 'Light taken in, from violet to just past red.' : id === 'aas' ? 'Light the copper atoms take in.' : `What leaves the column${m.lc.id ? `, ${m.lc.id === 'tablet' ? 'tablet' : 'standard'}` : ''}. Peak areas:`)
}

// --- A closer look at the scale you're reading
function closeup() {
  if (place === 2) { if (tool) { const [g, W, H] = ctx2d($('#closeup')); plot(g, W, H, tool.id, true) } return }
  const [g, W, H] = ctx2d($('#closeup')), mid = H / 2; g.font = '600 13px "Avenir Next",sans-serif'; g.textBaseline = 'middle'
  const l = W * 0.24, r = W * 0.76, dip = 9
  const fill = (y, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.moveTo(l, y - dip); g.quadraticCurveTo(W / 2, y + dip, r, y - dip); g.lineTo(r, H); g.lineTo(l, H); g.fill(); g.globalAlpha = 1; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(l, y - dip); g.quadraticCurveTo(W / 2, y + dip, r, y - dip); g.stroke() }
  const walls = () => { g.strokeStyle = '#4d6265'; g.lineWidth = 2; g.beginPath(); g.moveTo(l, 0); g.lineTo(l, H); g.moveTo(r, 0); g.lineTo(r, H); g.stroke() }
  if (place === 0) {
    const px = H / 2.2, v = T.added; if (v < 50) fill(mid, '#8fb6bc', 0.6)
    g.fillStyle = g.strokeStyle = INK
    for (let k = Math.max(0, Math.ceil((v - 1.2) * 10)); k <= Math.min(500, (v + 1.2) * 10); k++) { const y = mid + (k / 10 - v) * px, big = k % 10 === 0, half = k % 5 === 0; g.lineWidth = big ? 2 : 1; g.beginPath(); g.moveTo(l, y); g.lineTo(l + (big ? 34 : half ? 25 : 15), y); g.stroke(); if (big) { g.textAlign = 'right'; g.fillText(k / 10, l - 7, y) } }
    walls(); setText('#closeText', 'The buret, up close. Read the bottom of the curve.')
  } else {
    const F = S.F.v > 0 || S.pip.v > 0, o = F ? S.F : S.A, px = H / 9, y = mid - (o.v - 100) * px, t = tint(S.solid, conc(o)), c = `#${css3({ rgb: t.rgb, strength: t.strength }).getHexString()}`
    if (o.v > 0) { if (y < H + dip) fill(y, c, 0.45 + 0.4 * t.strength) }
    g.strokeStyle = PLUS; g.lineWidth = 2; g.beginPath(); g.moveTo(l - 8, mid); g.lineTo(r + 8, mid); g.stroke(); g.fillStyle = PLUS; g.textAlign = 'left'; g.fillText('100', r + 11, mid); walls()
    setText('#closeText', o.v < 0.1 ? `Neck of the ${F ? 'second' : 'stock'} flask. It’s empty.` : o.v < 95 ? `Neck of the ${F ? 'second' : 'stock'} flask. Still below: ${o.v.toFixed(0)} mL.` : `Neck of the ${F ? 'second' : 'stock'} flask, up close.`)
  }
}
function curve() {
  const [g, W, H] = ctx2d($('#phcurve')), L = 26, R = 8, Bm = 18, MAX = 40, x = v => L + (W - L - R) * v / MAX, y = p => (H - Bm) * (1 - p / 14) + 2; g.font = '12px "Avenir Next",sans-serif'
  const d = INDICATORS[T.ind]; if (d) { const lo = y(d.range[0]), hi = y(d.range[1]), q = g.createLinearGradient(0, lo, 0, hi), [a, m, b] = d.colors[0] ? d.colors : [[255, 235, 242], [234, 150, 190], [214, 40, 120]]; q.addColorStop(0, `rgb(${a})`); q.addColorStop(0.5, `rgb(${m})`); q.addColorStop(1, `rgb(${b})`); g.globalAlpha = 0.5; g.fillStyle = q; g.fillRect(L, hi, W - L - R, lo - hi); g.globalAlpha = 1 }
  g.strokeStyle = '#a9bab9'; g.fillStyle = '#4d6265'; g.lineWidth = 1; g.textAlign = 'right'; g.textBaseline = 'middle'; for (const p of [0, 7, 14]) { g.beginPath(); g.moveTo(L, y(p)); g.lineTo(W - R, y(p)); g.stroke(); g.fillText(p, L - 6, clamp(y(p), 7, H)) }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; for (const v of [10, 20, 30, 40]) g.fillText(v === 40 ? '40 mL' : v, Math.min(x(v), W - 16), H - 2)
  const line = (pts, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([v, p], i) => g[i ? 'lineTo' : 'moveTo'](x(v), y(p))); g.stroke() }
  if (T.whole) line(Array.from({ length: 401 }, (_, i) => [i / 10, pH(T.sample, T.c, i / 10)]), '#8fa3a4', 1.5)
  g.save(); g.beginPath(); g.rect(0, 0, W - R + 4, H); g.clip(); if (T.points.length) { line(T.points, INK, 2.5); const [v, p] = T.points.at(-1); g.fillStyle = PLUS; g.beginPath(); g.arc(x(v), y(p), 4.5, 0, 7); g.fill() } g.restore()
}

// --- Controls
const random = () => Math.round((0.078 + Math.random() * 0.044) * 1e4) / 1e4
function refill(fresh = true) { auto = null; if (fresh) T.c = random(); Object.assign(T, { ind: null, drops: 0, added: 0, mixed: 0, theta: 0, swirl: 0, points: [], said: '' }); touch() }
function restart() { if (auto?.it) drop(auto.it); auto = null; Object.assign(S, { boat: 0, load: 0, beaker: { solid: 0, g: 0, v: 0 }, pip: { g: 0, v: 0 }, A: { g: 0, v: 0 }, F: { g: 0, v: 0 }, poured: false, rinsed: false }); powderOf(); touch() }
const button = (into, data, value, text, label, go) => { const b = document.createElement('button'); b.type = 'button'; b.dataset[data] = value; b.textContent = text; if (label) { b.title = label; b.setAttribute('aria-label', label) } b.onclick = go; $(into).append(b) }
;['Titration', 'Solutions', 'Instruments'].forEach((t, i) => button('#places', 'placeTo', PLACES[i], t, '', () => goTo(i)))
for (const [k, s] of Object.entries(SAMPLES)) button('#samples', 'sample', k, s.short, s.name, () => { T.sample = k; refill() })
for (const [k, d] of Object.entries(INDICATORS)) button('#inds', 'ind', k, d.name, '', () => { if (T.ind === k && T.drops >= 3) return; if (T.added) { T.said = 'There’s already an indicator in there. Start again to change it.'; return touch() } if (auto?.it) drop(auto.it); auto = { ind: k }; T.said = ''; touch() })
for (const [k, s] of Object.entries(SOLIDS)) button('#solids', 'solid', k, s.label, s.name, () => { S.solid = k; restart() })
for (const t of TOOLS) button('#tools', 'tool', t.id, t.name, '', () => pickTool(t))
$('#turnTap').onclick = () => { T.theta = T.theta ? 0 : 0.85; T.said = ''; touch() }; $('#oneDrop').onclick = () => { T.theta = 0; addTitrant(0.05, true) }; $('#oneMl').onclick = () => { T.theta = 0; addTitrant(1, true) }
$('#stirrer').onclick = () => { T.stir = !T.stir; touch() }; $('#wholeCurve').onclick = () => { T.whole = !T.whole; touch() }; $('#checkIt').onclick = check; $('#refill').onclick = () => refill()
$('#doStep').onclick = () => { auto = { kind: stage() }; touch() }; $('#restart').onclick = restart
// The simulator opens over the lab, so the camera and the bench stay as they are.
function openSim(t) { if (!t || !$('#sim').hidden) return; if (tool !== t) goTo(2, t); $('#simFrame').src = SIM + t.path; $('#simFrame').title = `${t.name} simulator`; $('#simTab').href = SIM + t.path; $('#sim').hidden = false; $('#simClose').focus() }
function closeSim() { $('#sim').hidden = true; $('#simFrame').removeAttribute('src'); $('#openSim').focus() }
for (const v of vials) button('#loads', 'load', v.id, v.id === 'mystery' ? 'KMnO₄, unknown' : v.id === 'yours' ? 'Your solution' : v.label, '', () => putIn(v))
$('#light').onclick = toggleFlame; $('#cleanUp').onclick = () => { for (const t of TOOLS) eject(t.id); M = fresh(); touch() }
$('#openSim').onclick = () => openSim(tool); $('#simClose').onclick = closeSim; addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sim').hidden) { e.stopImmediatePropagation(); closeSim() } }, true)
refill(); powderOf()

export const lab = { T, S, get M() { return M }, items, get place() { return place }, get auto() { return auto }, get tool() { return tool }, stage, goTo, conc, tapEnd: () => screenPoint(tapEnd()), index: id => items.findIndex(i => i.id === id), at: (p, z = 0) => screenPoint([p[0] + place * STEP, p[1], z]), pourAt(id, to, l) { const it = items.find(i => i.id === id), r = it.to().find(r => r.id === to), p = full(it, r); return screenPoint([p[0] + it.st * STEP, p[1] + (1 - l) * it.reach * 0.65, 0]) }, base(id) { const it = items.find(i => i.id === id); return screenPoint([it.shown[0] + it.st * STEP, it.shown[1], 0]) }, run(s) { for (let t = 0; t < s; t += 1 / 60) step(1 / 60) } }
export const labTopic = {
  group, draw, tick, grab, shift, turn, release, tap: tapped, walk, base: 38, tilt: 0.14, az: 0.1, home: [0, 0, 0], range: { az: 0.85, low: 0.02, high: 0.9 },
  count: () => items.length, easy: true, usable: i => { const it = items[i]; return it.st === place && $('#sim').hidden && (!it.of || it.of === tool?.id) && (!it.fixed || !tool || tool.it === it) }, screenOf,
  cancel(i) { const it = items[i]; it.moved = 9; it.over = false; if (it.held) drop(it) },
  meshes: () => items.filter(it => labTopic.usable(it.i)).map(it => [it.proxy, it.i]),
  enter() { goTo(place, tool, true) },
}
