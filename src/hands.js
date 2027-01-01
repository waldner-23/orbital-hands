// Camera + MediaPipe Hand Landmarker. Everything runs in the browser; no picture is sent or saved.
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const LINKS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]]
let stop = null

// The hand model is kept in the browser after the first load, so later starts don't depend on the internet.
async function loadModel(onStatus) {
  const store = await caches.open('hand-model').catch(() => null), kept = await store?.match(MODEL)
  if (kept) return new Uint8Array(await kept.arrayBuffer())
  let error
  for (let attempt = 0; attempt < 3; attempt++) {
    const quit = new AbortController(); let idle
    const alive = () => { clearTimeout(idle); idle = setTimeout(() => quit.abort(), 15000) } // no data for 15 s: try again
    try {
      alive(); const r = await fetch(MODEL, { signal: quit.signal }); if (!r.ok) throw new Error('HTTP ' + r.status)
      const total = +r.headers.get('content-length') || 0, parts = [], reader = r.body.getReader(); let got = 0
      for (;;) { const { done, value } = await reader.read(); if (done) break; alive(); parts.push(value); got += value.length; onStatus(`Loading the hand model, first time only… ${total ? Math.round(got / total * 100) + '%' : (got / 1e6).toFixed(1) + ' MB'}`) }
      if (total && got < total) throw new Error('incomplete')
      const all = new Uint8Array(await new Blob(parts).arrayBuffer())
      await store?.put(MODEL, new Response(all)).catch(() => {}); return all
    } catch (e) { error = e } finally { clearTimeout(idle) }
  }
  throw error
}

export async function startHands(driver, canvas, onStatus, screenOf) {
  if (stop) return
  let stream
  onStatus('Waiting for the camera…')
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false }) }
  catch (e) { throw new Error(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it in the address bar, or keep using the mouse.' : 'No camera found. The mouse still works.') }
  let landmarker, step = 'the hand model from the internet'
  try {
    const model = await loadModel(onStatus); step = 'the hand tracker'
    onStatus('Loading hand tracking…')
    const base = new URL('mediapipe/', document.baseURI).href // copied from the package by tools/copy-mediapipe.mjs
    const { FilesetResolver, HandLandmarker } = await import(/* @vite-ignore */ base + 'vision_bundle.mjs')
    const files = await FilesetResolver.forVisionTasks(base.slice(0, -1))
    const make = delegate => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.6, minTrackingConfidence: 0.6 })
    landmarker = await make('GPU').catch(e => { console.warn('GPU', e); return make('CPU') })
  } catch (e) {
    stream.getTracks().forEach(t => t.stop()); console.warn(e)
    throw new Error(`Could not load ${step} (${e?.message || e}). Reload the page and try again; the mouse still works.`)
  }
  const video = document.createElement('video')
  video.muted = true; video.playsInline = true; video.srcObject = stream
  try { await video.play() } catch (e) { stream.getTracks().forEach(t => t.stop()); landmarker.close(); throw new Error('The camera did not start. Is another app using it?') }
  const g = canvas.getContext('2d'); let last = -1, on = true, seen = null
  const loop = () => {
    if (!on) return
    if (video.currentTime !== last) {
      last = video.currentTime; const t = performance.now(), r = landmarker.detectForVideo(video, t)
      const hands = r.landmarks.map((image, i) => ({ image, world: r.worldLandmarks[i] }))
      driver.update(hands, t); note(driver, t); if (import.meta.env.DEV) keep(hands, t, driver); if (tape) tape(hands, t); draw(g, canvas, hands, driver, screenOf)
      if (hands.length !== seen) { seen = hands.length; onStatus(seen ? '' : 'Show your hands to the camera.') }
    }
    requestAnimationFrame(loop)
  }
  loop()
  stop = () => { on = false; stream.getTracks().forEach(t => t.stop()); landmarker.close(); driver.update([], performance.now() + 1000); g.clearRect(0, 0, canvas.width, canvas.height); stop = null; onStatus('') }
}
export const stopHands = () => stop?.()
export const running = () => !!stop

// A guided 35-second recording of joint positions, to tune the gestures on real hands. Dev server only.
let tape = null
const STEPS = [['Hold your hand open', 4], ['All five fingertips together', 3], ['Open your hand', 3], ['Together again', 3], ['Open your hand', 3], ['Now pinch one thing: thumb and index only', 4], ['One fist: move it around', 4], ['Two fists: pull apart, then together', 5], ['Open hand: swipe left and right', 5]]
export function record(driver, coach) {
  return new Promise(done => {
    const start = performance.now(), frames = [], round = a => a.map(p => [p.x, p.y, p.z].map(v => +v.toFixed(5))), total = STEPS.reduce((s, x) => s + x[1], 0) * 1000
    tape = (hands, t) => frames.push({ t: Math.round(t - start), step: now(), hands: hands.map(h => ({ image: round(h.image), world: round(h.world) })), z: driver.z.on ? (driver.z.armed ? 'armed' : 'opening') : 0, state: driver.h.map(h => h && h.state) })
    const now = () => { let s = (performance.now() - start) / 1000; for (let i = 0; i < STEPS.length; i++) { if (s < STEPS[i][1]) return i; s -= STEPS[i][1] } return STEPS.length - 1 }
    const tick = setInterval(async () => {
      if (performance.now() - start < total) return coach(STEPS[now()][0])
      clearInterval(tick); tape = null
      try { const r = await fetch('/__recording', { method: 'POST', body: JSON.stringify({ size: [innerWidth, innerHeight], steps: STEPS, frames }) }); coach(r.ok ? 'Saved in recordings/.' : 'Could not save the recording.') } catch { coach('Could not save the recording.') }
      setTimeout(() => { coach(''); done() }, 5000)
    }, 100)
  })
}

// The last 40 seconds of joint positions, saved only when the "That went wrong" button is pressed. Dev server only.
let recent = []
const flat = a => a.map(p => [p.x, p.y, p.z].map(v => +v.toFixed(5)))
function keep(hands, t, driver) {
  recent.push({ t, step: 0, hands: hands.map(h => ({ image: flat(h.image), world: flat(h.world) })), state: driver.h.map(h => h && h.state + (h.state === 'pinch' ? h.target : '')), sw: !!driver.sw, spin: driver.spin?.v ?? 0, zoom: window.__orbital?.view3.zoom })
  while (recent.length && t - recent[0].t > 40000) recent.shift()
}
export async function saveRecent() {
  const frames = recent.map(f => ({ ...f, t: Math.round(f.t - recent[0].t) }))
  if (!frames.length) return 'Nothing to save yet. Turn the camera on first.'
  try { const r = await fetch('/__recording', { method: 'POST', body: JSON.stringify({ kind: 'wrong', size: [innerWidth, innerHeight], steps: [['What just happened', 40]], frames }) }); return r.ok ? 'Saved the last 40 seconds in recordings/.' : 'Could not save it.' } catch { return 'Could not save it.' }
}

// The last 30 seconds of finger gaps, numbers only, kept in this tab to tune the gestures. Read as __hands in the console.
const trace = window.__hands = []
function note(driver, t) {
  trace.push([Math.round(t), driver.z.on ? (driver.z.armed ? 'armed' : 'opening') : 0, ...driver.h.map(h => h && [h.state, h.bunch, +(h.gap ?? 0).toFixed(2), +(h.wide ?? 0).toFixed(2), +(h.speed ?? 0).toFixed(4)])])
  if (trace.length > 900) trace.shift()
}

export function draw(g, c, hands, driver, screenOf) {
  const d = devicePixelRatio, w = innerWidth * d, h = innerHeight * d
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
  g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'
  for (const { image } of hands) {
    const p = i => [(1 - image[i].x) * w, image[i].y * h]
    const x = 1 - (image[0].x + image[9].x) / 2
    const near = driver.h.filter(Boolean).sort((a, b) => Math.abs(a.palm[0] - x) - Math.abs(b.palm[0] - x))[0]
    const held = near && near.state !== 'open'
    g.strokeStyle = held ? '#14282b' : 'rgba(20,40,43,.38)'; g.lineWidth = (held ? 3 : 2) * d
    for (const line of LINKS) { g.beginPath(); line.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](...p(i))); g.stroke() }
    if (!near || near.state === 'fist' || (driver.z.on && driver.z.who.includes(near))) continue
    // The pinch point, and a line to the orbital it would take.
    const [px, py] = [near.pos[0] * w, (1 - near.pos[1]) * h], grab = near.state === 'pinch'
    g.fillStyle = '#14282b'; g.beginPath(); g.arc(px, py, (grab ? 8 : 5) * d, 0, 7); g.fill()
    if (near.target < 0) continue
    const [nx, ny] = screenOf(near.target).map((v, i) => v * (i ? h : w))
    g.strokeStyle = '#14282b'; g.lineWidth = (grab ? 3 : 1.5) * d; g.setLineDash(grab ? [] : [5 * d, 5 * d])
    g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); g.setLineDash([])
    g.beginPath(); g.arc(nx, ny, 15 * d, 0, 7); g.stroke()
  }
  // Two fists hold the view: join them.
  if (driver.two) {
    const q = driver.h.map(v => [v.palm[0] * w, (1 - v.palm[1]) * h])
    g.strokeStyle = g.fillStyle = '#14282b'; g.lineWidth = 3 * d; g.beginPath(); g.moveTo(...q[0]); g.lineTo(...q[1]); g.stroke()
    for (const v of q) { g.beginPath(); g.arc(...v, 10 * d, 0, 7); g.fill() }
  }
  // Zooming: a ring around the fingertips, so it's clear nothing is being grabbed.
  if (!driver.z.on) return
  g.strokeStyle = g.fillStyle = '#14282b'; g.lineWidth = 3 * d; g.font = `600 ${17 * d}px "Avenir Next", sans-serif`; g.textAlign = 'center'
  for (const v of driver.z.who) {
    const x = v.pos[0] * w, y = (1 - v.pos[1]) * h, r = (16 + 34 * Math.min(1.8, v.spread)) * d
    g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillText(driver.z.quiet ? 'Zooming out' : driver.z.armed ? 'Open your hand to zoom in' : 'Zooming in', x, y - r - 10 * d)
  }
}
