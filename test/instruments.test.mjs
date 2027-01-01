import { fresh, eps, PEAK, absorbance, signal, stepUV, stepAAS, stepLC, aasResult, lcResult, PARTS, PLATES, DARK } from '../src/instruments.js'
let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) bad++ }
const near = (n, got, want, rel) => ok(n, Math.abs(got / want - 1) <= rel, `${got.toPrecision(4)} (expected ${want})`), run = (f, s) => { for (let t = 0; t < s; t += 1 / 60) f(1 / 60) }
// Published values: permanganate about 2400 L/(mol cm) near 525 to 546 nm, copper sulfate about 12 near 810 nm
near('permanganate, strongest', PEAK.permanganate[1], 2400, 0.1); ok('permanganate, where', PEAK.permanganate[0] > 519 && PEAK.permanganate[0] < 551, PEAK.permanganate[0]); near('permanganate at 525 nm', eps('permanganate', 525), 2400, 0.12)
near('copper sulfate', PEAK.copper[1], 12, 0.02); ok('salt takes in no light', eps('salt', 500) === 0)
const m = fresh(), mine = { s: 'copper', c: 0.1 }
run(dt => stepUV(m.uv, 'mystery', dt), 3); ok('without a blank it reads too high', m.uv.done.mystery.a > m.uv.c * PEAK.permanganate[1] + 0.05 && !m.uv.done.mystery.zero)
run(dt => stepUV(m.uv, 'water', dt), 3); ok('water sets the zero', m.uv.zero && absorbance(null, 500, true) === 0)
run(dt => stepUV(m.uv, 'mystery', dt), 3); near('after the blank, absorbance gives the strength', m.uv.done.mystery.a / PEAK.permanganate[1], m.uv.c, 1e-9)
run(dt => stepUV(m.uv, 'yours', dt, mine), 3); near('your own solution', m.uv.done.yours.a, 1.2, 0.01)
m.uv.id = null; run(dt => stepUV(m.uv, 'yours', dt, { s: 'permanganate', c: 0.002 }), 3); ok('too dark to read', m.uv.done.yours.dark && m.uv.done.yours.a === DARK)
run(dt => stepAAS(m.aas, 'two', dt), 3); ok('no flame, no signal', m.aas.sig === 0 && !('two' in m.aas.points)); m.aas.flame = true
near('about 0.04 mg/L takes 1% of the light', 0.0044 / signal(0.04), 1, 0.05)
for (const id of ['blank', 'two', 'four']) run(dt => stepAAS(m.aas, id, dt), 3); ok('no answer before the unknown', aasResult(m.aas) === null)
run(dt => stepAAS(m.aas, 'unknown', dt), 3); near('copper read off the standards', aasResult(m.aas), +m.aas.c.toFixed(3), 0.03); run(dt => stepAAS(m.aas, null, dt), 3); ok('back to zero', m.aas.sig < 0.001)
run(dt => stepLC(m.lc, 'standard', dt), 10); ok('one injection, one run', !m.lc.going && !m.lc.ready && lcResult(m.lc) === null)
run(dt => stepLC(m.lc, 'tablet', dt), 1); ok('a second vial starts the next run', m.lc.going && m.lc.id === 'tablet'); run(dt => stepLC(m.lc, null, dt), 9)
lcResult(m.lc).forEach((v, i) => near(`${PARTS[i].name} from the peak areas`, v, m.lc.mg[i], 1e-6))
ok('all peaks are apart', PARTS.slice(1).every((p, i) => (p.t - PARTS[i].t) / (2 * (p.t + PARTS[i].t) / Math.sqrt(PLATES)) > 1.5))
process.exit(bad ? 1 : 0)
