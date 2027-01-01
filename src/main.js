import { THREE, $, $$, canvas, renderer, scene, cam, redraw, touch, view3, resize, aimCamera, orbit, zoomAt, resetView, rot } from './stage.js'
import { HandDriver, qmul } from './gestures.js'
import { startHands, stopHands, running, record, saveRecent } from './hands.js'
import { overlapTopic, probe } from './overlap.js'
import { coordinationTopic, complex } from './coordination.js'
import { crystalTopic, crystal } from './crystal.js'
import { symmetryTopic, symmetry } from './molecule.js'
import { labTopic, lab } from './lab.js'

const TOPICS = { overlap: overlapTopic, coordination: coordinationTopic, lattice: crystalTopic, symmetry: symmetryTopic, lab: labTopic }
let topic = null, name = ''
const screenOf = i => topic.screenOf(i)

// The free thing nearest the pinch point. It stays chosen until another is clearly nearer, so it doesn't flicker.
function target(x, y, now, taken) {
  let best = -1, least = 0.42 * innerHeight
  for (let i = 0; i < topic.count(); i++) {
    if (i === taken || !topic.usable(i)) continue
    const [a, b] = screenOf(i), d = Math.hypot((a - x) * innerWidth, (b - 1 + y) * innerHeight) - (i === now ? 25 : 0)
    if (d < least) { least = d; best = i }
  }
  return best
}
// At full size there's nothing to slide to. Say so, twice at most.
let hints = 0, hintAt = -1e9
function slide(dx) {
  if (view3.zoom < 0.97) return zoomAt(1, undefined, undefined, dx, 0)
  if (topic.walk) return topic.walk(dx)
  if (hints < 2 && performance.now() - hintAt > 8000) { hints++; hintAt = performance.now(); status('Zoom in first, then swipe to slide the view'); setTimeout(() => status(''), 3000) }
}
const driver = new HandDriver({
  target, aim: () => { redraw.dirty = true }, grab: i => topic.grab?.(i),
  move(i, dx, dy, q) { topic.shift(i, dx, dy); topic.turn(i, q) }, release: i => topic.release(i), flip: i => topic.tap(i),
  orbit, slide, zoom: (f, x, y, dx, dy) => zoomAt(f, x, 1 - y, dx, dy), zoomed: () => view3.zoom < 0.97, cancel: i => topic.cancel(i), easy: () => !!topic.easy,
})

// --- Topics
function open(n) {
  if (!TOPICS[n]) n = 'overlap'
  if (n === name) return
  for (const h of driver.h) if (h) { if (h.state === 'pinch') topic.release(h.target); h.state = 'open'; h.target = -1 }
  name = n; topic = TOPICS[n]; document.body.dataset.topic = n
  for (const t of Object.values(TOPICS)) t.group.visible = t === topic
  $$('[data-open]').forEach(b => b.setAttribute('aria-pressed', b.dataset.open === n))
  view3.base = topic.base; view3.tilt = topic.tilt ?? 0.16; view3.az0 = topic.az ?? 0.25; view3.home = topic.home ?? [0, 0, 0]; view3.range = topic.range ?? null; resetView(); topic.enter?.(); resize()
}
$$('[data-open]').forEach(b => { b.onclick = () => { location.hash = b.dataset.open } })
addEventListener('hashchange', () => open(location.hash.slice(1)))

// --- Draw
let hover = -1, drag = null
function frame() {
  requestAnimationFrame(frame)
  topic.tick?.()
  const still = performance.now() - redraw.moving > 160
  if (!redraw.dirty && (redraw.settled || !still)) return
  redraw.settled = still; redraw.dirty = false
  aimCamera()
  topic.draw(still, i => (drag?.i ?? hover) === i || driver.h.some(h => h?.target === i && h.state !== 'fist'))
  document.body.classList.toggle('zoomed', view3.zoom < 1)
  $('#reset').hidden = view3.zoom === 1 && Math.hypot(...view3.look.map((v, i) => v - view3.home[i])) < 0.01
  renderer.render(scene, cam)
}

// --- Mouse and touch
const ray = new THREE.Raycaster()
function pick(e) {
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam)
  const all = topic.meshes(), hit = ray.intersectObjects(all.map(m => m[0]))[0]
  if (hit) return all.find(m => m[0] === hit.object)[1]
  let best = -1, least = 60 // near misses count, for fingers and for the combined view
  for (let i = 0; i < topic.count(); i++) if (topic.usable(i)) { const [a, b] = screenOf(i), d = Math.hypot(a * innerWidth - e.clientX, b * innerHeight - e.clientY); if (d < least) { least = d; best = i } }
  return best
}
const fingers = new Map()
const two = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2 / innerWidth, y: (a.y + b.y) / 2 / innerHeight } }
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (fingers.size === 2) { if (drag?.i >= 0) topic.release(drag.i); drag = null }
  if (fingers.size > 1) return
  drag = { i: e.button === 2 ? -1 : pick(e), turn: e.shiftKey } // right-drag turns the view from anywhere
 ; if (drag.i >= 0) topic.grab?.(drag.i); canvas.classList.add('held'); redraw.dirty = true
})
canvas.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId)
  if (!f) { if (e.pointerType === 'mouse') { const i = pick(e); if (i !== hover) { hover = i; redraw.dirty = true } } return }
  const before = fingers.size === 2 && two(), dx = (e.clientX - f.x) / innerWidth, dy = (f.y - e.clientY) / innerHeight; f.x = e.clientX; f.y = e.clientY
  if (before) { const a = two(); zoomAt(a.d / (before.d || 1), a.x, a.y, a.x - before.x, before.y - a.y); return }
  if (!drag) return
  if (drag.i < 0) orbit(dx, dy)
  else if (drag.turn) topic.turn(drag.i, qmul(rot(0, 1, 0, dx * 400), rot(1, 0, 0, -dy * 260)))
  else topic.shift(drag.i, dx, dy)
})
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { fingers.delete(e.pointerId); if (!drag) return; if (drag.i >= 0) topic.release(drag.i); drag = null; canvas.classList.remove('held'); redraw.dirty = true })
canvas.addEventListener('pointerleave', () => { if (hover >= 0) { hover = -1; redraw.dirty = true } })
canvas.addEventListener('contextmenu', e => e.preventDefault())
canvas.addEventListener('dblclick', e => { const i = pick(e); if (i >= 0) topic.tap(i) })
// Scroll or trackpad pinch (which arrives as ctrl + scroll) zooms on the pointer.
canvas.addEventListener('wheel', e => { e.preventDefault(); const px = e.deltaY * (e.deltaMode ? 16 : 1); zoomAt(Math.exp(-Math.max(-120, Math.min(120, px)) * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX / innerWidth, e.clientY / innerHeight) }, { passive: false })
$('#in').onclick = () => zoomAt(1.3); $('#out').onclick = () => zoomAt(1 / 1.3); $('#reset').onclick = resetView
const typing = e => e.target.matches?.('input[type=text]') // letters and signs belong to the compound box then
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return; if (e.key === '+' || e.key === '=') zoomAt(1.3); else if (e.key === '-') zoomAt(1 / 1.3); else if (e.key === '0') resetView()
  else { const k = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && view3.zoom < 1) { e.preventDefault(); zoomAt(1, undefined, undefined, k[0] * 0.08, k[1] * 0.08) } } })

// --- Camera
const status = t => { $('#status').textContent = t; $('#status').hidden = !t }
$('#camera').onclick = async () => {
  const b = $('#camera')
  if (running()) { stopHands(); b.textContent = 'Use my hands'; $('#help').hidden = true; $('#record').hidden = true; return }
  b.disabled = true
  try { await startHands(driver, $('#hands'), status, screenOf); b.textContent = 'Stop the camera'; $('#help').hidden = false; $('#record').hidden = !import.meta.env.DEV } catch (e) { status(e.message) }
  b.disabled = false
}
$('#wrong').onclick = async () => { const t = await saveRecent(); $('#coach').textContent = t; $('#coach').hidden = false; setTimeout(() => { $('#coach').hidden = true }, 4000) }
$('#guided').onclick = async () => { $('#guided').disabled = true; await record(driver, t => { $('#coach').textContent = t; $('#coach').hidden = !t }); $('#guided').disabled = false }
// --- Full screen: button or F; Esc leaves. Where the browser can't (iPhone), the controls still hide.
function full(on) {
  document.body.classList.toggle('full', on); $('#full').textContent = on ? 'Exit full screen' : 'Full screen'; $('#full').setAttribute('aria-pressed', on); resize()
}
function toggleFull() {
  const on = !document.body.classList.contains('full'); full(on)
  if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen()
}
$('#full').onclick = toggleFull
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) full(false) })
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || (typing(e) && e.key !== 'Escape')) return; if (e.key === 'f' || e.key === 'F') toggleFull(); else if (e.key === 'Escape' && document.body.classList.contains('full') && !document.fullscreenElement) full(false) })
addEventListener('resize', resize)
const sizes = new ResizeObserver(resize); sizes.observe($('#deck')); sizes.observe($('header')) // the text above can grow or shrink
open(location.hash.slice(1)); frame()
window.__orbital = { orb: probe.orb, overlap: probe.overlap, driver, screenOf, complex, crystal, symmetry, lab, view3 } // for the automatic checks
