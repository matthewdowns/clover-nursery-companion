// What the picture behind the page is made of: hills, the sky over them, and its lights
import type { Ctx } from '../../app/src/look/canvas.ts'
import { clamp, lerp } from '../../app/src/look/day.ts'
import { byHour, fade } from '../../app/src/look/ink.ts'

// The colours from before dawn to a bright morning. `sky` runs from the top to the horizon, `ridge` from far to near. Each
// ridge sinks into its `haze`.
export const paints = byHour([
  [5, {
    sky: ['#04050f', '#080a1f', '#10112f', '#1d1a40', '#2d2349', '#3c2c4c', '#46324a'],
    ridge: ['#30223f', '#241b36', '#1a152c', '#121024'],
    haze: ['#3f2d48', '#30233f', '#231b34', '#191529'],
    front: ['#0d0b1d', '#060510'], ground: '#070612', halo: '#c9a08c', disc: '#f3d9c0', rim: '#8d6a72',
  }],
  [6.3, {
    sky: ['#0c102e', '#191d4c', '#30316c', '#584a86', '#92698f', '#c88b8b', '#eab18e'],
    ridge: ['#ad8194', '#7d638c', '#574c7d', '#3a3868'],
    haze: ['#d59d90', '#a07a91', '#725d87', '#4e4870'],
    front: ['#1c1d46', '#0f102a'], ground: '#10112d', halo: '#ffc79d', disc: '#ffe9cd', rim: '#eab18e',
  }],
  [7.4, {
    sky: ['#232c62', '#3a4482', '#625fa1', '#9f7db1', '#dd9da5', '#fdc29a', '#ffe4b1'],
    ridge: ['#e9b1a8', '#ba8aa6', '#896a9b', '#5d5286'],
    haze: ['#ffd1a4', '#e0a5a5', '#b1849f', '#83688f'],
    front: ['#2f2d61', '#191a3c'], ground: '#1b1c40', halo: '#ffe3a8', disc: '#fffbea', rim: '#ffe0b4',
  }],
  [9.4, {
    sky: ['#21509a', '#2b5fa7', '#3d70b2', '#76a3d0', '#aecbdf', '#dbe3dc', '#f8ead0'],
    ridge: ['#b3cdd4', '#86adbd', '#5f8aa1', '#426a80'],
    haze: ['#e6e3d2', '#bdd1cf', '#90b3bb', '#6691a0'],
    front: ['#1f4a5c', '#10303c'], ground: '#113240', halo: '#fff4cf', disc: '#ffffff', rim: '#fff3d4',
  }],
])

export type Land = (hour: number) => number

// How high the land stands at any place. Each stretch is one hill, as wide and as high as it's long.
export function landOf(stretches: readonly (readonly [from: number, to: number])[]): Land {
  const hills = stretches.map(([a, b]) => {
    const long = b - a
    return { top: a + long * 0.42, up: long * 0.25 + 0.1, down: long * 0.4 + 0.12, high: Math.min(1.1, 0.16 + 0.42 * long) }
  })
  return (t) => Math.min(1.15, hills.reduce((high, one) => high + one.high * Math.exp(-0.5 * Math.abs((t - one.top) / (t < one.top ? one.up : one.down)) ** 1.8), 0))
}

export function glow(ctx: Ctx, x: number, y: number, r: number, stops: readonly (readonly [at: number, colour: string])[]) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r)
  for (const [at, colour] of stops) light.addColorStop(at, colour)
  ctx.fillStyle = light
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// Light that thins out with no edge to it
export const fall = (colour: string, alpha: number) =>
  [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map((at) => [at, fade(colour, alpha * (1 - at) ** 2.4)] as const)

export function disc(ctx: Ctx, x: number, y: number, r: number, colour: string) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = colour
  ctx.fill()
}

// A disc of radius `r` with another one of nearly the same size taken out of it
export function crescent(ctx: Ctx, x: number, y: number, r: number, colour: string) {
  const [dx, dy, cut] = [-r * 0.47, -r * 0.31, r * 0.94]
  const away = Math.hypot(dx, dy)
  const turn = Math.atan2(dy, dx)
  const a = Math.acos((away ** 2 + r ** 2 - cut ** 2) / (2 * away * r))
  const b = Math.acos((away ** 2 + cut ** 2 - r ** 2) / (2 * away * cut))
  ctx.beginPath()
  ctx.arc(x, y, r, turn + a, turn - a + Math.PI * 2)
  ctx.arc(x + dx, y + dy, cut, turn - (Math.PI - b), turn + (Math.PI - b), true)
  ctx.closePath()
  ctx.fillStyle = colour
  ctx.fill()
}

export function skyOf(ctx: Ctx, s: { w: number; h: number; words: number; base: number }, sky: readonly string[]) {
  // It stays deep as far down as the words go.
  const w = clamp(s.words / s.base, 0.3, 0.84)
  const down = ctx.createLinearGradient(0, 0, 0, s.base)
  const stops = [0, 0.48 * w, w, lerp(w, 1, 0.352), lerp(w, 1, 0.587), lerp(w, 1, 0.794), 1]
  stops.forEach((at, i) => down.addColorStop(at, sky[i]!))
  ctx.fillStyle = down
  ctx.fillRect(0, 0, s.w, s.h)
}

// `open` is how far it has come on, from 0 to 1.
export function lamp(ctx: Ctx, x: number, y: number, open: number) {
  if (open <= 0) return
  ctx.globalAlpha = open
  glow(ctx, x, y, 22.2 * lerp(1.7, 1, open), [[0, 'rgba(255,217,166,.95)'], [0.3, 'rgba(255,176,112,.4)'], [1, 'rgba(255,154,92,0)']])
  disc(ctx, x, y, 5.12 * lerp(0.4, 1, open), '#fff0d6')
  ctx.globalAlpha = 1
}
