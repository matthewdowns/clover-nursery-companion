// The flowers on the wall: paper that's lit from behind
import type { FlowerShape } from '../../core/index.ts'
import { drawRoom } from '../../look/bloom.ts'
import { layer, type Ctx } from '../../look/canvas.ts'
import { clamp, lerp } from '../../look/day.ts'
import { fade, mix, redden } from '../../look/ink.ts'
import { petals } from '../../ui/icons.tsx'

export interface Lit {
  box: readonly [x: number, y: number, w: number, h: number]
  shape: FlowerShape
  own: string // The person's colour, which shows while it's off
  colour: string // The light's
  open: number // 0 while it's off, and 1 when it's on
  level: number // What it's set to, from 0 to 1
  shine: number // How bright it really is
}
export interface LampScene {
  w: number
  h: number
  floor: number // Where the wall ends
  flowers: readonly Lit[]
}
type Draw = (ctx: Ctx, s: LampScene) => void

const tau = Math.PI * 2
const paths = { round: new Path2D(petals.round.d), pointed: new Path2D(petals.pointed.d) }
const middle = ({ box: [x, y, w, h] }: Lit) => ({ x: x + w / 2, y: y + h / 2, r: Math.min(w, h) * 0.43 })

// The petals in turn and then the heart, all in the 32 units of the icon. A petal points up while it's drawn.
function flower(ctx: Ctx, f: Lit, size: number, wide: number, petal: string | CanvasGradient, heart: string, r = 3.3) {
  const { x, y } = middle(f)
  const { count } = petals[f.shape]
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  ctx.fillStyle = petal
  for (let i = 0; i < count; i++) {
    ctx.save()
    ctx.rotate((tau * i) / count)
    ctx.scale(wide, 1)
    ctx.fill(paths[f.shape])
    ctx.restore()
  }
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, tau)
  ctx.fillStyle = heart
  ctx.fill()
  ctx.restore()
}
// Light that comes from the middle of each petal, as from the one behind it on the wall
function lamplight(ctx: Ctx, stops: readonly [at: number, colour: string][]) {
  const light = ctx.createRadialGradient(0, -9.4, 0, 0, -9.4, 8.2)
  for (const [at, colour] of stops) light.addColorStop(at, colour)
  return light
}
function halo(ctx: Ctx, x: number, y: number, r: number, colour: string, alpha: number) {
  if (alpha < 0.004) return
  const light = ctx.createRadialGradient(x, y, 0, x, y, r)
  for (const at of [0, 0.08, 0.18, 0.3, 0.45, 0.62, 0.8, 1]) light.addColorStop(at, fade(colour, alpha * (1 - at) ** 2))
  ctx.fillStyle = light
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}
// What the flowers throw on the wall. It fades towards the words beside them, which are there to be read however bright it is.
function glow(ctx: Ctx, s: LampScene, reach: number, alpha: number) {
  const fine = 0.5 // Light is soft, so a small picture of it is enough.
  const { ctx: on } = layer('glow', 0, 0, s.w, s.h, fine)
  on.globalCompositeOperation = 'lighter'
  for (const f of s.flowers) {
    const { x, y, r } = middle(f)
    halo(on, x, y, r * lerp(2.2, reach, f.shine), f.colour, f.open * lerp(0.3, alpha, f.shine))
  }
  const [x, y, w] = s.flowers.at(-1)!.box
  const isSmall = s.h < 100
  const mask = isSmall ? on.createLinearGradient(x + w - 20, 0, x + w + 14, 0) : on.createLinearGradient(0, 0, 0, s.h)
  const stops: readonly (readonly [at: number, k: number])[] = isSmall ? [[0, 1], [s.h, 0.12]]
  : [[0, 0.02], [y - 16, 0.14], [y + 16, 0.38], [y + 56, 0.78], [y + 100, 1], [s.floor - 60, 1], [s.floor, 0.34], [s.floor + 40, 0.1]]
  for (const [at, k] of stops) mask.addColorStop(clamp(at / s.h), `rgba(0,0,0,${k})`)
  on.globalCompositeOperation = 'destination-in'
  on.fillStyle = mask
  on.fillRect(0, 0, s.w, s.h)
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  ctx.drawImage(on.canvas, 0, 0, on.canvas.width / fine, on.canvas.height / fine)
  ctx.restore()
}
const sizeOf = (f: Lit) => (middle(f).r / 15.4) * lerp(0.86, lerp(0.93, 1.04, f.level), f.open)
// Brighter light is whiter. It's mixed as light, where `mix` would make amber pink on the way.
const hot = (f: Lit, k: number) =>
  `#${[0xff, 0xf6, 0xe2].map((full, i) => Math.round(lerp(parseInt(f.colour.slice(1 + i * 2, 3 + i * 2), 16), full, k)).toString(16).padStart(2, '0')).join('')}`

const paper: Draw = (ctx, s) => {
  const px = ctx.getTransform().a
  drawRoom(ctx, { w: s.w, h: s.h, top: s.flowers[0] ? s.flowers[0].box[1] + 6 : 0, dock: s.floor, at: 19, dusk: 1, night: 0 })
  glow(ctx, s, 5, 0.66)
  for (const f of s.flowers) {
    const { r } = middle(f)
    const bright = f.open * lerp(0.6, 1, f.shine ** 0.5)
    const plain = mix('#8a7065', f.own, 0.4)
    ctx.save()
    ctx.shadowColor = f.open > 0.4 ? fade(f.colour, 0.35 + 0.5 * f.shine) : 'rgba(24,12,8,.55)'
    ctx.shadowBlur = r * lerp(0.12, 0.45, f.open) * px
    ctx.shadowOffsetY = lerp(r * 0.05, 0, f.open) * px
    ctx.globalAlpha = 0.88
    const petal = lamplight(ctx, [[0, mix(plain, hot(f, 0.3 + 0.5 * f.shine), bright)], [1, mix(mix(plain, '#3a2a25', 0.18), hot(f, 0.1 * f.shine), bright)]])
    flower(ctx, f, sizeOf(f), 1.16, petal, mix('#a48b7e', hot(f, 0.72), bright), 4)
    ctx.restore()
  }
}

// ---- Night: embers in the dark ----

const embers: Draw = (ctx, s) => {
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, s.w, s.h)
  for (const f of s.flowers) {
    const { x, y, r } = middle(f)
    halo(ctx, x, y, r * lerp(1.9, 3, f.shine), '#d0601a', f.open * lerp(0.34, 0.6, f.shine))
    const bright = f.open * lerp(0.62, 1, f.shine ** 0.6)
    const petal = lamplight(ctx, [[0, mix('#24140a', '#ffb468', bright)], [0.45, mix('#20120a', '#d97a31', bright)], [1, mix('#1a0e07', '#6e3210', bright)]])
    flower(ctx, f, sizeOf(f), 0.93, petal, mix('#331c0e', '#ffc68a', bright))
  }
}

export function drawLamp(ctx: Ctx, s: LampScene, at: 'day' | 'amber' | 'red') {
  ;(at === 'day' ? paper : embers)(ctx, s)
  if (at === 'red') redden(ctx, s.w, s.h, 1)
}
