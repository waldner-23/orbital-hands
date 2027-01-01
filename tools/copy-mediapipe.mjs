// Copies the hand-tracking files the page needs from the installed package into public/mediapipe (not committed).
import { cpSync, mkdirSync } from 'node:fs'
const from = new URL('../node_modules/@mediapipe/tasks-vision/', import.meta.url), to = new URL('../public/mediapipe/', import.meta.url)
mkdirSync(to, { recursive: true })
cpSync(new URL('vision_bundle.mjs', from), new URL('vision_bundle.mjs', to))
for (const f of ['vision_wasm_internal', 'vision_wasm_module_internal']) for (const x of ['.js', '.wasm']) cpSync(new URL(`wasm/${f}${x}`, from), new URL(f + x, to))
