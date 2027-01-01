import { HandDriver, readHand, qmul } from '../src/gestures.js'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x) }
// A made-up hand, metres, camera axes (x right, y down, z away). roll turns it in the picture plane.
// spread: 1 = open hand, 0 = all five fingertips together
function hand(cx, cy, pose = 'open', roll = 0, spread = 1) {
  const p = Array(21).fill(0).map(() => [0, 0, 0]), X = [-0.03, -0.01, 0.01, 0.03]
  p[1] = [-0.03, -0.02, 0]; p[2] = [-0.045, -0.045, 0]; p[3] = [-0.055, -0.065, 0]; p[4] = [-0.065, -0.085, 0]
  X.forEach((x, f) => { [0.09, 0.12, 0.14, 0.16].forEach((y, j) => { p[5 + 4 * f + j] = [x, -y, 0] }) })
  if (pose === 'fist') X.forEach((x, f) => { p[7 + 4 * f] = [x, -0.08, -0.03]; p[8 + 4 * f] = [x, -0.06, -0.03] })
  if (pose === 'pinch') { p[4] = [-0.04, -0.12, -0.03]; p[8] = [-0.036, -0.125, -0.03] }
  if (pose === 'tap') { p[4] = [-0.01, -0.12, -0.03]; p[12] = [-0.012, -0.125, -0.03] }
  if (spread < 1) [4, 8, 12, 16, 20].forEach((i, k) => { const b = [-0.02 + 0.006 * k, -0.135, -0.03]; p[i] = p[i].map((v, a) => b[a] + spread * (v - b[a])) })
  const c = Math.cos(roll), s = Math.sin(roll)
  const world = p.map(([x, y, z]) => ({ x: c * x - s * y, y: s * x + c * y, z }))
  return { world, image: world.map(q => ({ x: cx + q.x * 1.5, y: cy + q.y * 2, z: q.z })) }
}
for (const s of ['open', 'pinch', 'fist', 'tap']) { const h = hand(0.5, 0.6, s); ok('reads ' + s, readHand(h.image, h.world).state === s, readHand(h.image, h.world).state) }
let view = 1; const log = [], ev = n => (...a) => log.push([n, ...a]); let t = 0
// two pretend orbitals at x = 0.3 and x = 0.7 of the screen
const target = (x, y, now, taken) => [0, 1].filter(i => i !== taken).sort((a, b) => Math.abs(x - 0.3 - 0.4 * a) - Math.abs(x - 0.3 - 0.4 * b))[0]
let events_easy = false
const d = new HandDriver({ easy: () => events_easy, target, aim() {}, grab: ev('grab'), move: ev('move'), release: ev('release'), flip: ev('flip'), orbit: ev('orbit'), zoom: (f, ...r) => { view /= f; log.push(['zoom', f, ...r]) }, zoomed: () => view < 0.97, cancel: ev('cancel'), slide: ev('slide') })
const run = (n, f) => { for (let i = 0; i < n; i++) d.update(f(i / (n - 1)), t += 33) }
const sum = (n, s, k) => log.filter(e => e[0] === n && e[1] === s).reduce((a, e) => a + e[k], 0)
// camera image is not mirrored: my left hand shows at image x = 0.75 and must drive side 0
run(6, () => [hand(0.75, 0.6), hand(0.25, 0.6)]); ok('open hands do nothing', log.length === 0)
run(6, () => [hand(0.25, 0.6, 'pinch'), hand(0.75, 0.6)]); ok('one pinch grabs only the right orbital', log.filter(e => e[0] === 'grab').map(e => e[1]).join() === '1')
run(30, k => [hand(0.25 + 0.1 * k, 0.6, 'pinch'), hand(0.75, 0.6)]); run(15, () => [hand(0.35, 0.6, 'pinch'), hand(0.75, 0.6)])
ok('moves the way the hand moves', Math.abs(sum('move', 1, 2) + 0.1) < 0.01, sum('move', 1, 2))
log.length = 0; run(30, k => [hand(0.35, 0.6, 'pinch', k * 0.8), hand(0.75, 0.6)]); run(25, () => [hand(0.35, 0.6, 'pinch', 0.8), hand(0.75, 0.6)])
const q = log.filter(e => e[0] === 'move').reduce((a, e) => qmul(e[4], a), [0, 0, 0, 1])
// clockwise in the raw picture = counter-clockwise in the mirror (positive about the axis facing you)
ok('wrist turn carries over', Math.abs(2 * Math.atan2(q[2], q[3]) - 0.8) < 0.03 && Math.hypot(q[0], q[1]) < 0.02, q.map(x => x.toFixed(3)).join())
run(1, () => [hand(0.35, 0.6, 'open', 0.8), hand(0.75, 0.6)]); ok('one bad frame does not drop it', !log.some(e => e[0] === 'release'))
run(5, () => [hand(0.35, 0.6, 'open', 0.8), hand(0.75, 0.6)]); ok('opening lets go', log.filter(e => e[0] === 'release').length === 1)
log.length = 0; run(20, () => [hand(0.35, 0.6), hand(0.75, 0.6, 'tap')]); ok('tap flips once, left side', log.filter(e => e[0] === 'flip').map(e => e[1]).join() === '0')
log.length = 0; run(5, () => [hand(0.35, 0.6), hand(0.75, 0.6)]); run(12, k => [hand(0.35, 0.6), hand(0.75 - 0.1 * k, 0.6, 'fist')]); ok('fist turns the view, holds nothing', log.some(e => e[0] === 'orbit') && !log.some(e => e[0] === 'move'))
run(5, () => [hand(0.35, 0.6, 'pinch'), hand(0.65, 0.6)]); log.length = 0; run(12, () => []); ok('losing the hand lets go', log.map(e => e[0]).join() === 'release')
// One hand, picture x is mirrored: image 0.65 is screen 0.35 (left orbital), image 0.35 is screen 0.65 (right orbital)
log.length = 0; run(8, () => [hand(0.65, 0.6)]); run(6, () => [hand(0.65, 0.6, 'pinch')]); run(6, () => [hand(0.65, 0.6)])
run(20, k => [hand(0.65 - 0.3 * k, 0.6)]); run(6, () => [hand(0.35, 0.6, 'pinch')])
ok('one hand takes whichever orbital it reaches for', log.filter(e => e[0] === 'grab').map(e => e[1]).join() === '0,1', log.filter(e => e[0] === 'grab').join(' '))
log.length = 0; run(30, k => [hand(0.35 + 0.3 * k, 0.6, 'pinch')]); ok('holding stays with that orbital past the other one', log.filter(e => e[0] === 'move').every(e => e[1] === 1))
log.length = 0; run(8, () => [hand(0.65, 0.6, 'pinch'), hand(0.75, 0.6)]); run(6, () => [hand(0.65, 0.6, 'pinch'), hand(0.75, 0.6, 'pinch')])
ok('a second hand appearing beside it does not make the first let go', !log.some(e => e[0] === 'release')); ok('second hand gets the free orbital, never the held one', log.filter(e => e[0] === 'grab').map(e => e[1]).join() === '0', log.filter(e => e[0] === 'grab').join(' '))
const both = (k, k2 = k) => [hand(0.7, 0.6, 'open', 0, k), hand(0.3, 0.6, 'open', 0, k2)]
const zf = () => log.filter(e => e[0] === 'zoom').reduce((a, e) => a * e[1], 1), did = n => log.some(e => e[0] === n)
const held = () => log.filter(e => e[0] === 'grab').length - log.filter(e => e[0] === 'cancel' || e[0] === 'release').length
const fresh = () => { run(12, () => []); d.spin = d.flung = null; log.length = 0; view = 1 }
const same = v => Math.abs(v - 1) < 0.02
fresh(); run(12, () => both(1)); run(20, k => both(1 - k)); run(12, () => both(0)); ok('raising open hands and closing them does nothing yet', same(zf()) && held() === 0, zf().toFixed(2))
run(20, k => both(k)); run(14, () => both(1)); ok('then opening zooms in', zf() > 1.8 && zf() < 4.5 && held() === 0, zf().toFixed(2))
log.length = 0; run(20, k => both(1 - k)); run(12, () => both(0)); ok('closing straight after only gets ready', same(zf()) && held() === 0, zf().toFixed(2))
log.length = 0; run(20, k => both(k)); run(12, () => both(1)); ok('and opening again goes closer', zf() > 1.8 && held() === 0, zf().toFixed(2))
run(80, () => both(1)); log.length = 0; run(20, k => both(1 - k)); run(30, () => both(0)); ok('keeping them together zooms out', zf() < 0.75 && held() === 0, zf().toFixed(2))
log.length = 0; run(20, k => both(k)); run(12, () => both(1)); ok('opening after a zoom out never zooms back in', zf() > 0.7 && zf() <= 1 && held() === 0, zf().toFixed(2))
// What went wrong with a real hand: thumb and index meet first, and one hand is ahead of the other.
const D = 14, uneven = k => { const at = (i, late) => Math.max(0, Math.min(1, k * 1.8 - late - (i === 8 || i === 4 ? 0 : 0.5))); return [[0.7, 0], [0.3, 0.3]].map(([x, late]) => { const o = hand(x, 0.6), c = hand(x, 0.6, 'open', 0, 0.12); const m = (A, B) => A.map((q, i) => { const f = [4, 8, 12, 16, 20].includes(i) ? at(i, late) : 0; return { x: q.x + f * (B[i].x - q.x), y: q.y + f * (B[i].y - q.y), z: q.z + f * (B[i].z - q.z) } }); return { image: m(o.image, c.image), world: m(o.world, c.world) } }) }
fresh(); run(12, () => uneven(0)); run(30, k => uneven(k)); run(20, () => uneven(1)); ok('index first, one hand late: any grab is cancelled', held() === 0 && same(zf()), log.map(e => e[0]).filter((e, i, a) => e !== a[i - 1]).join())
run(20, k => uneven(1 - k)); run(14, () => uneven(0)); ok('and opening still zooms in', zf() > 1.6 && held() === 0, zf().toFixed(2))
run(80, () => uneven(0)); log.length = 0; run(30, k => uneven(k)); run(50, () => uneven(1)); ok('uneven closing, held, zooms out', zf() < 0.75 && held() === 0, zf().toFixed(2))
// Shaky tracking: up to 6 mm of noise on every joint, every frame
let seed = 7; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 - 0.5 }, shake = hs => hs.map(h => { const e = h.world.map(() => [rnd(), rnd(), rnd()].map(v => v * 0.012)); return { world: h.world.map((q, i) => ({ x: q.x + e[i][0], y: q.y + e[i][1], z: q.z + e[i][2] })), image: h.image.map((q, i) => ({ x: q.x + e[i][0], y: q.y + e[i][1], z: q.z })) } })
let good = 0; for (let n = 0; n < 40; n++) { fresh(); run(12, () => shake(uneven(0))); run(26, k => shake(uneven(k))); run(15, () => shake(uneven(1))); const quietly = same(zf()); run(20, k => shake(uneven(1 - k))); run(14, () => shake(uneven(0))); if (quietly && zf() > 1.5 && held() === 0) good++ }
ok('shaky hands: zooms in without grabbing, at least 38 of 40', good >= 38, good)
const one = k => [hand(0.3, 0.6, 'open', 0, k)]
fresh(); run(12, () => one(1)); run(12, k => one(1 - k)); run(20, () => one(0)); ok('one hand: getting ready does nothing', same(zf()) && held() === 0, zf().toFixed(2))
run(10, k => one(k)); run(14, () => one(1)); ok('one hand: opening zooms in', zf() > 1.8 && held() === 0, zf().toFixed(2))
run(80, () => one(1)); log.length = 0; run(12, k => one(1 - k)); run(60, () => one(0)); run(12, k => one(k)); run(14, () => one(1)); ok('one hand: held together zooms out, and opening keeps it there', zf() < 0.6 && held() === 0, zf().toFixed(2))
const mix = k => { const o = hand(0.7, 0.6), c = hand(0.7, 0.6, 'pinch'), m = (A, B) => A.map((q, i) => ({ x: q.x + k * (B[i].x - q.x), y: q.y + k * (B[i].y - q.y), z: q.z + k * (B[i].z - q.z) })); const l = { image: m(o.image, c.image), world: m(o.world, c.world) }; return [l, { world: l.world, image: l.image.map(q => ({ ...q, x: q.x - 0.4 })) }] }
fresh(); run(20, () => mix(0)); run(12, k => mix(k)); run(10, () => mix(1)); ok('pinching with both hands grabs both and leaves the zoom alone', same(zf()) && held() === 2, zf().toFixed(3) + ' ' + log.filter(e => e[0] === 'grab').length)
log.length = 0; run(12, k => mix(1 - k)); run(20, () => mix(0)); ok('letting both go does not zoom', !log.some(e => e[0] === 'zoom') && log.filter(e => e[0] === 'release').length === 2)
fresh(); run(12, () => both(1)); run(15, k => both(1 - k).map(h => ({ world: h.world, image: h.image.map(q => ({ ...q, y: q.y + 0.4 * k })) }))); ok('dropping your hands does not zoom', !log.some(e => e[0] === 'zoom'))
// Fists. A closing hand goes through fingertips together, or through a pinch, before it's a fist.
// A real fist folds the thumb over the fingers, close to the index and middle tips.
const closed = (x, y = 0.6) => { const h = hand(x, y, 'fist'), w = h.world, i = h.image, m = P => { const q = ['x', 'y', 'z'].map(c => (P[8][c] + P[12][c]) / 2); P[4] = { x: q[0] + (P[8].x - P[12].x) * 0.3, y: q[1], z: q[2] - 0.012 } }; m(w); m(i); return h }
const blend = (A, B, k) => { const m = (P, Q) => P.map((q, i) => ({ x: q.x + k * (Q[i].x - q.x), y: q.y + k * (Q[i].y - q.y), z: q.z + k * (Q[i].z - q.z) })); return { image: m(A.image, B.image), world: m(A.world, B.world) } }
const total = (n, i) => log.filter(e => e[0] === n).reduce((a, e) => a + (e[i] || 0), 0)
for (const [via, mid] of [['fingertips together', x => hand(x, 0.6, 'open', 0, 0)], ['a pinch', x => hand(x, 0.6, 'pinch')]]) {
  fresh(); view = 0.4; run(12, () => [hand(0.5, 0.6)]); run(8, k => [blend(hand(0.5, 0.6), mid(0.5), k)]); run(6, () => [mid(0.5)]); run(5, k => [blend(mid(0.5), closed(0.5), k)]); run(8, () => [closed(0.5)])
  log.length = 0; run(45, k => [closed(0.5 - 0.2 * k)]); ok(`zoomed in, a fist made through ${via} turns the view`, Math.abs(total('orbit', 1)) > 0.15 && same(zf()) && !did('move'), total('orbit', 1).toFixed(2) + ' zoom ' + zf().toFixed(2))
}
const pair = (x1, x2, y = 0.6) => [closed(x1, y), closed(x2, y)]
fresh(); run(12, () => both(1)); run(15, () => pair(0.6, 0.4)); log.length = 0
run(25, k => pair(0.6 + 0.15 * k, 0.4 - 0.15 * k)); ok('two fists apart zooms in, without turning', zf() > 1.8 && !did('orbit') && !did('grab'), zf().toFixed(2))
log.length = 0; run(25, k => pair(0.75 - 0.15 * k, 0.25 + 0.15 * k)); ok('two fists together zooms out', zf() < 0.55 && !did('orbit'), zf().toFixed(2))
run(15, () => pair(0.6, 0.4)); log.length = 0; run(25, k => pair(0.6 - 0.15 * k, 0.4 - 0.15 * k)); ok('two fists the same way slides the view', same(zf()) && Math.abs(total('zoom', 4)) > 0.12 && !did('orbit'), total('zoom', 4).toFixed(2) + ' zoom ' + zf().toFixed(3))
log.length = 0; run(10, () => [hand(0.45, 0.6), closed(0.25)]); run(20, k => [hand(0.45, 0.6), closed(0.25 - 0.1 * k)]); ok('letting go with one fist does not spin the view', !did('orbit') && same(zf()))
// Swipes, at 30 frames a second. ease makes the hand start and stop smoothly.
const ease = k => k * k * (3 - 2 * k), go = (n, x1, x2, y1 = 0.6, y2 = y1) => run(n, k => { const y = y1 + (y2 - y1) * ease(k); return y < 1 ? [hand(x1 + (x2 - x1) * ease(k), y)] : [] })
const slid = () => -total('slide', 1) /* these simulated hands are mirrored */, rest = (n, x, y = 0.6) => run(n, () => [hand(x, y)]), quiet = () => !did('slide') && !did('orbit') && same(zf())
fresh(); rest(12, 0.3); go(16, 0.3, 0.7); const early = slid(); rest(40, 0.7); const once = slid(); ok('a swipe slides the view the same way and glides on', once > 0.35 && once < 0.9 && once > early * 1.1 && !did('orbit') && !did('grab') && same(zf()), `${early.toFixed(2)} then ${once.toFixed(2)}`)
fresh(); rest(12, 0.3); go(16, 0.3, 0.7); rest(2, 0.7); go(14, 0.7, 0.3); rest(3, 0.3); go(16, 0.3, 0.7); rest(40, 0.7); ok('coming straight back is ignored, so swipes add up', slid() / once > 1.5, (slid() / once).toFixed(2))
fresh(); rest(12, 0.3); go(16, 0.3, 0.7); rest(30, 0.7); log.length = 0; go(16, 0.7, 0.3); rest(40, 0.3); ok('after a pause, the other way slides back', Math.abs(slid() + once) < 0.1, slid().toFixed(2))
fresh(); rest(12, 0.7); go(36, 0.7, 0.4); rest(20, 0.4); ok('moving across slowly does nothing', quiet())
fresh(); go(8, 0.5, 0.5, 1.1, 0.5); rest(20, 0.5, 0.5); ok('raising a hand into view does nothing', quiet())
log.length = 0; go(8, 0.5, 0.5, 0.5, 1.1); run(20, () => []); ok('lowering it does nothing', quiet())
fresh(); rest(12, 0.5, 0.4); run(9, k => [hand(0.5, 0.4 + 0.5 * k, 'open', 0, Math.max(0, 1 - 3 * k))]); run(9, k => [hand(0.5, 0.9, 'open', 0, k)]); ok('fingers coming together while a hand drops does not zoom', quiet())
fresh(); rest(12, 0.6); go(10, 0.6, 0.1); run(30, () => []); ok('swiping out of the picture still slides', slid() < -0.35, slid().toFixed(2))
let calm = 0; for (let n = 0; n < 40; n++) { fresh(); run(52, () => shake([hand(0.6, 0.6)])); run(30, k => shake([hand(0.6 - 0.25 * ease(k), 0.6)])); if (quiet()) calm++ }
ok('shaky hands holding still or drifting never slide the view', calm === 40, calm)
fresh(); rest(12, 0.7); go(12, 0.7, 0.3); run(6, () => [hand(0.3, 0.6, 'pinch')]); log.length = 0; run(20, () => [hand(0.3, 0.6, 'pinch')]); ok('a pinch stops the slide', quiet())
// Swiping with relaxed fingers: they look pinched, or tapped, for part of the way.
for (const pose of ['pinch', 'tap']) {
  let bad = 0, went = 0; for (let from = 3; from < 12; from++) { fresh(); rest(12, 0.3); let i = 0; run(16, k => { i++; return [hand(0.3 + 0.4 * ease(k), 0.6, i >= from && i < from + 5 ? pose : 'open')] }); rest(40, 0.7); if (held() || did('flip') || did('release')) bad++; if (slid() > 0.3) went++ }
  ok(`a swipe that looks like a ${pose} part of the way takes nothing and still slides`, bad === 0 && went === 9, `${bad} bad, ${went} of 9 slid`)
}
fresh(); rest(12, 0.5); run(30, () => [hand(0.5, 0.6, 'pinch')]); run(30, k => [hand(0.5 + 0.35 * ease(k), 0.6, 'pinch')]); ok('a held part still follows a fast hand', held() === 1 && did('move') && !did('slide'))
run(12, () => [closed(0.85)]); ok('closing into a fist after holding lets go', held() === 0 && did('release'))
fresh(); rest(12, 0.3); run(12, k => [hand(0.3 + 0.2 * ease(k), 0.6)]); run(14, () => [hand(0.5, 0.6, 'pinch')]); ok('reaching over and then pinching still grabs', held() === 1)
// A relaxed hand: thumb and index rest close together and drift under the pinch limit.
const nearly = (x, gap) => { let lo = 0, hi = 1; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2, h = blend(hand(x, 0.6), hand(x, 0.6, 'pinch'), m); if (readHand(h.image, h.world).pinch > gap) lo = m; else hi = m } return blend(hand(x, 0.6), hand(x, 0.6, 'pinch'), lo) }
fresh(); run(40, () => [nearly(0.5, 0.62)]); run(90, k => [nearly(0.5 - 0.1 * k, 0.5 + 0.12 * Math.cos(k * 20))]); ok('a relaxed hand drifting under the pinch limit takes nothing', !did('grab'))
fresh(); rest(12, 0.5); run(14, k => [nearly(0.5, 1.1 - 0.72 * k)]); run(20, () => [nearly(0.5, 0.38)]); ok('a loose pinch closed on purpose still grabs', held() === 1)
// Where picking up matters most (the laboratory), a hand that arrives half closed can pinch too.
for (const easy of [false, true]) {
  events_easy = easy; fresh(); run(40, () => [nearly(0.5, 0.45)]); run(6, k => [nearly(0.5, 0.45 - 0.18 * k)]); run(12, () => [nearly(0.5, 0.27)]); ok(`half closed, then a pinch: ${easy ? 'grabs when made easy' : 'ignored otherwise'}`, held() === (easy ? 1 : 0), held())
  fresh(); run(40, () => [nearly(0.5, 0.62)]); run(90, k => [nearly(0.5 - 0.1 * k, 0.5 + 0.12 * Math.cos(k * 20))]); ok(`a relaxed hand takes nothing${easy ? ', even when made easy' : ''}`, !did('grab'))
}
events_easy = false
process.exit(bad ? 1 : 0)
