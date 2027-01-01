// What the three instruments measure, and where each one is in its run. No 3D here, so it can be tested on its own.
// Simple models with typical values, for seeing how each method works. Not for real results.
const bell = (x, c, w) => Math.exp(-((x - c) ** 2) / (2 * w * w)), rand = (a, b) => a + Math.random() * (b - a)

// --- UV-Vis: absorbance = e * c * 1 cm. e in L/(mol cm).
export const SPECTRA = {
  permanganate: [[527, 12, 1950], [546, 9, 1450], [507, 11, 1150], [488, 14, 650]], // four of its close bands
  copper: [[810, 110, 12]], salt: [],
}
export const LOW = 350, HIGH = 900, DARK = 3 // nm, and the most absorbance it can read
export const eps = (s, nm) => SPECTRA[s].reduce((t, [c, w, h]) => t + h * bell(nm, c, w), 0)
export const PEAK = Object.fromEntries(Object.keys(SPECTRA).map(s => { let best = [0, 0]; for (let nm = LOW; nm <= HIGH; nm++) { const e = eps(s, nm); if (e > best[1]) best = [nm, e] } return [s, best] }))
export const cell = nm => 0.09 + 0.05 * (HIGH - nm) / (HIGH - LOW) // what the cuvette and water take away by themselves
export const absorbance = (o, nm, zeroed) => Math.min(DARK, (o ? o.c * eps(o.s, nm) : 0) + (zeroed ? 0 : cell(nm)))

// --- Flame AAS, copper at 324.8 nm: about 0.11 per mg/L, bending a little at the top.
export const signal = c => 0.112 * c * (1 - 0.02 * c)
// Read a concentration off the line through the standards, point to point.
export function readOff(points, a) {
  const p = [...points].sort((x, y) => x[0] - y[0]); if (p.length < 2) return null
  let i = 1; while (i < p.length - 1 && a > p[i][1]) i++
  const [c0, a0] = p[i - 1], [c1, a1] = p[i]; return c0 + (c1 - c0) * (a - a0) / (a1 - a0)
}

// --- HPLC: a headache tablet on a C18 column. time in minutes, response per mg/L.
export const PARTS = [{ name: 'Paracetamol', t: 2.4, r: 1 }, { name: 'Caffeine', t: 3.7, r: 1.3 }, { name: 'Aspirin', t: 6, r: 0.5 }]
export const RUN = 7.5, PLATES = 2600, SPEED = 0.85 // minutes, and minutes shown per second
export const detector = (mg, t) => PARTS.reduce((s, p, i) => { const w = p.t / Math.sqrt(PLATES); return s + mg[i] * p.r * bell(t, p.t, w) / (w * 20) }, 0)
export const area = (mg, i) => { let s = 0; const { t, r } = PARTS[i]; for (let x = t - 0.5; x < t + 0.5; x += 0.002) s += detector(mg.map((m, k) => (k === i ? m : 0)), x) * 0.002; return s }

// --- What's on the bench and what has been measured
export const STANDARD = [50, 50, 50]
export const AAS_VIALS = { blank: 0, two: 2, four: 4 }
export function fresh() {
  const k = rand(0.8, 1.2)
  return {
    uv: { c: rand(1.2e-4, 3.6e-4), zero: false, id: null, x: 0, done: {} },
    aas: { c: rand(1.1, 3.6), flame: false, id: null, sig: 0, held: 0, points: {}, trace: [], clock: 0 },
    lc: { mg: [60 * k, 15 * k, 60 * k], id: null, t: 0, going: false, ready: true, done: {} },
  }
}
export const uvSample = (m, id, yours) => (id === 'mystery' ? { s: 'permanganate', c: m.c } : id === 'yours' ? yours : null)
// id: the cuvette or vial in the instrument now, or null. Each returns true while something moves.
export function stepUV(m, id, dt, yours) {
  if (id !== m.id) { m.id = id; m.x = 0; m.with = m.zero }
  if (!id || (id === 'yours' && !yours) || m.x >= 1) return false
  m.x = Math.min(1, m.x + dt / 2.6)
  if (m.x === 1) { if (id === 'water') m.zero = true; else { const o = uvSample(m, id, yours), [nm, e] = PEAK[o.s]; m.done[id] = { ...o, nm, a: absorbance(o, nm, m.with), zero: m.with, dark: o.c * e > DARK } } }
  return true
}
export const aasC = (m, id) => (id === 'unknown' ? m.c : AAS_VIALS[id] ?? null)
export function stepAAS(m, id, dt) {
  const on = m.flame && id, goal = on ? signal(aasC(m, id)) : 0
  if (id !== m.id) { m.id = id; m.held = 0 }
  m.sig += (goal - m.sig) * (1 - Math.exp(-dt / 0.35)); m.held = on ? m.held + dt : 0
  if (on && m.held > 2) m.points[id] = goal
  if (m.flame) { m.clock += dt; if (!m.trace.length || m.clock - m.trace.at(-1)[0] > 0.08) m.trace.push([m.clock, m.sig + (Math.random() - 0.5) * 0.004]); while (m.trace.length && m.clock - m.trace[0][0] > 24) m.trace.shift() }
  return m.flame || m.sig > 1e-3
}
export function aasResult(m) { const p = Object.entries(AAS_VIALS).filter(([k]) => k in m.points).map(([k, c]) => [c, m.points[k]]); return 'unknown' in m.points && p.length === 3 ? readOff(p, m.points.unknown) : null }
export const lcMg = (m, id) => (id === 'tablet' ? m.mg : STANDARD)
export function stepLC(m, id, dt) {
  if (!id) m.ready = true
  if (!m.going && id && (m.ready || id !== m.id)) Object.assign(m, { id, t: 0, going: true, ready: false })
  if (!m.going) return false
  m.t = Math.min(RUN, m.t + dt * SPEED); if (m.t === RUN) { m.going = false; m.done[m.id] = PARTS.map((_, i) => area(lcMg(m, m.id), i)) }
  return true
}
export const lcResult = m => (m.done.standard && m.done.tablet ? PARTS.map((_, i) => STANDARD[i] * m.done.tablet[i] / m.done.standard[i]) : null)
