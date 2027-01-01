// Typed compounds: what is read from the text, and the point group that comes out, against textbooks.
import fs from 'node:fs'
import { readComplex } from '../src/complex.js'
import { known, find, fromRecord } from '../src/build.js'
import { upright, center, study } from '../src/symmetry.js'
let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); if (!c) bad++ }
const cx = { // metal, oxidation state, d electrons, spin, shape, charge
  '[Fe(CN)6]4-': 'Fe 2 6 low octahedral -4', 'K4[Fe(CN)6]': 'Fe 2 6 low octahedral -4', '[Fe(CN)₆]³⁻': 'Fe 3 5 low octahedral -3', '[Fe(H2O)6]3+': 'Fe 3 5 high octahedral 3', '[Co(NH3)6]Cl3': 'Co 3 6 low octahedral 3', '[CoF6]3-': 'Co 3 6 high octahedral -3',
  '[Co(NH3)5Cl]Cl2': 'Co 3 6 low octahedral 2', 'CuCl42-': 'Cu 2 9 high tetrahedral -2', '[Cu(NH3)4]2+': 'Cu 2 9 low squarePlanar 2', '[Ni(CN)4]2-': 'Ni 2 8 low squarePlanar -2', '[NiCl4]2-': 'Ni 2 8 high tetrahedral -2', 'Ni(CO)4': 'Ni 0 10 high tetrahedral 0', 'Fe(CO)5': 'Fe 0 8 low trigonalBipyramid 0',
  cisplatin: 'Pt 2 8 low squarePlanar 0', '[Ag(NH3)2]+': 'Ag 1 10 low linear 1', 'MnO4-': 'Mn 7 0 high tetrahedral -1', KMnO4: 'Mn 7 0 high tetrahedral -1', OsO4: 'Os 8 0 low tetrahedral 0', 'hexaamminecobalt(III)': 'Co 3 6 low octahedral 3', 'potassium hexacyanoferrate(II)': 'Fe 2 6 low octahedral -4', 'tetraamminecopper(II) sulfate': 'Cu 2 9 low squarePlanar 2',
  'tris(ethylenediamine)cobalt(III)': 'Co 3 6 low octahedral 3', '[Co(EDTA)]-': 'Co 3 6 low octahedral -1', '[Fe(CN)5NO]2-': 'Fe 2 6 low octahedral -2', '[RhCl(PPh3)3]': 'Rh 1 8 low squarePlanar 0',
}
for (const [s, want] of Object.entries(cx)) { const c = readComplex(s), got = c && !c.error ? [c.metal, c.ox, c.d, c.spin, c.shape, c.charge].join(' ') : JSON.stringify(c); ok(`complex ${s}`, got.replace(/ (high|low) tetrahedral/, ' tetrahedral') === want.replace(/ (high|low) tetrahedral/, ' tetrahedral'), got) }
for (const s of ['water', 'CH4', 'caffeine', 'NaCl', 'PF5', 'CO', 'YbCl3', 'CsCl', '']) ok(`not a complex: “${s}”`, readComplex(s) === null, JSON.stringify(readComplex(s)))
for (const s of ['CuSO4', 'Co', 'CoCl2', '[Mo(CN)8]4-', '[Fe(xyz)6]2+', '[Fe(CN)6]9+', 'K2Cr2O7', 'CuO', '[Fe(CN)6', '[[[', 'Fe)(', '[Fe(CN)99999]']) { let r; try { r = readComplex(s) } catch (e) { r = e } ok(`refused with a reason: ${s}`, r === null || typeof r?.error === 'string', String(r)) }
const groups = { SF4: 'C2v', ClF3: 'C2v', BrF5: 'C4v', IF7: 'D5h', XeF2: 'D∞h', PF5: 'D3h', PCl3: 'C3v', PCl3F2: 'D3h', SO2: 'C2v', SO3: 'D3h', 'NO3-': 'D3h', 'SO42-': 'Td', 'SO4 2-': 'Td', O3: 'C2v', HCl: 'C∞v', N2: 'D∞h', HCN: 'C∞v', CHCl3: 'C3v', CH2Cl2: 'C2v', CHFClBr: 'C1', POCl3: 'C3v', SOCl2: 'Cs', SF5Cl: 'C4v', 'NH4+': 'Td', 'I3-': 'D∞h', XeO3: 'C3v', 'ICl4-': 'D4h',
  ferrocene: 'D5h', 'eclipsed ferrocene': 'D5h', 'staggered ferrocene': 'D5d', 'Ferrocene, staggered': 'D5d', P4: 'Td', S8: 'D4d', N2O: 'C∞v', N2O4: 'D2h', B2H6: 'D2h', B12H12: 'Ih', '[Fe(CN)6]4-': 'Oh', cisplatin: 'C2v', 'trans-[Pt(NH3)2Cl2]': 'D2h', '[Co(en)3]3+': 'D3', 'cis-[Co(en)2Cl2]+': 'C2', 'trans-[Co(en)2Cl2]+': 'D2h', '[Co(NH3)5Cl]2+': 'C4v', 'cis-[Co(NH3)4Cl2]+': 'C2v', 'trans-[Co(NH3)4Cl2]+': 'D4h', 'fac-[Co(NO2)3(NH3)3]': 'C3v', 'mer-[Co(NO2)3(NH3)3]': 'C2v', 'Ni(CO)4': 'Td', '[Ag(NH3)2]+': 'D∞h', '[PtCl4]2-': 'D4h' }
const orders = { C1: 1, Cs: 2, C2: 2, C2v: 4, C3v: 6, C4v: 8, D3: 6, D2h: 8, D3h: 12, D3d: 12, D2d: 8, D4h: 16, D4d: 16, D5h: 20, D5d: 20, D6h: 24, Td: 24, Oh: 48, Ih: 120, C2h: 4, 'C∞v': Infinity, 'D∞h': Infinity }
const check = (n, m, want) => { const s = upright(center(m.atoms), m.bonds || []), got = s.group.letter + s.group.sub; ok(`${n} is ${want}, ${orders[want]} operations`, got === want && s.order === orders[want] && s.list.length > 0, `${got} ${s.order}`); const u = s.group.main?.u; if (u) ok(`${n}: main axis upright`, Math.abs(u[2]) > 0.999, u.join()) }
for (const [s, want] of Object.entries(groups)) { const m = known(s); m && !m.error ? check(s, m, want) : ok(s, false, JSON.stringify(m)) }
ok('water and H2O open the built-in one', known('water')?.key === 'water' && known('H2O')?.key === 'water'); ok('CO2 is not CO', known('CO2')?.key === 'co2'); ok('chirality: [Co(en)3]3+', upright(center(known('[Co(en)3]3+').atoms), []).chiral)
// Saved PubChem shapes: slightly uneven, must come out as the textbook group without atoms moving noticeably.
const pub = { 'C6H6': 'D6h', naphthalene: 'D2h', coronene: 'D6h', cubane: 'Oh', adamantane: 'Td', cyclohexane: 'D3d', cyclopropane: 'D3h', ethylene: 'D2h', acetone: 'C2v', toluene: 'Cs', '18-crown-6': 'D3d', 'trans-1,2-dichloroethylene': 'C2h' }
const saved = n => JSON.parse(fs.readFileSync(new URL(`pubchem/${n}.json`, import.meta.url)))
for (const [n, want] of Object.entries(pub)) { const m = fromRecord(saved(n)); check(`PubChem ${n}`, m, want); ok(`PubChem ${n}: atoms moved under 0.05 Å`, m.moved < 0.05, m.moved) }
// Uneven on purpose: shake benzene by up to 0.03 Å.
{ const j = saved('C6H6'), c = j.PC_Compounds[0].coords[0].conformers[0]; let r = 7; const rnd = () => ((r = r * 16807 % 2147483647) / 2147483647 - 0.5) * 0.06; for (const k of 'xyz') c[k] = c[k].map(v => v + rnd()); check('shaken benzene', fromRecord(j), 'D6h') }
{ const m = fromRecord(saved('naphthalene')); ok('naphthalene: ring bonds drawn alike', m.bonds.filter(b => b.order === 1.5).length === 11, m.bonds.map(b => b.order).join()) }
const reply = (status, body) => async url => { reply.url = url; return { ok: status < 400, status, json: async () => body } }
const a = await find('caffeine?/x', reply(404)); ok('unknown name is explained, and escaped in the address', /no 3D shape/.test(a.error) && reply.url.includes('caffeine%3F%2Fx/'), reply.url)
ok('no connection is explained', /reach PubChem/.test((await find('caffeine', async () => { throw new Error('x') })).error)); ok('busy is explained', /busy/.test((await find('caffeine', reply(503))).error)); ok('broken reply is explained', /no usable/.test((await find('caffeine', reply(200, {}))).error))
ok('formula questions never leave the page', await (async () => { reply.url = ''; await find('PF5', reply(404)); await find('[Fe(CN)6]4-', reply(404)); return reply.url === '' })())
process.exit(bad ? 1 : 0)
