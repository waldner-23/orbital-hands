// Colors and sizes for atoms, shared by the topics that draw molecules.
const COLOR = { H: '#f4f1e6', B: '#d8a48f', C: '#3a4a4d', N: '#1c5f86', O: '#d2502a', F: '#8fb04c', Si: '#b59a6a', P: '#c97a2b', S: '#e8b23a', Cl: '#4f9160', Br: '#8a3f2c', I: '#6a4a86', Xe: '#5fa3b3', link: '#b4bcb8' }
const SIZE = { H: 0.5, F: 0.68, B: 0.72, C: 0.72, N: 0.72, O: 0.72, S: 0.85, Cl: 0.85, link: 0.42 }
export const color = el => COLOR[el] || (/[₀-₉a-z]{2}|[₀-₉]|^[a-z]/.test(el) || el === 'OH' ? '#a9c4cf' : '#7d8f96') // whole ligands are pale, other metals gray
export const size = el => SIZE[el] ?? 0.95
export const isGroup = el => el === 'OH' || /[₀-₉]|^[a-z]|[A-Z].*[A-Z]/.test(el) && el !== 'link' // a whole ligand drawn as one ball
