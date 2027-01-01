// The chemistry of the bench: acid-base titration and making solutions. No 3D here, so it can be tested on its own.
// pH comes from the full charge balance (water included), with concentrations in place of activities, at 25 °C.
const KW = 1e-14
export const TITRANT = 0.1 // mol/L, both NaOH and HCl
// top: charge of the fully protonated form; from: protons already missing in the sample as it's weighed out.
export const SAMPLES = {
  hcl: { name: 'Hydrochloric acid', short: 'HCl', by: 'NaOH', take: 25, strong: true, ends: 1 },
  acetic: { name: 'Acetic acid', short: 'CH₃COOH', by: 'NaOH', take: 25, pK: [4.756], top: 0, from: 0, ends: 1 },
  phosphoric: { name: 'Phosphoric acid', short: 'H₃PO₄', by: 'NaOH', take: 10, pK: [2.148, 7.198, 12.35], top: 0, from: 0, ends: 2 },
  ammonia: { name: 'Ammonia', short: 'NH₃', by: 'HCl', take: 25, pK: [9.246], top: 1, from: 1, ends: 1 },
  carbonate: { name: 'Sodium carbonate', short: 'Na₂CO₃', by: 'HCl', take: 10, pK: [6.352, 10.329], top: 0, from: 2, ends: 2 },
}
// c: true concentration of the sample (mol/L), v: titrant added (mL)
export function pH(key, c, v, cT = TITRANT) {
  const s = SAMPLES[key], V = s.take + v, C = c * s.take / V, added = cT * v / V * (s.by === 'NaOH' ? 1 : -1)
  const charge = p => {
    const h = 10 ** -p; let q = h - KW / h + added
    if (s.strong) return q - C
    let t = 1, sum = 1, avg = s.top; s.pK.forEach((k, i) => { t *= 10 ** (p - k); sum += t; avg += (s.top - i - 1) * t }); avg = (avg) / sum
    return q + C * (avg - (s.top - s.from))
  }
  let lo = -1, hi = 15
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; charge(m) > 0 ? (lo = m) : (hi = m) }
  return (lo + hi) / 2
}
export const equivalence = (key, c, n = 1, cT = TITRANT) => n * c * SAMPLES[key].take / cT

// --- Indicators. The color follows the share in the basic form; the pH range is the textbook one.
export const INDICATORS = {
  phenolphthalein: { name: 'Phenolphthalein', pK: 9.4, range: [8.2, 10], colors: [null, [214, 40, 120]], words: ['colorless', 'pink'], see: 8.4 },
  bromothymol: { name: 'Bromothymol blue', pK: 7.1, range: [6, 7.6], colors: [[232, 190, 40], [74, 150, 84], [32, 92, 170]], words: ['yellow', 'blue'], see: 7.1 },
  methyl: { name: 'Methyl orange', pK: 3.7, range: [3.1, 4.4], colors: [[212, 52, 44], [234, 134, 40], [242, 190, 50]], words: ['red', 'yellow'], see: 3.8 },
}
const mix = (a, b, t) => a.map((x, i) => x + t * (b[i] - x))
export function color(ind, p) { // { rgb, strength 0..1 }
  const d = INDICATORS[ind]; if (!d) return { rgb: [190, 214, 218], strength: 0 }
  const f = 1 / (1 + 10 ** (d.pK - p))
  if (!d.colors[0]) return { rgb: d.colors[1], strength: 1 - Math.exp(-6 * f) } // strongly colored: a few percent already shows
  const [a, m, b] = d.colors; return { rgb: f < 0.5 ? mix(a, m, f * 2) : mix(m, b, f * 2 - 1), strength: 1 }
}
// Titrant volume where the color change is seen, and which equivalence point that belongs to.
export function endpoint(key, c, ind) {
  const up = SAMPLES[key].by === 'NaOH', see = INDICATORS[ind].see; let lo = 0, hi = 60
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; (pH(key, c, m) < see) === up ? (lo = m) : (hi = m) }
  const v = (lo + hi) / 2, one = equivalence(key, c), n = Math.max(1, Math.min(SAMPLES[key].ends, Math.round(v / one)))
  return { v, n, error: v / (n * one) - 1 }
}
export const result = (key, v, n, cT = TITRANT) => cT * v / (n * SAMPLES[key].take)

// --- Solutions
export const SOLIDS = {
  copper: { name: 'Copper sulfate', label: 'CuSO₄·5H₂O', M: 249.69, c: 0.1, rgb: [28, 120, 200], deep: 14, powder: '#2f7fc4' },
  permanganate: { name: 'Potassium permanganate', label: 'KMnO₄', M: 158.03, c: 0.02, rgb: [120, 20, 110], deep: 900, powder: '#3d1a3f' },
  salt: { name: 'Sodium chloride', label: 'NaCl', M: 58.44, c: 0.1, rgb: [190, 214, 218], deep: 0, powder: '#fbfbf7' },
}
export const FLASK = 100, PIPETTE = 10 // mL
export const need = s => SOLIDS[s].c * SOLIDS[s].M * FLASK / 1000 // grams
export const molar = (s, grams, mL) => (mL > 0 ? grams / SOLIDS[s].M / mL * 1000 : 0)
export const tint = (s, c) => ({ rgb: SOLIDS[s].rgb, strength: 1 - Math.exp(-SOLIDS[s].deep * c) })

// --- Glassware: how high the liquid stands. A profile is [radius, height] from the bottom up; mL is what it holds at `at`.
export function vessel(profile, mL, at) {
  const radius = y => { for (let i = 1; i < profile.length; i++) { const [r0, y0] = profile[i - 1], [r1, y1] = profile[i]; if (y <= y1 && y1 > y0) return r0 + (r1 - r0) * Math.max(0, y - y0) / (y1 - y0) } return profile.at(-1)[0] }
  const y0 = profile[0][1], top = profile.at(-1)[1], N = 1200, dy = (top - y0) / N, cum = [0]
  for (let i = 0; i < N; i++) { const a = radius(y0 + i * dy), b = radius(y0 + (i + 1) * dy); cum.push(cum[i] + Math.PI * dy * (a * a + a * b + b * b) / 3) }
  const f = Math.min(N - 1, Math.floor((at - y0) / dy)), scale = mL / (cum[f] + (cum[f + 1] - cum[f]) * ((at - y0) / dy - f))
  const level = v => { const g = v / scale; if (g <= 0) return y0; let lo = 0, hi = N; if (g >= cum[N]) return top; while (hi - lo > 1) { const m = (lo + hi) >> 1; cum[m] <= g ? (lo = m) : (hi = m) } return y0 + dy * (lo + (g - cum[lo]) / (cum[hi] - cum[lo])) }
  return { profile, radius, level, bottom: y0, top, holds: cum[N] * scale }
}
