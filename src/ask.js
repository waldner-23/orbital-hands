// The box where a compound is typed in, used by two topics.
import { $ } from './stage.js'
export function ask(id, answer) {
  const form = $(id), box = form.querySelector('input'), go = form.querySelector('button'), out = form.nextElementSibling, note = out.textContent
  const say = (t, bad = false) => { out.textContent = t || note; out.classList.toggle('bad', bad); out.classList.toggle('plain', !t); box.setAttribute('aria-invalid', bad) }
  let turn = 0
  form.addEventListener('submit', async e => {
    e.preventDefault(); const mine = ++turn, wait = setTimeout(() => { if (mine === turn) say('Looking it up…') }, 250); go.disabled = true
    const r = await answer(box.value); clearTimeout(wait); if (mine !== turn) return; go.disabled = false; say(r.error || r.note, !!r.error)
  })
  return { clear() { turn++; go.disabled = false; box.value = ''; say('') } }
}
