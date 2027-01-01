// The shared 3D stage: scene, camera, zoom, materials. Topics (overlap, coordination) draw on it.
import * as THREE from 'three'
export { THREE }
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim()
export const PLUS = css('--plus'), MINUS = css('--minus'), INK = css('--ink'), SOFT = css('--soft'), LINE = css('--line')
export const rot = (x, y, z, deg) => { const a = deg * Math.PI / 360, s = Math.sin(a); return [x * s, y * s, z * s, Math.cos(a)] }
export const ID = [0, 0, 0, 1]

export const canvas = $('#scene')
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
export const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.5, 300)
scene.add(new THREE.HemisphereLight('#ffffff', '#7f9391', 2.1))
const sun = new THREE.DirectionalLight('#fff6e8', 2.2); sun.position.set(-6, 10, 12); cam.add(sun); scene.add(cam)
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, ...o })
export const solid = [mat(PLUS), mat(MINUS)]
export const mesh = (parent, m, g = new THREE.BufferGeometry()) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; parent.add(o); return o }
export const geo = m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); return g }

// --- When to redraw: fast and coarse while something moves, once more in full detail when it stops.
export const redraw = { dirty: true, settled: false, moving: 0 }
export const touch = () => { redraw.dirty = true; redraw.settled = false; redraw.moving = performance.now() }

// --- View: turn, zoom, and the point being looked at
export const view3 = { az: 0.25, el: 0.16, zoom: 1, look: [0, 0, 0], base: 34, tilt: 0.16, az0: 0.25, home: [0, 0, 0], range: null }
const MIN = 0.22, MAX = 1.6
let lift = 0
export const dist = () => view3.base * view3.zoom * Math.max(1, 1.15 / Math.max(0.45, innerWidth / innerHeight))
export function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h
  lift = Math.round(($('#deck').offsetHeight - (w <= 820 ? $('header').getBoundingClientRect().bottom : 40)) / 2)
  document.documentElement.style.setProperty('--deck', `${$('#deck').offsetHeight}px`)
  cam.setViewOffset(w, h, 0, lift, w, h); cam.updateProjectionMatrix(); redraw.dirty = true
}
export function aimCamera() {
  const { az, el, look } = view3
  cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist()).add(new THREE.Vector3(...look))
  cam.lookAt(...look); cam.updateMatrixWorld()
}
const axes = () => { const m = cam.matrixWorld.elements; return [[m[0], m[1], m[2]], [m[4], m[5], m[6]]] }
const span = depth => { const h = 2 * depth * Math.tan(cam.fov * Math.PI / 360); return [h * cam.aspect, h] }
// Screen fractions to a move in the plane facing you, at the depth of the thing being moved.
export function carry(pos, dx, dy) {
  const f = cam.getWorldDirection(new THREE.Vector3()), depth = f.dot(new THREE.Vector3(...pos).sub(cam.position))
  const [W, H] = span(depth), [r, u] = axes(); return pos.map((x, k) => x + r[k] * dx * W + u[k] * dy * H)
}
export const orbit = (dx, dy) => { view3.az -= dx * 4; const r = view3.range; view3.el = Math.max(r?.low ?? -1.45, Math.min(r?.high ?? 1.45, view3.el - dy * 3)); if (r) view3.az = Math.max(-r.az, Math.min(r.az, view3.az)); touch() }
// Zoom by a factor (above 1 = closer), keeping the spot at screen point (x, y from the top left) where it is.
export function zoomAt(f, x = 0.5, y = 0.5 - lift / innerHeight, dx = 0, dy = 0) {
  const old = view3.zoom, z = Math.max(MIN, Math.min(MAX, old / f)), [W, H] = span(dist()), [r, u] = axes()
  const ox = (x - 0.5) * W, oy = (0.5 - lift / innerHeight - y) * H, k = 1 - z / old
  view3.zoom = z
  const far = 13 * Math.max(0, 1 - z) // you can only look around as far as you've zoomed in
  const look = view3.look.map((l, i) => l + r[i] * (ox * k - dx * W * z / old) + u[i] * (oy * k - dy * H * z / old)), o = view3.home, l = Math.hypot(...look.map((v, i) => v - o[i]))
  view3.look = l > far ? look.map((v, i) => o[i] + (v - o[i]) * far / (l || 1)) : look; touch()
}
export const resetView = () => { Object.assign(view3, { az: view3.az0, el: view3.tilt, zoom: 1, look: [...view3.home] }); touch() }
export const screenPoint = p => { const v = new THREE.Vector3(...p).project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2] }
// Carry a turn made in screen axes into the scene.
export const camQuat = () => cam.quaternion.toArray()

export function ctx2d(c) { const d = devicePixelRatio, w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d) } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h] }
export const setText = (sel, t) => { const e = $(sel); if (e.textContent !== t) e.textContent = t }
