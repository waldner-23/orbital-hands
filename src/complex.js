// Reads a metal complex from what someone types: [Fe(CN)6]4-, K4[Fe(CN)6], cisplatin, tetraamminecopper(II).
// Gives the metal, its d electrons, the likely shape and spin, and which ligand sits where. No drawing here.
import { SHAPES } from './ligandfield.js'

const row = (from, group, text) => text.split(' ').map((el, i) => [el, { group: group + i, row: from }])
const METALS = Object.fromEntries([...row(4, 3, 'Sc Ti V Cr Mn Fe Co Ni Cu Zn'), ...row(5, 3, 'Y Zr Nb Mo Tc Ru Rh Pd Ag Cd'), ...row(6, 4, 'Hf Ta W Re Os Ir Pt Au Hg')])
const NAMED = { Sc: 'scandium', Ti: 'titanium', V: 'vanadium', Cr: 'chromium', Mn: 'manganese', Fe: 'iron', Co: 'cobalt', Ni: 'nickel', Cu: 'copper', Zn: 'zinc', Y: 'yttrium', Zr: 'zirconium', Nb: 'niobium', Mo: 'molybdenum', Tc: 'technetium', Ru: 'ruthenium', Rh: 'rhodium', Pd: 'palladium', Ag: 'silver', Cd: 'cadmium', Hf: 'hafnium', Ta: 'tantalum', W: 'tungsten', Re: 'rhenium', Os: 'osmium', Ir: 'iridium', Pt: 'platinum', Au: 'gold', Hg: 'mercury' }
const ATE = { Fe: 'ferrate', Cu: 'cuprate', Ag: 'argentate', Au: 'aurate', W: 'tungstate', Hg: 'mercurate', Sc: 'scandate', Co: 'cobaltate', Ni: 'nickelate', Zn: 'zincate', Mn: 'manganate', Mo: 'molybdate' }
const ate = el => ATE[el] || NAMED[el].replace(/ium$|um$/, 'ate')
// Oxidation states met in ordinary complexes, the usual one first. Used only when no charge was typed.
const USUAL = { Sc: [3], Ti: [3, 4, 2], V: [3, 4, 2, 5], Cr: [3, 2, 0, 6], Mn: [2, 3, 4, 7, 1], Fe: [2, 3, 0], Co: [3, 2, 1], Ni: [2, 0], Cu: [2, 1], Zn: [2], Mo: [3, 0, 4, 5, 6], Ru: [2, 3, 8, 4], Rh: [3, 1], Pd: [2, 4, 0], Ag: [1], Cd: [2], W: [0, 4, 6], Re: [1, 3, 5, 7], Os: [2, 3, 8, 4, 6], Ir: [3, 1], Pt: [2, 4, 0, 6], Au: [3, 1], Hg: [2] }

// token: charge, donor atoms, pi behaviour, donor element, strong field?, names used in systematic names
const T = (text, q, bite, kind, el, strong, ...names) => ({ text, q, bite, kind, el, strong, names })
const LIST = [
  T('NH₃', 0, 1, 'sigma', 'N', 0, 'ammine'), T('H₂O', 0, 1, 'donor', 'O', 0, 'aqua', 'aquo'), T('CN⁻', -1, 1, 'acceptor', 'C', 1, 'cyanido', 'cyano'), T('CO', 0, 1, 'acceptor', 'C', 1, 'carbonyl'),
  T('NCS⁻', -1, 1, 'donor', 'N', 0, 'isothiocyanato', 'thiocyanato-n'), T('SCN⁻', -1, 1, 'donor', 'S', 0, 'thiocyanato'), T('NO₂⁻', -1, 1, 'acceptor', 'N', 1, 'nitro', 'nitrito-n'), T('ONO⁻', -1, 1, 'donor', 'O', 0, 'nitrito'), T('NO⁺', 1, 1, 'acceptor', 'N', 1, 'nitrosyl'),
  T('F⁻', -1, 1, 'donor', 'F', 0, 'fluorido', 'fluoro'), T('Cl⁻', -1, 1, 'donor', 'Cl', 0, 'chlorido', 'chloro'), T('Br⁻', -1, 1, 'donor', 'Br', 0, 'bromido', 'bromo'), T('I⁻', -1, 1, 'donor', 'I', 0, 'iodido', 'iodo'), T('OH⁻', -1, 1, 'donor', 'O', 0, 'hydroxido', 'hydroxo'), T('O²⁻', -2, 1, 'donor', 'O', 0, 'oxido', 'oxo'), T('N₃⁻', -1, 1, 'donor', 'N', 0, 'azido'),
  T('H⁻', -1, 1, 'sigma', 'H', 1, 'hydrido'), T('CH₃⁻', -1, 1, 'sigma', 'C', 1, 'methyl'), T('py', 0, 1, 'sigma', 'N', 0, 'pyridine'), T('PPh₃', 0, 1, 'acceptor', 'P', 1, 'triphenylphosphine'), T('PMe₃', 0, 1, 'acceptor', 'P', 1, 'trimethylphosphine'),
  T('en', 0, 2, 'sigma', 'N', 0, 'ethylenediamine', 'ethane-1,2-diamine'), T('ox²⁻', -2, 2, 'donor', 'O', 0, 'oxalato'), T('bipy', 0, 2, 'acceptor', 'N', 1, 'bipyridine', "2,2'-bipyridine"), T('phen', 0, 2, 'acceptor', 'N', 1, 'phenanthroline', '1,10-phenanthroline'), T('acac⁻', -1, 2, 'donor', 'O', 0, 'acetylacetonato'), T('CO₃²⁻', -2, 2, 'donor', 'O', 0, 'carbonato'),
  T('terpy', 0, 3, 'acceptor', 'N', 1, 'terpyridine'), T('dien', 0, 3, 'sigma', 'N', 0, 'diethylenetriamine'), T('EDTA⁴⁻', -4, 6, 'donor', 'N', 0, 'ethylenediaminetetraacetato', 'edta'),
]
const by = Object.fromEntries(LIST.map(l => [l.text, l]))
const SPELL = { NH3: 'NH₃', H3N: 'NH₃', H2O: 'H₂O', OH2: 'H₂O', aq: 'H₂O', CN: 'CN⁻', NC: 'CN⁻', CO: 'CO', NCS: 'NCS⁻', SCN: 'SCN⁻', NO2: 'NO₂⁻', ONO: 'ONO⁻', NO: 'NO⁺', F: 'F⁻', Cl: 'Cl⁻', Br: 'Br⁻', I: 'I⁻', OH: 'OH⁻', HO: 'OH⁻', O: 'O²⁻', N3: 'N₃⁻', H: 'H⁻', CH3: 'CH₃⁻', Me: 'CH₃⁻', py: 'py', C5H5N: 'py', PPh3: 'PPh₃', PMe3: 'PMe₃', en: 'en', ox: 'ox²⁻', C2O4: 'ox²⁻', bipy: 'bipy', bpy: 'bipy', phen: 'phen', acac: 'acac⁻', CO3: 'CO₃²⁻', terpy: 'terpy', tpy: 'terpy', dien: 'dien', EDTA: 'EDTA⁴⁻', edta: 'EDTA⁴⁻', Y: 'EDTA⁴⁻' }
const TOKENS = Object.keys(SPELL).filter(k => k !== 'Y').sort((a, b) => b.length - a.length)
const COMMON = { cisplatin: 'cis-[Pt(NH3)2Cl2]', transplatin: 'trans-[Pt(NH3)2Cl2]', ferrocyanide: '[Fe(CN)6]4-', ferricyanide: '[Fe(CN)6]3-', 'potassium ferrocyanide': '[Fe(CN)6]4-', 'potassium ferricyanide': '[Fe(CN)6]3-', 'prussian blue': '[Fe(CN)6]4-', "tollens' reagent": '[Ag(NH3)2]+', 'tollens reagent': '[Ag(NH3)2]+', "wilkinson's catalyst": '[RhCl(PPh3)3]', 'wilkinsons catalyst': '[RhCl(PPh3)3]', "vaska's complex": 'trans-[IrCl(CO)(PPh3)2]', 'nickel carbonyl': '[Ni(CO)4]', "zeise's salt": null, permanganate: '[MnO4]-', 'potassium permanganate': '[MnO4]-', chromate: '[CrO4]2-', ferrioxalate: '[Fe(ox)3]3-', nitroprusside: '[Fe(CN)5NO]2-', 'sodium nitroprusside': '[Fe(CN)5NO]2-', ferroin: '[Fe(phen)3]2+', "schweizer's reagent": '[Cu(NH3)4]2+', "magnus's green salt": '[PtCl4]2-', 'iron pentacarbonyl': '[Fe(CO)5]' }
const IONS = { K: 1, Na: 1, Li: 1, Rb: 1, Cs: 1, NH4: 1, H: 1, Ag: 1, Ba: 2, Ca: 2, Mg: 2 }, ANIONS = { Cl: 1, Br: 1, I: 1, F: 1, NO3: 1, ClO4: 1, BF4: 1, PF6: 1, OH: 1, SO4: 2 }

export const plain = s => s.trim().replace(/[₀-₉]/g, c => '₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).replace(/⁺/g, '+').replace(/[⁻−–—]/g, '-').replace(/’/g, "'").replace(/[{]/g, '[').replace(/[}]/g, ']').replace(/\s+/g, ' ')
const low = n => [...String(n)].map(c => '₀₁₂₃₄₅₆₇₈₉'[c]).join(''), high = n => [...String(n)].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')
export const chargeText = q => (q ? `${Math.abs(q) > 1 ? high(Math.abs(q)) : ''}${q > 0 ? '⁺' : '⁻'}` : '')
export const roman = n => ({ 0: '0', '-1': '−I', '-2': '−II' })[n] ?? ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][n]
const bare = t => t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻]$/, ''), fail = why => ({ error: why })

// "4-", "-4", "^4-", "--": a charge at the end. Without brackets a digit before the sign needs a space or ^, or CuCl4- would be read as 4-.
export function splitCharge(s) {
  let m = s.match(/^(.*[\])])\s*\^?\(?(\d*)([+-])\)?$/) || s.match(/^(.*?)(?:\s+\^?|\^)\(?(\d*)([+-])\)?$/)
  if (m) return [m[1].trim(), (m[3] === '+' ? 1 : -1) * (+m[2] || 1)]
  m = s.match(/^(.*?)(?:\s*\^?|\^)\(?([+-])(\d+)\)?$/); if (m && m[1]) return [m[1].trim(), (m[2] === '+' ? 1 : -1) * +m[3]]
  m = s.match(/^([^[(]*\d)(\d)([+-])$/); if (m) return [m[1], (m[3] === '+' ? 1 : -1) * +m[2]] // SO42-, CuCl42-
  m = s.match(/^(.*?)([+-]+)$/); return m && m[1] ? [m[1].trim(), (m[2][0] === '+' ? 1 : -1) * m[2].length] : [s, null]
}
function ligands(s) { // "(NH3)4Cl2" -> tokens, or the piece that can't be read
  const out = []
  while (s) {
    let m = s.match(/^\(([^()]+)\)(\d*)/) || s.match(/^\[([^[\]]+)\](\d*)/), t
    if (m) t = SPELL[m[1]] || SPELL[m[1].toLowerCase()]
    else { const k = TOKENS.find(k => s.startsWith(k)); if (k) { m = s.slice(k.length).match(/^(\d*)/); m = [k + m[0], k, m[1]]; t = SPELL[k] } }
    if (!t) return { bad: m ? m[1] : s }
    for (let i = 0; i < (+m[2] || 1); i++) out.push(by[t]); if (out.length > 12) return { bad: s }
    s = s.slice(m[0].length)
  }
  return { out }
}
const COUNT = { mono: 1, di: 2, bis: 2, tri: 3, tris: 3, tetra: 4, tetrakis: 4, penta: 5, hexa: 6 }
function systematic(s) { // hexaamminecobalt(III), potassium hexacyanoferrate(II)
  s = s.toLowerCase().replace(/\s+(ion|complex|chloride|bromide|nitrate|sulfate|perchlorate|iodide)$/, '').replace(/\s+\(/g, '('); const m = s.match(/\(\s*(0|i|ii|iii|iv|v|vi|vii)\s*\)$/); let ox = null
  if (m) { ox = ['0', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'].indexOf(m[1]); s = s.slice(0, m.index).trim() }
  const metal = Object.keys(METALS).find(e => s.endsWith(NAMED[e]) || s.endsWith(ate(e))); if (!metal) return null
  s = s.slice(0, -(s.endsWith(NAMED[metal]) ? NAMED[metal] : ate(metal)).length); s = s.split(' ').pop()
  const names = LIST.flatMap(l => l.names.map(n => [n, l])).sort((a, b) => b[0].length - a[0].length), out = []
  while (s = s.replace(/^[-\s]+/, '')) {
    let hit = null
    for (const [p, n] of [...Object.entries(COUNT).sort((a, b) => b[0].length - a[0].length), ['', 1]]) {
      if (!s.startsWith(p)) continue; const r = s.slice(p.length), [, l] = names.find(([w]) => r.startsWith(w) || r.startsWith(`(${w})`)) || []; if (!l) continue
      const w = l.names.filter(w => r.startsWith(w) || r.startsWith(`(${w})`)).sort((a, b) => b.length - a.length)[0]; hit = { n, l, len: p.length + w.length + (r[0] === '(' ? 2 : 0) }; break
    }
    if (!hit) return out.length ? { bad: s } : null
    for (let i = 0; i < hit.n; i++) out.push(hit.l); s = s.slice(hit.len)
  }
  return out.length ? { metal, out, ox } : null
}

// Where the ligands go: for each place in the shape, the ligand (by number), with links inside a chelate.
const CIS = [[0, 2], [1, 4], [3, 5]]
function arrange(shape, list, iso) {
  const n = SHAPES[shape].dirs.length, at = Array(n).fill(-1), links = [], order = list.map((l, i) => i).sort((a, b) => list[b].bite - list[a].bite)
  const big = order.filter(i => list[i].bite > 1), put = (i, ...p) => { p.forEach(k => { at[k] = i }); for (let k = 1; k < p.length; k++) links.push([p[k - 1], p[k]]) }
  let kind = ''
  if (list[big[0]]?.bite === 6) { at.fill(big[0]); links.push([0, 2], [0, 3], [0, 4], [2, 1], [2, 5]) }
  else if (list[big[0]]?.bite === 3) { put(big[0], 0, 2, 1); if (list[big[1]]?.bite === 3) put(big[1], 4, 3, 5) }
  else if (big.length) {
    const flat = shape === 'squarePlanar' || (shape === 'octahedral' && big.length === 2 && iso !== 'cis'); if (shape === 'octahedral' && big.length === 2) kind = iso === 'cis' ? 'cis' : 'trans'
    big.forEach((i, k) => put(i, ...(shape === 'octahedral' && !flat ? CIS[k] : shape === 'trigonalBipyramid' ? [[0, 3], [1, 4]][k] : shape === 'squarePyramid' || flat ? [[0, 2], [1, 3]][k] : [[0, 1], [2, 3]][k])))
  }
  // One-tooth ligands, in groups of the same kind, biggest group first.
  const sets = [...order.filter(i => list[i].bite === 1).reduce((m, i) => m.set(list[i].text, [...(m.get(list[i].text) || []), i]), new Map()).values()].sort((a, b) => b.length - a.length), size = sets.map(s => s.length).join()
  const fill = (s, places) => s.forEach((i, k) => { at[places[k]] = i })
  if (shape === 'octahedral' && size === '4,2') { kind = iso === 'cis' ? 'cis' : 'trans'; fill(sets[1], kind === 'cis' ? [0, 2] : [4, 5]) }
  else if (shape === 'octahedral' && size === '3,3') { kind = iso === 'mer' ? 'mer' : 'fac'; fill(sets[0], kind === 'mer' ? [0, 1, 2] : [0, 2, 4]) }
  else if (shape === 'octahedral' && size === '2,2,2') { kind = iso === 'cis' ? 'cis' : 'trans'; if (kind === 'trans') { fill(sets[0], [0, 1]); fill(sets[1], [2, 3]) } else { fill(sets[0], [0, 2]); fill(sets[1], [1, 4]) } }
  else if (shape === 'squarePlanar' && (size === '2,2' || size === '2,1,1')) { kind = iso === 'cis' ? 'cis' : 'trans'; fill(sets[0], kind === 'cis' ? [0, 2] : [0, 1]) }
  else if ((shape === 'octahedral' || shape === 'squarePyramid') && sets.length === 2 && sets[1].length === 1 && !big.length) fill(sets[1], [4])
  else if (shape === 'trigonalBipyramid' && size === '3,2') fill(sets[1], [3, 4])
  for (const s of sets) for (const i of s) if (!at.includes(i)) at[at.indexOf(-1)] = i
  return { at, links, iso: kind }
}

function shapeOf(el, d, list, n) {
  const m = METALS[el], many = f => list.filter(f).length, strong = many(l => l.strong) * 2 >= list.length
  if (n === 6) return 'octahedral'
  if (n === 5) return list.some(l => l.text === 'O²⁻') || (el === 'Ni' && many(l => l.text === 'CN⁻') === 5) || (el === 'Co' && d === 7) ? 'squarePyramid' : 'trigonalBipyramid'
  if (n === 4) { if (d === 8 && (m.row > 4 || strong || el === 'Au' || (el === 'Ni' && list.some(l => l.bite > 1 && l.el === 'N')))) return 'squarePlanar'; return el === 'Cu' && d === 9 && !list.every(l => 'Cl⁻ Br⁻'.includes(l.text)) ? 'squarePlanar' : 'tetrahedral' }
  return n === 3 ? 'trigonalPlanar' : n === 2 ? 'linear' : null
}
function spinOf(el, d, ox, list, shape) {
  const strong = list.filter(l => l.strong).length * 2 >= list.length
  if (shape === 'tetrahedral') return 'high'
  if (METALS[el].row > 4 || shape === 'squarePlanar' || strong || ox === 4) return 'low'
  return el === 'Co' && ox === 3 && !list.every(l => l.text === 'F⁻') && list.filter(l => l.text === 'F⁻').length < 4 ? 'low' : 'high'
}

// Returns null when it isn't a metal complex at all, { error } when it is one we can't show, or the complex.
export function readComplex(typed) {
  let s = plain(typed), iso = '', q = null, el, list, ox = null, guessed = false
  const key = s.toLowerCase(); if (key === 'ferrocene') return fail('Ferrocene’s rings don’t sit at corners of a shape. See it under Symmetry elements.')
  if (COMMON[key] === null) return fail('That one holds an alkene side-on, which these shapes can’t show.'); if (Object.hasOwn(COMMON, key)) s = COMMON[key]
  const i = s.match(/^\(?(cis|trans|fac|mer)\)?[-\s]/i); if (i) { iso = i[1].toLowerCase(); s = s.slice(i[0].length) }
  const name = /^[a-z(\d,'-]/i.test(s) && /[a-z]{5}/i.test(s) ? systematic(s) : null
  if (name) { if (name.bad) return fail(`I don’t know the ligand in “${name.bad}”.`); el = name.metal; list = name.out; ox = name.ox }
  else {
    const br = s.match(/^([A-Za-z0-9()]*)\[(.+)\]([^[\]]*)$/)
    let core = s
    if (br) {
      core = br[2]; const front = br[1].match(/^\(?(NH4|[A-Z][a-z]?)\)?(\d*)$/), rest = br[3].trim()
      if (br[1] && !(front && IONS[front[1]])) return METALS[(core.match(/^[A-Z][a-z]?/) || [])[0]] ? fail(`I can’t read “${br[1]}” in front of the bracket.`) : null
      if (front) q = -IONS[front[1]] * (+front[2] || 1)
      if (rest) { const c = splitCharge(`]${rest}`); if (c[1] !== null && c[0] === ']') q = c[1]; else { const a = rest.replace(/[·.*].*$/, '').match(/^\(?(NO3|ClO4|BF4|PF6|SO4|OH|Cl|Br|I|F)\)?(\d*)$/); if (!a) return fail(`I can’t read “${rest}” after the bracket.`); q = ANIONS[a[1]] * (+a[2] || 1) } }
    } else { [core, q] = splitCharge(s); core = core.replace(/\s/g, '') }
    const k = core.match(/^(K|Na|Cs|Rb|Li)(\d?)(?=[A-Z])/); if (!br && k && METALS[(core.slice(k[0].length).match(/^[A-Z][a-z]?/) || [])[0]]) { core = core.slice(k[0].length); q = -(+k[2] || 1) }
    const m = core.match(/^([A-Z][a-z]?)/), two = m && METALS[m[1]] && m[1]; if (!two) return null
    if (/^\d/.test(core.slice(two.length))) return fail('That has more than one metal atom. Only one fits in the middle here.')
    el = two; const got = ligands(core.slice(el.length).replace(/^\((I|II|III|IV|V|VI)\)/, '')); if (got.bad) return br || /\(/.test(core) ? fail(`I don’t know the ligand “${got.bad}”.`) : fail(`I can’t read “${got.bad}” as a ligand. Try the complex in brackets, like [${el}(H2O)6]2+.`)
    list = got.out; if (!list.length) return fail(`${NAMED[el][0].toUpperCase() + NAMED[el].slice(1)} needs its ligands too, like [${el}(H2O)6]2+.`)
  }
  const sum = list.reduce((t, l) => t + l.q, 0), g = METALS[el].group, can = x => x >= 0 && g - x >= 0 && g - x <= 10
  if (ox === null) {
    ox = q === null ? -sum : q - sum
    if (q === null && !(USUAL[el] || [ox]).includes(ox)) { ox = USUAL[el][0]; guessed = true }
  }
  if (!can(ox)) return fail(`That charge would make ${NAMED[el]} ${ox > 0 ? '+' : '−'}${Math.abs(ox)}, which it can’t be. Check the charge.`)
  q = ox + sum; const d = g - ox, n = list.reduce((t, l) => t + l.bite, 0)
  if (n < 2 || n > 6) return fail(n > 6 ? `That’s ${n} bonds to the metal. These shapes go up to six.` : 'It needs at least two ligands.')
  if (q === 0 && n < 4 && el !== 'Hg' && list.every(l => l.q < 0 && l.bite === 1)) return fail(`On its own that’s a solid, not separate molecules, so it has no single shape. Try a complex ion, like [${el}Cl4]${4 - ox > 1 ? 4 - ox : ''}-.`)
  const shape = shapeOf(el, d, list, n), { at, links, iso: made } = arrange(shape, list, iso), spin = spinOf(el, d, ox, list, shape)
  const groups = [...list.reduce((m, l) => m.set(l, (m.get(l) || 0) + 1), new Map())]
  const inner = el + groups.map(([l, c]) => { const t = bare(l.text), wrap = c > 1 ? /[₀-₉a-z]|[A-Z].*[A-Z]/.test(t) && !/^(Cl|Br)$/.test(t) : /^(en|ox|py)$|.{4}/.test(t); return (wrap ? `(${t})` : t) + (c > 1 ? low(c) : '') }).join('')
  const word = NAMED[el][0].toUpperCase() + NAMED[el].slice(1), other = { cis: 'trans', trans: 'cis', fac: 'mer', mer: 'fac' }[made], notes = []
  if (guessed) notes.push(`No charge typed, so I took it as ${NAMED[el]}(${roman(ox)}).`)
  if (made && iso !== made) notes.push(`This is the ${made} form. Type ${other}- in front for the other.`)
  if (shape === 'octahedral' && (d === 9 || (d === 4 && spin === 'high') || (d === 7 && spin === 'low'))) notes.push('In reality two opposite bonds are longer (Jahn–Teller).')
  if (el === 'Cu' && d === 9 && shape === 'tetrahedral') notes.push('In reality it’s a flattened tetrahedron.')
  return { notes, word: `${word}(${roman(ox)})`, metal: el, ox, d, charge: q, guessed, shape, spin, iso: made, asked: iso, places: at.map(i => list[i]), links, who: at, metalName: `${NAMED[el]}(${roman(ox)})`, formula: `${made ? made + '-' : ''}[${inner}]${chargeText(q)}` }
}
