import { pH, equivalence, endpoint, color, need, molar, vessel, SAMPLES, INDICATORS } from '../src/solution.js'
let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) bad++ }
const near = (n, got, want, tol = 0.02) => ok(n, Math.abs(got - want) <= tol, `${got.toFixed(3)} (expected ${want})`)
// Worked by hand with the usual textbook formulas, 0.1000 M with 0.1000 M, 25.00 mL
near('HCl start', pH('hcl', 0.1, 0), 1)
near('HCl 24.95 mL', pH('hcl', 0.1, 24.95), -Math.log10(0.1 * 0.05 / 49.95))
near('HCl equivalence', pH('hcl', 0.1, 25), 7)
near('HCl 30 mL', pH('hcl', 0.1, 30), 14 + Math.log10(0.1 * 5 / 55))
near('acetic start', pH('acetic', 0.1, 0), 2.88)
near('acetic half way = pKa', pH('acetic', 0.1, 12.5), 4.76)
near('acetic equivalence', pH('acetic', 0.1, 25), 8.73)
near('ammonia start', pH('ammonia', 0.1, 0), 11.12)
near('ammonia half way = pKa', pH('ammonia', 0.1, 12.5), 9.25)
near('ammonia equivalence', pH('ammonia', 0.1, 25), 5.27)
near('phosphoric start', pH('phosphoric', 0.1, 0), 1.63)
near('phosphoric first equivalence', pH('phosphoric', 0.1, 10), 4.71, 0.04)
near('phosphoric 15 mL = pKa2', pH('phosphoric', 0.1, 15), 7.2, 0.03)
near('phosphoric second equivalence', pH('phosphoric', 0.1, 20), 9.63, 0.1)
near('carbonate start', pH('carbonate', 0.1, 0), 11.63, 0.04)
near('carbonate first equivalence', pH('carbonate', 0.1, 10), 8.34, 0.04)
near('carbonate second equivalence', pH('carbonate', 0.1, 20), 3.92, 0.04)
for (const k in SAMPLES) { let up = true, p = pH(k, 0.1, 0); for (let v = 0.5; v < 50; v += 0.5) { const q = pH(k, 0.1, v); if ((q - p) * (SAMPLES[k].by === 'NaOH' ? 1 : -1) <= 0) up = false; p = q } ok(`${k}: pH only goes one way`, up) }
near('volume at equivalence', equivalence('hcl', 0.09), 22.5, 1e-9)
// Which indicator suits which titration
const err = (k, i) => 100 * endpoint(k, 0.1, i).error
for (const k in SAMPLES) for (const i in INDICATORS) { const e = endpoint(k, 0.1, i); console.log('  ', k, i, e.n, e.v.toFixed(2), (100 * e.error).toFixed(2) + '%') }
ok('strong acid: all three work', Object.keys(INDICATORS).every(i => Math.abs(err('hcl', i)) < 0.5))
ok('acetic: phenolphthalein yes, methyl orange no', Math.abs(err('acetic', 'phenolphthalein')) < 0.3 && err('acetic', 'methyl') < -50)
ok('ammonia: methyl orange yes, phenolphthalein no', Math.abs(err('ammonia', 'methyl')) < 0.5 && err('ammonia', 'phenolphthalein') < -5)
ok('phosphoric: methyl orange finds the first, phenolphthalein the second', endpoint('phosphoric', 0.1, 'methyl').n === 1 && endpoint('phosphoric', 0.1, 'phenolphthalein').n === 2)
ok('carbonate: phenolphthalein finds the first, methyl orange the second', endpoint('carbonate', 0.1, 'phenolphthalein').n === 1 && endpoint('carbonate', 0.1, 'methyl').n === 2)
ok('phenolphthalein: clear at 7.5, faint at 8.3, pink at 10', color('phenolphthalein', 7.5).strength < 0.1 && color('phenolphthalein', 8.3).strength > 0.2 && color('phenolphthalein', 8.3).strength < 0.5 && color('phenolphthalein', 10).strength > 0.95)
// Solutions
near('copper sulfate for 100 mL of 0.1 M', need('copper'), 2.497, 0.0005); near('KMnO4 for 100 mL of 0.02 M', need('permanganate'), 0.316, 0.0005); near('NaCl for 100 mL of 0.1 M', need('salt'), 0.584, 0.0005)
near('molarity back', molar('copper', 2.4969, 100), 0.1, 1e-6); near('10 mL into 100 mL', molar('copper', 2.4969 / 10, 100), 0.01, 1e-7)
// Glassware against closed forms: a cylinder, and a cone frustum
const cyl = vessel([[1, 0], [1, 4]], 100, 4), cone = vessel([[2, 0], [0.5, 3]], 100, 3), fr = y => { const r = 2 - 0.5 * y; return y * (4 + 2 * r + r * r) }
near('cylinder half full', cyl.level(50), 2, 1e-3); near('cone at 1 high', cone.level(100 * fr(1) / fr(3)), 1, 1e-3); near('full', cone.level(100), 3, 1e-3); near('empty', cone.level(0), 0, 1e-9)
process.exit(bad ? 1 : 0)
