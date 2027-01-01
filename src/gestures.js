// Turns MediaPipe hand landmarks into moves. No camera or 3D code here, so it can be tested with made-up hands.
// Screen space: x to the right, y up, both 0..1 of the frame and already mirrored like a mirror.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(x => x / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export function qmul(a, b) {
  const [x, y, z, w] = a, [X, Y, Z, W] = b
  return [w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z]
}
export const qinv = q => [-q[0], -q[1], -q[2], q[3]]
export function slerp(a, b, t) {
  let d = a.reduce((s, x, i) => s + x * b[i], 0); const g = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d))
  const th = Math.acos(d); const [p, q] = th < 1e-4 ? [1 - t, t] : [Math.sin((1 - t) * th) / Math.sin(th), Math.sin(t * th) / Math.sin(th)]
  const r = a.map((x, i) => p * x + q * g * b[i]), l = Math.hypot(...r); return r.map(x => x / l)
}
function basisQuat(u, v, w) { // columns u, v, w
  const t = u[0] + v[1] + w[2]; let q
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(v[2] - w[1]) / s, (w[0] - u[2]) / s, (u[1] - v[0]) / s, s / 4] }
  else if (u[0] > v[1] && u[0] > w[2]) { const s = Math.sqrt(1 + u[0] - v[1] - w[2]) * 2; q = [s / 4, (v[0] + u[1]) / s, (w[0] + u[2]) / s, (v[2] - w[1]) / s] }
  else if (v[1] > w[2]) { const s = Math.sqrt(1 + v[1] - u[0] - w[2]) * 2; q = [(v[0] + u[1]) / s, s / 4, (w[1] + v[2]) / s, (w[0] - u[2]) / s] }
  else { const s = Math.sqrt(1 + w[2] - u[0] - v[1]) * 2; q = [(w[0] + u[2]) / s, (w[1] + v[2]) / s, s / 4, (u[1] - v[0]) / s] }
  return q
}

// Read one hand: where it is, how the palm is turned, what it is doing.
export function readHand(image, world, was = 'open') {
  const W = world.map(p => [-p.x, -p.y, p.z]), size = len(sub(W[9], W[0])) || 1
  const v = unit(sub(W[9], W[0])); let u = sub(W[5], W[17]); u = unit(u.map((x, i) => x - dot(u, v) * v[i]))
  const gaps = [8, 12, 16, 20].map(i => len(sub(W[4], W[i])) / size), [pinch, mid] = gaps
  // How far the hand is spread: the largest gap from the thumb tip to another fingertip, in palm lengths.
  const spread = Math.max(...gaps), reach = [8, 12, 16, 20].reduce((t, i) => t + len(sub(W[i], W[0])) / size / 4, 0)
  const curled = (tip, pip) => len(sub(W[tip], W[0])) < len(sub(W[pip], W[0]))
  const folded = [[8, 6], [12, 10], [16, 14], [20, 18]].filter(([a, b]) => curled(a, b)).length
  const fist = was === 'fist' ? reach < 1.25 && folded > 2 : reach < 1.1 && folded === 4 // easier to keep than to make
  // All five fingertips together, out in front of the palm. Limits set on one recorded hand:
  // bunched, the little finger is 0.44-0.74 from the thumb and reach is 1.3; in a normal pinch 0.9 and 1.0.
  const bunch = reach > 1.15 && gaps.every((g, i) => g < [0.5, 0.65, 0.75, 0.82][i])
  const tight = bunch && gaps[3] < 0.68 // all five really together, not a pinch with the other fingers curled along
  let state = 'open'
  if (was === 'pinch' ? pinch < 0.6 : pinch < 0.42 && !fist) state = 'pinch' // recorded pinches measure 0.27 to 0.43, an open hand about 1.1
  else if (fist) state = 'fist'
  else if (!bunch && mid < (was === 'tap' ? 0.5 : 0.3)) state = 'tap'
  const mean = ids => ids.reduce((s, i) => [s[0] + (1 - image[i].x) / ids.length, s[1] + (1 - image[i].y) / ids.length], [0, 0])
  // pos is the point between thumb and index tip: it picks and carries. palm is steadier and turns the view.
  return { state, bunch, tight, fist, pinch, spread, pos: mean([4, 8]), palm: mean([0, 5, 17]), quat: basisQuat(u, v, cross(u, v)) }
}

// Follows up to two hands. Either hand can take either orbital: the one it is reaching for.
// events: target(x, y, now, taken) returns the orbital nearest that point or -1; aim() when a target changes;
// grab(i), move(i, dx, dy, turn), release(i), flip(i), orbit(dx, dy),
// zoom(factor, x, y, dx, dy) with x, y the point between the hands and dx, dy a slide; zoomed() says if the view is zoomed in;
// easy() says that picking things up matters most here (the laboratory): see update();
// slide(dx) moves the view sideways; cancel(i) undoes a grab that turned out to be the start of a zoom
export class HandDriver {
  constructor(events) { this.ev = events; this.h = [null, null]; this.z = { on: false, who: [] } }
  update(hands, t) { // hands: [{ image, world }]
    const mid = hands.map(h => (1 - h.image[0].x + 1 - h.image[9].x) / 2)
    const slot = [null, null]
    if (hands.length === 2) { const l = mid[0] <= mid[1] ? 0 : 1; slot[0] = hands[l]; slot[1] = hands[1 - l] }
    else if (hands.length === 1) {
      const live = [0, 1].filter(s => this.h[s] && t - this.h[s].t < 500)
      const s = live.length ? live.reduce((a, b) => (Math.abs(this.h[a].palm[0] - mid[0]) <= Math.abs(this.h[b].palm[0] - mid[0]) ? a : b)) : mid[0] < 0.5 ? 0 : 1
      slot[s] = hands[0]
    }
    // Two crossed hands keep the orbital each is already holding.
    if (slot[0] && slot[1] && this.h[0] && this.h[1]) {
      const p = slot.map(h => (1 - h.image[0].x + 1 - h.image[9].x) / 2), d = (a, b) => Math.abs(p[a] - this.h[b].palm[0])
      if (d(0, 1) + d(1, 0) + 0.05 < d(0, 0) + d(1, 1)) slot.reverse()
    }
    // A second hand coming into view must not take over what the first one is doing, whichever side it appears on.
    else if (slot[0] && slot[1] && (this.h[0] || this.h[1])) {
      const s = this.h[0] ? 0 : 1, p = slot.map(h => (1 - h.image[0].x + 1 - h.image[9].x) / 2)
      if (Math.abs(p[1 - s] - this.h[s].palm[0]) + 0.03 < Math.abs(p[s] - this.h[s].palm[0])) slot.reverse()
    }
    for (const s of [0, 1]) {
      const old = this.h[s]
      if (!slot[s]) { if (old && t - old.t > 250) { if (old.state === 'pinch') this.ev.release(old.target); this.h[s] = null; this.ev.aim() } continue }
      const r = readHand(slot[s].image, slot[s].world, old?.state)
      if (!old) { this.h[s] = { ...r, state: 'open', cand: r.state, n: 1, t, flipT: 0, target: -1 }; continue }
      // A new gesture must hold for 3 frames; this ignores flicker.
      const h = this.h[s], easy = !!this.ev.easy?.()
      // A real pinch for a tap or a bottle has the other fingers curled along (little finger 0.70 to 0.78 from the thumb,
      // against 0.31 to 0.42 when he means all five together), so where things get picked up that isn't a zoom.
      if (easy && !r.tight && !(this.z.on && this.z.who.includes(h))) r.bunch = false
      h.speed = 0.7 * (h.speed || 0) + 0.3 * Math.hypot(r.palm[0] - h.palm[0], r.palm[1] - h.palm[1])
      h.spread = h.spread === undefined ? r.spread : h.spread + 0.5 * (r.spread - h.spread); h.gap = r.pinch; h.wide = r.spread
      if (h.state === 'pinch') h.heldAt = t
      h.bunch = Math.max(0, Math.min(5, (h.bunch || 0) + (r.bunch && t - (h.fastAt ?? -1e9) > 400 ? 1 : -1))) // counts up and down, so a bad frame doesn't matter; a hand on its way in or out doesn't count
      // A closing fist passes through a pinch or through fingertips together. Once it's clearly a fist, undo that start.
      // A moving hand is swiping or reaching: its fingers blur together, so nothing new is grabbed or tapped until it slows.
      const moving = this.sw?.h === h || t - (h.quickAt ?? -1e9) < 120
      // A pinch is fingers snapping shut. Recorded ones take 0.07 to 0.3 s from open, with the hand nearly still; a relaxed hand
      // gets just as close (0.36 to 0.41), but drifts there over 2 s or more, often while winding up for a swipe.
      if (r.pinch > 0.8) h.openAt = t
      // Fingertips really touching, with the hand not closed, is a pinch however it started: people often pinch
      // straight after a fist (gap 0.06 to 0.13 for 2 s), and a relaxed hand never gets that close.
      h.firm = r.pinch < 0.2 && r.spread > 0.9 && !r.fist && !r.bunch ? (h.firm || 0) + 1 : 0
      // He also reaches with the hand half closed (gap 0.3 to 0.5), so there's no snap to see. Where that matters, a gap
      // no relaxed hand has (under 0.32), kept for a quarter second by a hand that isn't moving fast, will do.
      if (!(easy && r.pinch < 0.32 && !r.fist && !r.bunch && !moving)) h.shutAt = null; else h.shutAt ??= t
      const kept = h.shutAt !== null && t - h.shutAt >= 250
      if (!kept && h.firm < 2 && h.state !== 'pinch' && r.state === 'pinch' && t - (h.openAt ?? -1e9) > (h.cand === 'pinch' ? 1000 : 600)) r.state = 'open'
      if (moving && h.state !== 'pinch' && (r.state === 'pinch' || r.state === 'tap')) r.state = 'open'
      h.fists = r.fist ? (h.fists || 0) + 1 : 0
      if (h.fists >= 3 && h.state !== 'fist' && !(h.state === 'pinch' && t - h.since > 700)) {
        if (h.state === 'pinch') { this.ev.cancel(h.target); h.state = 'open' }
        this.z.who = this.z.who.filter(o => o !== h); h.bunch = 0; r.state = 'fist'; h.cand = 'fist'; h.n = 3
      }
      else if (h.fists >= 8 && h.state === 'pinch') { r.state = h.cand = 'fist'; h.n = 3 } // held, then closed for good: let go
      if (this.z.on && this.z.who.includes(h)) r.state = 'open' // mid-zoom, passing through a pinch shape means nothing
      h.n = r.state === h.cand ? h.n + 1 : 1; h.cand = r.state
      const wait = h.cand === 'pinch' ? (r.bunch ? 9 : r.pinch > 0.36 ? 7 : kept ? 1 : 3) : 3 // a loose pinch must last a little longer; all five together is a zoom, not a grab; see zoom()
      // Smooth when nearly still, follow closely when moving.
      const follow = (from, to) => { const k = Math.min(0.95, 0.35 + Math.hypot(to[0] - from[0], to[1] - from[1]) * 40); return from.map((x, i) => x + k * (to[i] - x)) }
      const pos = follow(h.pos, r.pos), palm = follow(h.palm, r.palm), quat = slerp(h.quat, r.quat, 0.3)
      const dx = pos[0] - h.pos[0], dy = pos[1] - h.pos[1], turn = qmul(quat, qinv(h.quat))
      // Choose while the hand is open. The choice is locked as soon as the fingers start to close.
      if (h.state !== 'pinch' && h.cand === 'open') {
        const o = this.h[1 - s], next = this.ev.target(pos[0], pos[1], h.target, o?.state === 'pinch' ? o.target : -1)
        if (next !== h.target) { h.target = next; this.ev.aim() }
      }
      if (h.cand !== h.state && h.n >= wait) {
        // A grab that lasts a blink while the hand sweeps past wasn't meant: put the part back.
        if (h.state === 'pinch') this.ev[t - h.since < 400 && (h.quickAt ?? -1e9) > h.since ? 'cancel' : 'release'](h.target)
        const o = this.h[1 - s], free = h.target >= 0 && !(o?.state === 'pinch' && o.target === h.target)
        h.state = h.cand
        if (h.state === 'pinch') { if (free) { h.since = t; this.ev.grab(h.target) } else h.state = 'open' }
        if (h.state === 'tap' && h.target >= 0 && t - h.flipT > 700) { h.flipT = t; this.ev.flip(h.target) }
        this.ev.aim()
      } else if (h.state === 'pinch') this.ev.move(h.target, dx, dy, turn)
      else if (h.state === 'fist' && !h.pair && this.h[1 - s]?.cand !== 'fist') this.ev.orbit(palm[0] - h.palm[0], palm[1] - h.palm[1])
      if (h.state !== 'fist') h.pair = false
      this.swipe(h, this.h[1 - s], palm, t)
      h.pos = pos; h.palm = palm; h.quat = quat; h.t = t
    }
    this.zoom(t); this.fists(t); this.glide(t)
  }

  // Swiping an open hand sideways slides the view along with it, and it glides to a stop. Limits come from a person's own
  // swipes (recorded 2026-12-26: peak speed 1.0, 0.3 to 0.4 wide). Up and down don't count: that's how hands enter and leave.
  // Coming straight back is ignored; after a short pause it's a swipe the other way.
  swipe(h, mate, palm, t) {
    const dt = Math.max(1, t - h.t) / 1000, now = [(palm[0] - h.palm[0]) / dt, (palm[1] - h.palm[1]) / dt], w = this.sw
    h.vel = h.vel ? h.vel.map((v, i) => v + 0.5 * (now[i] - v)) : [0, 0]
    const fast = Math.abs(h.vel[0]), flat = fast > 1.5 * Math.abs(h.vel[1])
    if (Math.hypot(...h.vel) > 0.6) h.fastAt = t
    if (Math.hypot(...h.vel) > 0.4) h.quickAt = t
    h.slow = Math.hypot(...h.vel) < 0.3 ? (h.slow || 0) + 1 : 0
    if (h.slow >= (h.settled ? 1 : 6)) { h.rested = h.settled = true; h.from = palm[0] } // settle once after appearing
    const free = h.state === 'open' && h.cand === 'open' && h.spread > (w?.h === h ? 0.4 : 0.8) && !this.z.who.includes(h) && !['pinch', 'fist'].includes(mate?.state)
    if (w?.h === h) {
      if (!free) { this.sw = null; return }
      if (fast > Math.abs(w.v)) w.v = h.vel[0]
      if (h.vel[0] * w.v > 0) this.ev.slide((palm[0] - h.palm[0]) * 1.5)
      if (h.vel[0] * w.v <= 0 || fast < 0.4 * Math.abs(w.v)) this.fling(t)
      return
    }
    if (w || !free || !h.rested || !flat || fast < 0.6 || Math.abs(palm[0] - h.from) < 0.08) return
    h.rested = false
    if (this.flung && t - this.flung.t < 450 && this.flung.v * h.vel[0] < 0) return
    this.spin = null; this.sw = { h, v: h.vel[0] }
  }
  fling(t) { const v = this.sw.v; this.sw = null; this.spin = { v: Math.max(-2, Math.min(2, v)) * 0.6, t }; this.flung = { t, v } }
  glide(t) {
    if (this.sw && t - this.sw.h.t > 100) this.fling(t) // swiped right out of the picture
    const s = this.spin; if (!s) return
    if (this.h.some(h => h && (['pinch', 'fist'].includes(h.state) || this.z.who.includes(h)))) { this.spin = null; return } // any grip stops it
    const dt = Math.min(0.1, (t - s.t) / 1000); s.t = t
    this.ev.slide(s.v * dt); s.v *= Math.exp(-dt / 0.35); if (Math.abs(s.v) < 0.02) this.spin = null
  }

  // Two fists hold the view itself: pull apart to zoom in, push together to zoom out, move both the same way to slide.
  // After that, a fist left on its own does nothing until it opens, so letting go doesn't spin the view.
  fists(t) {
    const [a, b] = this.h
    // Opening a fist nudges the hand, so the last moment before letting go is taken back.
    const letGo = () => { const f = this.two.steps.filter(s => t - s.t < 260).reduce((p, s) => p * s.f, 1); if (f !== 1) this.ev.zoom(1 / f, this.two.x, this.two.y, 0, 0); this.two = null; this.ev.aim() }
    if (a?.state !== 'fist' || b?.state !== 'fist') { if (this.two) letGo(); return }
    if (a.t !== t || b.t !== t) return // a dropped frame
    if (!a.fists || !b.fists) return // one may be letting go
    const now = { d: Math.max(0.12, Math.hypot((a.palm[0] - b.palm[0]) * 1.5, a.palm[1] - b.palm[1])), x: (a.palm[0] + b.palm[0]) / 2, y: (a.palm[1] + b.palm[1]) / 2 }, was = this.two
    a.pair = b.pair = true; this.two = now
    const f = was ? (now.d / was.d) ** 1.3 : 1; now.steps = [...(was?.steps || []).slice(-15), { t, f }]
    if (was) this.ev.zoom(f, now.x, now.y, now.x - was.x, now.y - was.y); else this.ev.aim()
  }

  // Bring all five fingertips of a hand together, then open it: zoom in, like spreading a photo. One hand is enough;
  // with two, both count. Keep them together for a second instead and the view steps back out for as long as you hold;
  // opening after that does nothing.
  zoom(t) {
    const z = this.z, live = this.h.filter(h => h && h.t === t && h.spread !== undefined)
    const ready = live.filter(h => h.bunch >= 3 && h.state !== 'fist' && !(h.state === 'pinch' && t - h.since > 700) && !(z.on && z.who.includes(h)))
    if (ready.length && (!z.on || z.armed)) {
      for (const h of ready) { if (h.state === 'pinch') this.ev.cancel(h.target); h.state = h.cand = 'open'; h.n = 0; h.low = h.spread; h.loose = 0 }
      if (!z.on) Object.assign(z, { on: true, armed: true, who: [], quiet: false, since: t, at: t })
      z.who.push(...ready); this.ev.aim()
    }
    if (!z.on) return
    const stop = () => { Object.assign(z, { on: false, armed: false, who: [] }); this.ev.aim() }
    z.who = z.who.filter(h => this.h.includes(h)); if (!z.who.length) return stop()
    if (z.who.some(h => h.t !== t)) return // a dropped frame
    const mean = z.who.reduce((s, h) => s + Math.log(h.spread), 0) / z.who.length
    z.x = z.who.reduce((s, h) => s + h.palm[0], 0) / z.who.length; z.y = z.who.reduce((s, h) => s + h.palm[1], 0) / z.who.length
    if (z.armed) {
      for (const h of z.who) h.low = Math.min(h.low, h.spread)
      const open = z.who.filter(h => h.spread - h.low > 0.24) // a real opening, not a tremble
      if (!open.length) {
        // Only while the fingertips really are together: a resting hand can look that way for a moment.
        z.who = z.who.filter(h => { h.loose = h.bunch ? 0 : (h.loose || 0) + 1; return h.loose < 10 })
        if (!z.who.length) return stop()
        if (!z.who.some(h => h.bunch)) { z.at = t; return }
        if (t - z.since > 1000 && this.ev.zoomed()) { z.quiet = true; this.ev.zoom(Math.exp(-0.0011 * Math.min(100, t - z.at)), z.x, z.y) }
        z.at = t; return
      }
      z.who = open; Object.assign(z, { armed: false, far: open.reduce((s, h) => s + Math.log(h.spread), 0) / open.length - 0.1, moved: t }); return
    }
    const step = mean - z.far
    if (step > 0) { if (step > 0.004) z.moved = t; if (!z.quiet) this.ev.zoom(Math.exp(step * 0.9), z.x, z.y); z.far = mean }
    if (step < -0.15 || t - z.moved > 300) stop()
  }
}
