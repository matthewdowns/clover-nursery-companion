// Hills, for a helper: one ridge for each fact. A light stands where it last happened, and the edge of the hill is lit
// from there to now, so the longer the lit part, the longer ago it was.
import { clamp, lerp, smooth } from '../../look/day.ts'
import { crescent, disc, fall, glow, lamp, paints, skyOf } from '../../look/hills.ts'
import { fade, mix, redden } from '../../look/ink.ts'
import { grain, layer, type Ctx } from '../../look/canvas.ts'

export interface Ridge {
  y: number // where its hill stands
  ago: number | undefined // hours
  high: number // 0 to 1. The land lies flat while the baby sleeps.
  breath: number
}
interface RidgesScene {
  w: number
  h: number
  words: { right: number; bottom: number } // The greeting, which the sun stays clear of
  ground: number // where the land ends
  hour: number
  night: number
  red: boolean
  rise: number
  ridges: readonly Ridge[]
  full?: boolean // Names and buttons stand on these hills too, so they're deeper, and so is the sky.
  sun?: boolean // With `full`, whether no word stands where the sun would
}

const sunUp = 7.2
const sunDown = 17.7
const here = 0.87 // where now is, across the screen
const edge = 0.62 // The lights stay to the right of this.
export const besides = 0.55 // Where the sun is while it can't follow the hour

// Hills as [middle, width, height]. The first ridge has the sky to itself, and the others leave room for the words behind them.
const lands = [
  [[0.1, 0.12, 12], [0.4, 0.1, 10], [0.73, 0.11, 44], [1, 0.09, 28]],
  [[0.02, 0.1, 8], [0.34, 0.12, 5], [0.9, 0.12, 54]],
  [[0.12, 0.12, 5], [0.48, 0.1, 4], [0.76, 0.09, 38], [1.03, 0.08, 32]],
] as const
const crestOf = (s: RidgesScene, i: number) => {
  const one = s.ridges[i]!
  // After a long greeting, the first hill stays below it.
  const most = !i && s.words.right > s.w * edge ? Math.max(0, one.y - s.words.bottom) / 44 : 2
  const k = Math.min(most, clamp((s.ridges[1]?.y ?? s.ground) - s.ridges[0]!.y, 60, 170) / 100) * smooth(s.rise * 1.5 - i * 0.2) * one.high
  return (x: number) => one.y - lands[i % 3]!.reduce((all, [middle, wide, high]) => all + high * Math.exp(-0.5 * ((x / s.w - middle) / wide) ** 2), 0) * k
}
const across = (s: RidgesScene, hours: number) => s.w * (here - 0.24 * (1 - Math.exp(-Math.max(0, hours) / 2)))

const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255 <= 0.04045 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
// As much darker as white words on it need
function under(tone: string, dark: string, most = 0.17): string {
  let out = tone
  for (let k = 0.08; light(out) > most && k < 1; k += 0.08) out = mix(tone, dark, k)
  return out
}

function trace(ctx: Ctx, s: RidgesScene, i: number, from = -4, to = s.w + 4) {
  const crest = crestOf(s, i)
  ctx.beginPath()
  for (let x = from; x < to; x += 2) ctx.lineTo(x, crest(x))
  ctx.lineTo(to, crest(to))
}
function body(ctx: Ctx, s: RidgesScene, bottom: number) {
  ctx.lineTo(s.w + 6, bottom)
  ctx.lineTo(-6, bottom)
  ctx.closePath()
}

// From the light to now, along the crest
function since(ctx: Ctx, s: RidgesScene, i: number, colour: string, wide: number) {
  const { ago } = s.ridges[i]!
  if (ago === undefined) return
  const [from, to] = [across(s, ago), s.w * here]
  trace(ctx, s, i, from, to)
  const along = ctx.createLinearGradient(from, 0, to + 1, 0)
  along.addColorStop(0, colour)
  along.addColorStop(1, fade(colour, 0.35))
  ctx.strokeStyle = along
  ctx.lineWidth = wide
  ctx.lineCap = 'round'
  ctx.stroke()
}
function lights(ctx: Ctx, s: RidgesScene, i: number, bright: string, core: string) {
  const { ago, breath } = s.ridges[i]!
  if (ago === undefined) return
  const x = across(s, ago)
  lamp(ctx, { t: 0, open: 1, last: 1, breath }, x, crestOf(s, i)(x), clamp(s.rise * 2.4 - 1.4), bright, core)
  ctx.globalAlpha = 1
}

// Between the greeting and the lights, if there's room
function moon(ctx: Ctx, s: RidgesScene, tone: string, halo = 0) {
  const x = Math.max(s.words.right + 46, s.w * 0.55)
  if (x > s.w * edge) return
  if (halo) glow(ctx, x, s.words.bottom - 20, 90, fall('#ffe9c9', halo))
  crescent(ctx, x, s.words.bottom - 20, 14, tone)
}

function byDay(ctx: Ctx, s: RidgesScene) {
  const p = paints(s.hour)
  const first = s.ridges[0]?.y ?? s.ground
  skyOf(ctx, { w: s.w, h: s.h, words: s.words.bottom, base: s.full ? Math.max(first, s.words.bottom / 0.74) : first }, p.sky)
  const most = s.full ? 0.12 : undefined

  // The sun rises from the valley. After a long greeting it stays low, and shows half.
  const up = clamp((s.hour - sunUp) / (sunDown - sunUp), -0.1, 1.1)
  const r = 23
  const beside = Math.max(s.w * lerp(0.42, 0.56, up), s.words.right + r + 14)
  const clear = beside < s.w * edge
  const x = clear ? beside : s.w * besides
  const y = lerp(first + 24, Math.min(clear ? s.words.bottom - 14 : s.words.bottom + r, first - 8), Math.sin(Math.PI * clamp(up)) ** 0.7)
  if (s.full ? !s.sun : !clear && first - s.words.bottom < r) {
    // There's no room for a sun beside the words, or under them.
  } else if (up > -0.1 && up < 1.1) {
    glow(ctx, x, y, 150, fall(p.halo, 0.6))
    disc(ctx, x, y, r, p.disc)
  } else {
    moon(ctx, s, '#fff0d6', 0.3)
  }

  const tones = [p.ridge[3]!, mix(p.ridge[3]!, p.front[0]!, 0.55), p.front[0]!]
  s.ridges.forEach((one, i) => {
    const next = s.ridges[i + 1]?.y ?? s.ground
    const tone = under(tones[i]!, p.ground, most)
    trace(ctx, s, i)
    body(ctx, s, s.h)
    const down = ctx.createLinearGradient(0, one.y - 40, 0, Math.min(next + 20, s.ground))
    down.addColorStop(0, tone)
    down.addColorStop(1, i === s.ridges.length - 1 ? p.ground : under(mix(tone, p.haze[3]!, 0.5), p.ground, most))
    ctx.fillStyle = down
    ctx.fill()
    trace(ctx, s, i)
    ctx.strokeStyle = fade(p.rim, 0.2)
    ctx.lineWidth = 1.5
    ctx.stroke()
    since(ctx, s, i, '#ffe7bf', 2.6)
    lights(ctx, s, i, '255,217,166', '#fff0d6')
  })
  ctx.fillStyle = p.ground
  ctx.fillRect(0, s.ground, s.w, s.h - s.ground)
  grain(ctx, s.w, s.ground, 0.05)
}

function byNight(ctx: Ctx, s: RidgesScene) {
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, s.w, s.h)
  moon(ctx, s, '#c67631')
  s.ridges.forEach((_, i) => {
    trace(ctx, s, i)
    ctx.strokeStyle = '#4b2812'
    ctx.lineWidth = 1.4
    ctx.stroke()
    body(ctx, s, s.h)
    ctx.fillStyle = '#000'
    ctx.fill()
    since(ctx, s, i, '#e08a42', 2.4)
    lights(ctx, s, i, '255,180,105', '#ffb469')
  })
}

export function drawRidges(ctx: Ctx, s: RidgesScene) {
  if (s.night < 1) byDay(ctx, s)
  if (s.night >= 1) byNight(ctx, s)
  else if (s.night > 0) {
    const over = layer('night', 0, 0, s.w, s.h, ctx.getTransform().a)
    byNight(over.ctx, s)
    over.onto(ctx, s.night)
  }
  if (s.red && s.night > 0) redden(ctx, s.w, s.h, s.night)
}
