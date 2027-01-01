// Glass, liquids and instrument models for the laboratory.
import { THREE, mat, INK, PLUS, MINUS } from './stage.js'
export const V = (x, y, z) => new THREE.Vector3(x, y, z)
const lathe = (p, seg = 48) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg)
export const add = (parent, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o }
export const box = (parent, w, h, d, m, x = 0, y = 0, z = 0) => add(parent, new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z)
export const rod = (parent, r, h, m, x = 0, y = 0, z = 0) => add(parent, new THREE.CylinderGeometry(r, r, h, 28), m, x, y + h / 2, z)

// Clear in the middle, darker where you look along the wall: how glass reads against a pale room.
const glassMat = (rim, body, power) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { rim: { value: new THREE.Color(rim) }, lit: { value: 0 }, body: { value: body }, power: { value: power } },
  vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform vec3 rim; uniform float lit, body, power; varying vec3 n, v; void main() { vec3 m = normalize(n); if (!gl_FrontFacing) m = -m; float e = pow(1. - abs(dot(m, v)), power); vec3 h = normalize(vec3(-.45, .6, .75) + v); float s = pow(max(dot(m, h), 0.), 90.) * .8;
    gl_FragColor = vec4(mix(mix(rim, vec3(1.), s), vec3(.82, .32, .16), lit * .3), clamp(body + e * .72 + s + lit * .04, 0., .95));
#include <colorspace_fragment>
}`,
})
export const glass = (parent, profile, { rim = '#2d5358', body = 0.05, power = 2.2 } = {}) => { const o = add(parent, lathe(profile), glassMat(rim, body, power)); o.renderOrder = 4; o.userData.glass = true; return o }

// A cloud of color: strongest in the middle, nothing at the edge.
export const softMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color() }, opacity: { value: 0 } },
  vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform vec3 color; uniform float opacity; varying vec3 n, v; void main() { gl_FragColor = vec4(color, opacity * pow(max(dot(normalize(n), v), 0.), 1.6));
#include <colorspace_fragment>
}`,
})

// Liquid in a vessel: rings up the inside, cut off by a level surface. tilt (radians) keeps that surface flat while the glass leans.
const SEG = 40
export function liquid(parent, ves, inset = 0.05) {
  const ROWS = 26, CAP = 5, count = (ROWS + CAP + 1) * (SEG + 1), pos = new Float32Array(count * 3), idx = []
  for (let r = 0; r < ROWS + CAP; r++) for (let s = 0; s < SEG; s++) { const a = r * (SEG + 1) + s, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx)
  const m = new THREE.MeshStandardMaterial({ color: '#cfe0e2', transparent: true, opacity: 0.4, roughness: 0.15, side: THREE.DoubleSide, depthWrite: false }), o = add(parent, g, m); o.frustumCulled = false; o.renderOrder = 2
  let was = ''
  o.set = (mL, { rgb, strength }, tilt = 0) => {
    o.visible = mL > 0.02; if (!o.visible) return
    // Water shows as a faint blue-gray; color takes over as it gets stronger.
    m.color.setRGB(...rgb.map(v => v / 255), THREE.SRGBColorSpace).lerp(new THREE.Color('#a9c6ca'), 1 - strength); m.opacity = 0.34 + 0.5 * strength
    const key = mL.toFixed(3) + tilt.toFixed(3); if (key === was) return; was = key
    const h = ves.level(mL), slope = Math.tan(Math.max(-1.35, Math.min(1.35, tilt))), wide = ves.radius(h), up = Math.min(ves.top, h + Math.abs(slope) * wide)
    let k = 0
    for (let r = 0; r <= ROWS + CAP; r++) {
      const y = r <= ROWS ? ves.bottom + (up - ves.bottom) * r / ROWS : up, R = Math.max(0.001, ves.radius(y) - inset) * (r <= ROWS ? 1 : 1 - (r - ROWS) / CAP)
      for (let s = 0; s <= SEG; s++) { const a = s / SEG * 2 * Math.PI, x = R * Math.cos(a), z = R * Math.sin(a); pos[k++] = x; pos[k++] = Math.max(ves.bottom + 0.02, Math.min(r <= ROWS ? y : 1e9, h - x * slope)); pos[k++] = z }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals()
    const nor = g.attributes.normal, l = Math.hypot(slope, 1); for (let i = (ROWS + 1) * (SEG + 1); i < count; i++) nor.setXYZ(i, slope / l, 1 / l, 0)
  }
  return o
}

// A soft shadow where something stands.
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(20,40,43,.42)'); r.addColorStop(1, 'rgba(20,40,43,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })()
export function shadow(parent, w, d, x, y, z = 0) { const o = add(parent, new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }), x, y + 0.012, z); o.rotation.x = -Math.PI / 2; o.renderOrder = 1; return o }

// A small screen that shows text.
export function screen(parent, w, h, x, y, z) {
  const c = document.createElement('canvas'); c.width = Math.round(w * 128); c.height = Math.round(h * 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  const o = add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }), x, y, z); let was
  o.paint = (key, f) => { if (key === was) return; was = key; const g = c.getContext('2d'); g.fillStyle = '#14282b'; g.fillRect(0, 0, c.width, c.height); f(g, c.width, c.height); t.needsUpdate = true }
  o.write = s => o.paint(s, (g, W, H) => { g.fillStyle = '#eef3f2'; g.font = `600 ${H * 0.62}px "Avenir Next", sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(s, W - H * 0.25, H * 0.54) })
  return o
}

// --- Instruments: simple models, recognizable by the parts you use.
const shell = mat('#f3f5f3', { roughness: 0.6 }), trim = mat('#b9c7c6', { roughness: 0.6 }), dark = mat(INK, { roughness: 0.5 }), steel = mat('#93a3a4', { roughness: 0.3, metalness: 0.35 })
const trace = (g, W, H, f) => { g.strokeStyle = '#e8b23a'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 100; i++) g[i ? 'lineTo' : 'moveTo'](W * (0.06 + 0.88 * i / 100), H * (0.88 - 0.74 * f(i / 100))); g.stroke() }
const peak = (x, c, w, h) => h * Math.exp(-((x - c) ** 2) / (2 * w * w))
export function hplc(parent) {
  const G = new THREE.Group(); parent.add(G)
  let y = 0
  for (const h of [1.7, 1.25, 1.6, 1.25]) { box(G, 4.6, h - 0.07, 3.6, shell, -1.1, y); box(G, 4.6, 0.07, 3.5, trim, -1.1, y + h - 0.07); y += h }
  box(G, 0.9, 0.12, 0.05, dark, -2.6, 0.8, 1.83); box(G, 3.4, 0.75, 0.05, dark, -1.1, 3.35, 1.8) // pump badge, autosampler window
  for (let i = 0; i < 7; i++) i !== 3 && rod(G, 0.11, 0.42, mat('#dfe8e7'), -2.4 + i * 0.43, 3.45, 1.86) // the middle place is free
  box(G, 0.55, 0.12, 0.05, mat(MINUS), -2.7, 5.15, 1.83); box(G, 3.3, 0.45, 2.4, trim, -1.1, y)
  for (const [x, c] of [[-2.1, '#bcd3d6'], [-0.9, '#d9c9a4']]) { const r = rod(G, 0.45, 1.05, new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: 0.75 }), x, y + 0.15); r.renderOrder = 2; rod(G, 0.2, 0.3, mat(MINUS), x, y + 1.2) }
  box(G, 1.7, 5.8, 3.3, shell, 2.25, 0); box(G, 1.15, 4.6, 0.05, dark, 2.25, 0.6, 1.66); rod(G, 0.13, 2.9, steel, 2.25, 1.45, 1.78); for (const v of [1.35, 4.2]) rod(G, 0.19, 0.25, mat(PLUS), 2.25, v, 1.78) // column oven with the column
  const s = screen(G, 1.9, 0.62, -0.25, 5.28, 1.81); s.paint('p', (g, W, H) => trace(g, W, H, x => peak(x, 0.2, 0.015, 0.4) + peak(x, 0.45, 0.022, 1) + peak(x, 0.75, 0.032, 0.62)))
  G.userData.screen = s; return G
}
export function aas(parent) {
  const G = new THREE.Group(); parent.add(G)
  box(G, 8, 1.3, 3.6, shell); box(G, 2.5, 3.3, 3.6, shell, -2.75, 1.3); box(G, 2.9, 3.3, 3.6, shell, 2.55, 1.3); box(G, 8, 0.14, 3.6, trim, 0, 4.6); box(G, 2.7, 3.3, 0.1, trim, -0.2, 1.3, -1.7)
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, o = rod(G, 0.24, 0.9, i === 1 ? mat('#e8b23a') : steel, -2.75 + 0.5 * Math.cos(a), 2.95 + 0.5 * Math.sin(a) - 0.45, 1.8); o.rotation.x = Math.PI / 2 } // lamp turret
  rod(G, 0.3, 0.9, steel, -0.2, 1.3, 0.3); box(G, 1.9, 0.2, 0.35, dark, -0.2, 2.2, 0.3) // burner
  const flame = new THREE.Group(); G.add(flame); flame.position.set(-0.2, 2.4, 0.3)
  for (const [w, h, c, o] of [[1.7, 1.5, '#5fa3d8', 0.4], [1.4, 0.55, '#2f7fd0', 0.6]]) { const f = add(flame, new THREE.ConeGeometry(1, 1, 24, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }), 0, h / 2); f.scale.set(w / 2, h, 0.18); f.renderOrder = 3 }
  const s = screen(G, 2.1, 1.25, 2.55, 3.45, 1.82); s.paint('p', (g, W, H) => trace(g, W, H, x => (x > 0.1 && x < 0.27 ? 0.25 : x > 0.4 && x < 0.57 ? 0.52 : x > 0.7 && x < 0.87 ? 0.85 : 0.03)))
  const tube = add(G, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.2, 0.75, 2.5), V(-0.2, 1.6, 2.6), V(-0.2, 1.75, 1.6), V(-0.2, 1.7, 0.6)]), 24, 0.035, 8), dark); tube.renderOrder = 3
  G.userData.flame = flame; G.userData.screen = s; return G
}
export function uvvis(parent) {
  const G = new THREE.Group(); parent.add(G)
  box(G, 6.4, 1.9, 4, shell); box(G, 6.4, 0.1, 4, trim, 0, 1.9); box(G, 2.6, 0.75, 3.6, shell, -1.7, 2); box(G, 1.9, 0.1, 2, dark, 1.6, 2, 0.4) // sample compartment
  const s = screen(G, 2.5, 1.2, 1.5, 0.98, 2.02); s.paint('p', (g, W, H) => trace(g, W, H, x => 0.9 * Math.exp(-x * 9) + peak(x, 0.55, 0.11, 0.75))); for (let i = 0; i < 3; i++) box(G, 0.3, 0.3, 0.04, i ? trim : mat(MINUS), -2.4 + i * 0.5, 0.8, 2)
  G.userData.screen = s; return G
}
