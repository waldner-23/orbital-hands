// Turns what someone types into atoms with positions, for the symmetry topic. No drawing here.
// Simple molecules are built from their electron pairs, complexes from complex.js, and the rest is looked up in PubChem.
import { MOLECULES, symmetrize, cross, dot, unit, len } from './symmetry.js'
import { readComplex, splitCharge, plain, chargeText } from './complex.js'
import { SHAPES } from './ligandfield.js'

const EL = ' H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn'.split(' ')
const RADIUS = { H: 0.31, Be: 0.96, B: 0.84, C: 0.76, N: 0.71, O: 0.66, F: 0.57, Al: 1.21, Si: 1.11, P: 1.07, S: 1.05, Cl: 1.02, Ga: 1.22, Ge: 1.2, As: 1.19, Se: 1.2, Br: 1.2, Kr: 1.16, Sn: 1.39, Sb: 1.39, Te: 1.38, I: 1.39, Xe: 1.4, Pb: 1.46 }
const VALENCE = { Be: 2, B: 3, Al: 3, Ga: 3, In: 3, C: 4, Si: 4, Ge: 4, Sn: 4, Pb: 4, N: 5, P: 5, As: 5, Sb: 5, Bi: 5, O: 6, S: 6, Se: 6, Te: 6, F: 7, Cl: 7, Br: 7, I: 7, Kr: 8, Xe: 8 }
const PULL = { H: 2.2, Be: 1.6, B: 2, C: 2.55, N: 3, O: 3.4, F: 4, Al: 1.6, Si: 1.9, P: 2.2, S: 2.6, Cl: 3.2, Ga: 1.8, Ge: 2, As: 2.2, Se: 2.55, Br: 2.96, Kr: 3, Sn: 1.96, Sb: 2.05, Te: 2.1, I: 2.66, Xe: 2.6, Pb: 2.3, In: 1.8, Bi: 2 }
const ONE = { H: 1, F: 1, Cl: 1, Br: 1, I: 1, O: 2, S: 2, Se: 2, N: 3 } // electrons a neighbor needs from the middle atom
const rad = Math.PI / 180, dir = (polar, around) => [Math.sin(polar * rad) * Math.cos(around * rad), Math.sin(polar * rad) * Math.sin(around * rad), Math.cos(polar * rad)]
const ring = (n, polar = 90, from = 0) => Array.from({ length: n }, (_, i) => dir(polar, from + i * 360 / n)), Z = [0, 0, 1], N = [0, 0, -1]
// Directions for a number of neighbors and lone pairs. Lone pairs squeeze the angles a little, as in water and ammonia.
const PAIRS = {
  '2,0': ['Linear', [Z, N]], '3,0': ['Trigonal planar', ring(3)], '2,1': ['Bent', [dir(59.5, 0), dir(59.5, 180)]], '4,0': ['Tetrahedral', [Z, ...ring(3, 109.4712206)]], '3,1': ['Trigonal pyramidal', ring(3, 112)], '2,2': ['Bent', [dir(52.25, 0), dir(52.25, 180)]],
  '5,0': ['Trigonal bipyramidal', [Z, N, ...ring(3)]], '4,1': ['Seesaw', [dir(87, 90), dir(87, -90), dir(51, 0), dir(51, 180)]], '3,2': ['T-shaped', [dir(87.5, 0), dir(87.5, 180), Z]], '2,3': ['Linear', [Z, N]],
  '6,0': ['Octahedral', [Z, N, ...ring(4)]], '5,1': ['Square pyramidal', [Z, ...ring(4, 84.8)]], '4,2': ['Square planar', ring(4)], '7,0': ['Pentagonal bipyramidal', [Z, N, ...ring(5)]], '1,3': ['Linear', [Z]], '1,0': ['Linear', [Z]], '1,1': ['Linear', [Z]], '1,2': ['Linear', [Z]],
}
const both = l => [...l, ...l.map(([e, x, y, z]) => [e, -x, -y, -z])], circle = (el, n, r, z, from = 0) => ring(n, 90, from).map(([x, y]) => [el, x * r, y * r, z])
// Well-known shapes that a formula alone doesn't give.
const pyramid = (el, a) => { const r = a / Math.sqrt(3), h = a * Math.sqrt(2 / 3); return [[el, 0, 0, h * 0.75], ...circle(el, 3, r, -h / 4)] }
const g = (1 + Math.sqrt(5)) / 2, ico = [0, 1, 2].flatMap(k => [1, -1].flatMap(a => [g, -g].map(b => { const p = [0, 0, 0]; p[(k + 1) % 3] = a; p[(k + 2) % 3] = b; return p })))
const KNOWN = {
  ferrocene: ['Ferrocene, eclipsed', 'The two rings line up. This is its lowest-energy form, but the rings turn easily. Type “staggered ferrocene” for the other.', [['Fe', 0, 0, 0], ...[1.66, -1.66].flatMap(z => [...circle('C', 5, 1.22, z), ...circle('H', 5, 2.3, z)])]],
  'staggered ferrocene': ['Ferrocene, staggered', 'One ring is turned 36°, so its carbons sit over the gaps of the other. Type “eclipsed ferrocene” for the other.', [['Fe', 0, 0, 0], ...both([...circle('C', 5, 1.22, 1.66), ...circle('H', 5, 2.3, 1.66)])]],
  diborane: ['Diborane', '', [['B', 0.885, 0, 0], ['B', -0.885, 0, 0], ['H', 0, 0, 0.98], ['H', 0, 0, -0.98], ...both([['H', 1.46, 1.04, 0], ['H', 1.46, -1.04, 0]])]],
  p4: ['White phosphorus', '', pyramid('P', 2.21)],
  s8: ['Sulfur, S₈', '', [...circle('S', 4, 2.35, 0.5), ...circle('S', 4, 2.35, -0.5, 45)]],
  n2o: ['Nitrous oxide', '', [['N', 0, 0, -1.13], ['N', 0, 0, 0], ['O', 0, 0, 1.19]]],
  n2o4: ['Dinitrogen tetroxide', '', both([['N', 0.89, 0, 0], ['O', 1.36, 1.1, 0], ['O', 1.36, -1.1, 0]])],
  b12h12: ['Dodecaborate, [B₁₂H₁₂]²⁻', '', ico.flatMap(p => [['B', ...p.map(x => x * 0.895)], ['H', ...p.map(x => x * 1.52)]])],
}
const ALSO = { 'fe(c5h5)2': 'ferrocene', 'fe(cp)2': 'ferrocene', 'ferrocene staggered': 'staggered ferrocene', 'ferrocene (staggered)': 'staggered ferrocene', 'eclipsed ferrocene': 'ferrocene', 'ferrocene eclipsed': 'ferrocene', 'ferrocene (eclipsed)': 'ferrocene', 'ferrocene, eclipsed': 'ferrocene', 'ferrocene, staggered': 'staggered ferrocene', b2h6: 'diborane', 'white phosphorus': 'p4', 'nitrous oxide': 'n2o', 'dinitrogen tetroxide': 'n2o4', '[b12h12]2-': 'b12h12', 'b12h12 2-': 'b12h12' }
const NAMES = { 'sulfur dioxide': 'SO2', 'sulfur trioxide': 'SO3', 'nitrogen dioxide': 'NO2', ozone: 'O3', 'hydrogen sulfide': 'H2S', 'sulfur tetrafluoride': 'SF4', 'chlorine trifluoride': 'ClF3', 'bromine pentafluoride': 'BrF5', 'iodine heptafluoride': 'IF7', 'xenon difluoride': 'XeF2', 'phosphorus pentachloride': 'PCl5', 'phosphorus pentafluoride': 'PF5', 'phosphorus trichloride': 'PCl3', phosphine: 'PH3', ammonium: 'NH4 +', hydronium: 'H3O +', nitrate: 'NO3 -', nitrite: 'NO2 -', carbonate: 'CO3 2-', sulfate: 'SO4 2-', sulfite: 'SO3 2-', phosphate: 'PO4 3-', perchlorate: 'ClO4 -', triiodide: 'I3 -', chloroform: 'CHCl3', dichloromethane: 'CH2Cl2', 'carbon tetrachloride': 'CCl4', phosgene: 'COCl2', formaldehyde: 'CH2O', 'hydrogen cyanide': 'HCN', 'carbon disulfide': 'CS2', 'carbon monoxide': 'CO', 'hydrogen chloride': 'HCl', nitrogen: 'N2', oxygen: 'O2', hydrogen: 'H2', chlorine: 'Cl2', silane: 'SiH4', 'aluminium chloride': 'AlCl3', 'boron trichloride': 'BCl3' }
const SAMES = { 'dihydrogen monoxide': 'water', 'trans-1,2-dichloroethene': 'dce', 'trans-1,2-dichloroethylene': 'dce', propadiene: 'allene', '1,2-propadiene': 'allene', 'sulphur hexafluoride': 'sf6' }

const pretty = s => s.replace(/\d+/g, d => [...d].map(c => '₀₁₂₃₄₅₆₇₈₉'[c]).join(''))
const gap = (a, b, order) => (RADIUS[a] ?? 1.3) + (RADIUS[b] ?? 1.3) - (order === 3 ? 0.27 : order === 2 ? 0.12 : 0) // rough single, double and triple bonds

// A formula with one middle atom: SO2, PCl5, CHCl3, NO3-.
export function simple(formula, q = 0) {
  const parts = []; let rest = formula; for (let m; (m = rest.match(/^([A-Z][a-z]?)(\d*)/)); rest = rest.slice(m[0].length)) parts.push([m[1], +m[2] || 1])
  if (rest || !parts.length) return null
  const count = {}; for (const [e, n] of parts) count[e] = (count[e] || 0) + n
  const els = Object.keys(count), total = els.reduce((s, e) => s + count[e], 0); if (total < 2 || total > 8 || els.some(e => !(e in PULL))) return null
  const charged = pretty(formula) + chargeText(q)
  if (total === 2) { const [a, b = a] = els, k = Math.max(1, Math.min(3, a === 'H' || b === 'H' ? 1 : Math.round((Math.min(8, 16 - (VALENCE[a] || 0) - (VALENCE[b] || 0) + q)) / 2))); return { name: charged, note: '', atoms: [[a, 0, 0, 0], [b, 0, 0, gap(a, b, k)]], bonds: [{ i: 0, j: 1, order: k }] } }
  const mid = els.length === 1 ? els[0] : els.filter(e => count[e] === 1 && e !== 'H' && VALENCE[e]).sort((a, b) => PULL[a] - PULL[b])[0]; if (!mid) return null
  count[mid]--; const outer = els.flatMap(e => Array(count[e]).fill(e)); if (outer.some(e => !ONE[e])) return null
  if (outer.includes('H') && outer.some(e => e === 'O' || e === 'N') && !(mid === 'C')) return null // HNO3, HClO: the H isn't on the middle atom
  if (mid === 'C' && outer.includes('H') && q) return null
  const left = VALENCE[mid] - q - outer.reduce((s, e) => s + ONE[e], 0); if (left < 0 || (mid === 'C' && left)) return null
  const lone = Math.ceil(left / 2), plan = PAIRS[`${outer.length},${lone}`]; if (!plan) return null
  // In a trigonal bipyramid the more electronegative atoms take the ends of the axis; a double-bonded O stays in the middle belt.
  const ends = ['5,0', '4,1', '3,2'].includes(`${outer.length},${lone}`); outer.sort((a, b) => (ends ? (a === 'O') - (b === 'O') : 0) || PULL[b] - PULL[a])
  if (`${outer.length},${lone}` === '5,1' || `${outer.length},${lone}` === '4,0' || `${outer.length},${lone}` === '6,0') { const n = e => outer.filter(x => x === e).length; outer.sort((a, b) => n(a) - n(b) || PULL[b] - PULL[a]) } // the odd one out goes on the main axis
  // Bonds shared out over equal oxygens (nitrate, sulfate, ozone) are drawn as one and a half.
  const share = q < 0 || left % 2 || els.length === 1 || ('NCB'.includes(mid) && outer.reduce((s, e) => s + ONE[e], 0) > 4), order = e => (ONE[e] === 1 ? 1 : ONE[e] === 3 ? 3 : share ? 1.5 : 2)
  const u = left % 2 ? [dir(67, 0), dir(67, 180)] : plan[1]; if (left % 2 && outer.length !== 2) return null
  return { name: charged, note: `${plan[0]}: ${outer.length} neighbors${lone ? ` and ${left % 2 ? 'one lone electron' : lone === 1 ? 'one lone pair' : `${lone} lone pairs`}` : ', no lone pairs'} on ${mid}.`, atoms: [[mid, 0, 0, 0], ...outer.map((e, i) => [e, ...u[i].map(x => x * gap(mid, e, order(e)))])], bonds: outer.map((e, i) => ({ i: 0, j: i + 1, order: order(e) })) }
}

// A complex, with every ligand that isn't a single atom or a straight CO or CN drawn as one ball.
export function fromComplex(c) {
  const dirs = SHAPES[c.shape].dirs.map(([a, b, d]) => [d, a, b]), atoms = [[c.metal, 0, 0, 0]], bonds = [], at = []; const balls = new Set(); let rings = false
  c.places.forEach((l, k) => {
    const u = dirs[k], one = /^(F|Cl|Br|I|O|H)$/.test(l.el) && l.bite === 1 && l.text !== 'H₂O' && !/^(OH|ONO)/.test(l.text), t = l.text.replace(/[⁰-⁹²³¹]*[⁺⁻]$/, ''), straight = { CO: ['C', 'O'], CN: ['C', 'N'] }[t]
    at[k] = atoms.length
    if (straight) { atoms.push([straight[0], ...u.map(x => x * 1.9)], [straight[1], ...u.map(x => x * 3.05)]); bonds.push({ i: 0, j: at[k], order: 1 }, { i: at[k], j: at[k] + 1, order: 3 }) }
    else { atoms.push([one || l.bite > 1 ? l.el : t, ...u.map(x => x * 2)]); bonds.push({ i: 0, j: at[k], order: 1 }); if (!one && l.bite === 1) balls.add(t) }
  })
  for (const [a, b] of c.links) { rings = true; const m = unit(dirs[a].map((x, i) => x + dirs[b][i])).map(x => x * 2.75); bonds.push({ i: at[a], j: atoms.length, order: 1 }, { i: at[b], j: atoms.length, order: 1 }); atoms.push(['link', ...m]) }
  const b = [...balls]
  return { name: c.formula, note: `${SHAPES[c.shape].name}, with ideal angles.${b.length ? ` Each ${b.join(' and ')} counts as one ball.` : ''}${rings ? ' The gray balls stand for the bridges of the chelate rings.' : ''}${c.notes.map(n => ' ' + n).join('')}`, atoms, bonds }
}

// PubChem's record: atom numbers, bonds and one computed 3D shape.
export function fromRecord(json) {
  const c = json?.PC_Compounds?.[0], xyz = c?.coords?.[0]?.conformers?.[0], el = c?.atoms?.element?.map(n => EL[n]); if (!xyz?.z || !el || el.some(e => !e)) return null
  if (el.length > 80) return { error: `That molecule has ${el.length} atoms, too many to show clearly. The limit is 80.` }
  const id = new Map(c.atoms.aid.map((a, i) => [a, i])), raw = el.map((e, i) => ({ el: e, p: [xyz.x[i], xyz.y[i], xyz.z[i]] })), bonds = (c.bonds?.aid1 || []).map((a, i) => ({ i: id.get(a), j: id.get(c.bonds.aid2[i]), order: Math.min(3, c.bonds.order[i]) }))
  const { atoms, maps, moved } = symmetrize(raw)
  // Benzene rings are written with alternating bonds; bonds that symmetry makes equal are drawn equal.
  const key = (i, j) => (i < j ? `${i},${j}` : `${j},${i}`), known = new Map(bonds.map(b => [key(b.i, b.j), b.order]))
  for (const b of bonds) { const r = ringOf(bonds, b); if (r?.length === 6 && r.every((a, k) => { const n = r[(k + 1) % 6], d = len(atoms[a].p.map((x, q) => x - atoms[n].p[q])); return d > 1.28 && d < 1.45 }) && r.every(a => bonds.some(x => (x.i === a || x.j === a) && x.order === 2))) b.flat = true }
  for (const b of bonds) { const all = maps.map(m => known.get(key(m[b.i], m[b.j]))).filter(Boolean), mean = all.reduce((s, x) => s + x, 0) / (all.length || 1); b.mean = b.flat || (mean > 1.01 && mean < 1.99) ? 1.5 : b.order }
  return { atoms: atoms.map(a => [a.el, ...a.p]), bonds: bonds.map(b => ({ i: b.i, j: b.j, order: b.mean })), moved }
}
export function ringOf(bonds, b) { // the smallest ring this bond is in, up to six atoms
  let paths = [[b.i]]
  for (let n = 0; n < 5; n++) { const next = []; for (const p of paths) for (const c of bonds) { if (c === b) continue; const e = p.at(-1), o = c.i === e ? c.j : c.j === e ? c.i : -1; if (o < 0 || p.includes(o)) continue; if (o === b.j) return [...p, o]; next.push([...p, o]) } paths = next }
  return null
}

const HOME = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/'
// Everything that can be answered without the internet. null means: look it up.
export function known(typed) {
  const s = plain(typed), k = s.toLowerCase(); if (!s) return { error: 'Type a formula or a name first.' }
  const mine = SAMES[k] || Object.keys(MOLECULES).find(m => m === k || MOLECULES[m].name.toLowerCase() === k || plain(MOLECULES[m].formula).toLowerCase() === k && !/[a-z]/.test(s[0]) && plain(MOLECULES[m].formula) === s); if (mine && MOLECULES[mine]) return { key: mine }
  const lib = KNOWN[ALSO[k] || k]; if (lib) return { name: lib[0], note: lib[1], atoms: lib[2] }
  const [f, q] = splitCharge(NAMES[k] || s), one = /^[A-Z]/.test(f) ? simple(f.replace(/^\[|\]$|\s/g, ''), q || 0) : /^\[[A-Z]/.test(f) ? simple(f.replace(/[[\]]/g, ''), q || 0) : null; if (one) return one
  const c = readComplex(s); return c ? (c.error ? c : fromComplex(c)) : q !== null && q !== undefined && !/^[a-z]/.test(s) ? { error: 'I can’t build that ion. Try its name, or a formula with one atom in the middle, like SO4 2-.' } : null
}
export async function find(typed, get = fetch) {
  const here = known(typed); if (here) return here
  const s = plain(typed); let r
  try { r = await get(`${HOME}${encodeURIComponent(s)}/record/JSON?record_type=3d`, { signal: AbortSignal.timeout(15000) }) } catch { return { error: 'I couldn’t reach PubChem. Check the internet connection and try again.' } }
  if (r.status === 404) return { error: `I found no 3D shape for “${s}”. Check the spelling, or try its formula.` }
  if (!r.ok) return { error: 'PubChem is busy. Try again in a moment.' }
  const m = fromRecord(await r.json().catch(() => null)); if (!m) return { error: `PubChem has no usable 3D shape for “${s}”.` }; if (m.error) return m
  return { ...m, name: s[0].toUpperCase() + s.slice(1), note: 'Shape from PubChem: one computed form. Bonds that turn freely can give others, with other symmetry.' }
}
