// The last day of air, as each look draws it: a land under the sky of every hour, an edge cut into the sheet's own
// paper, or flat blocks. The numbers and their places are the same in all three.
import { room } from '../../look/bloom.ts'
import { grain, layer, type Ctx } from '../../look/canvas.ts'
import { lerp, random, smooth } from '../../look/day.ts'
import { disc, paints } from '../../look/hills.ts'
import { fade, mix, redden } from '../../look/ink.ts'
import { bandOf, heightAt, label, land, line, up, type AirScene } from './curve.ts'
import type { LookName } from '../../ui/choices.ts'
import type { Row } from './sums.ts'

type Draw = (ctx: Ctx, s: AirScene) => void

// The colours of every hour side by side, for each part of a picture. Mixing them takes far longer than drawing with
// them, so they're kept for as long as the hours stay the same.
const steps = 168
let kept: { key: string; all: Record<string, HTMLCanvasElement> } | undefined
function strips<T extends string>(name: string, s: AirScene, make: (hour: number) => Record<T, readonly string[]>): Record<T, HTMLCanvasElement> {
  const key = `${name} ${s.w} ${s.hours}`
  if (kept?.key !== key) {
    const columns = Array.from({ length: steps }, (_, i) => make(s.hour(((i + 0.5) / steps) * (s.w / s.wide))))
    kept = { key, all: Object.fromEntries((Object.keys(columns[0]!) as T[]).map((part) => {
      const strip = document.createElement('canvas')
      strip.width = steps
      strip.height = columns[0]![part].length
      const on = strip.getContext('2d')!
      columns.forEach((column, x) => column[part].forEach((colour, y) => {
        on.fillStyle = colour
        on.fillRect(x, y, 1, 1)
      }))
      return [part, strip]
    })) }
  }
  return kept.all as Record<T, HTMLCanvasElement>
}
// Stretched, they flow into each other.
function stretch(ctx: Ctx, s: AirScene, strip: HTMLCanvasElement, top: number, bottom: number) {
  ctx.drawImage(strip, 0.5, 0.5, steps - 1, Math.max(0.01, strip.height - 1), 0, top, s.w, bottom - top)
}

// ---- Hills ----

const stars = (() => {
  const next = random(41)
  return Array.from({ length: 64 }, () => ({ x: next(), y: next() ** 1.4, r: 0.45 + next() * 0.6, a: 0.3 + next() * 0.6 }))
})()
const dark = (hour: number) => (hour > 12 ? smooth((hour - 18.6) / 1.4) : 1 - smooth((hour - 4.8) / 1.4))

const country = (hour: number) => {
  const { sky, haze, ridge, front, rim } = paints(hour)
  const edge = mix(rim, '#fff4e2', 0.5)
  return {
    sky, haze: [sky[6]!, haze[0]!, haze[3]!], before: [ridge[1]!, haze[1]!], before1: [ridge[2]!, haze[2]!], before2: [ridge[3]!, haze[3]!],
    land: [mix(ridge[3]!, front[0]!, 0.4), front[0]!, front[1]!], ground: [front[1]!, front[1]!], edge: [edge, edge],
  }
}

const hills: Draw = (ctx, s) => {
  const known = s.curve.filter((v) => v !== null)
  const horizon = up(s, known.reduce((a, b) => a + b, 0) / (known.length || 1)) + 16
  const { sky, haze, before, before1, before2, land: near, ground, edge } = strips('hills', s, country)
  stretch(ctx, s, sky, -20, horizon)
  stretch(ctx, s, haze, horizon - 0.5, s.h)
  for (const one of stars) {
    ctx.globalAlpha = one.a * dark(s.hour(one.x))
    if (ctx.globalAlpha > 0.02) disc(ctx, one.x * s.w, 6 + one.y * (horizon - 44), one.r, '#fff')
  }
  ctx.globalAlpha = 1
  const px = ctx.getTransform().a
  // The colours of the hours show only where something is drawn.
  const through = (strip: HTMLCanvasElement, top: number, draw: (ctx: Ctx) => void) => {
    const one = layer('air', 0, 0, s.w, s.h, px)
    draw(one.ctx)
    one.ctx.globalCompositeOperation = 'source-in'
    stretch(one.ctx, s, strip, top, s.h)
    one.onto(ctx)
  }
  const fill = (curve: Row) => (on: Ctx) => { land(on, s, curve); on.fill() }
  s.before.forEach((curve, i) => through([before, before1, before2][i]!, s.top, fill(curve)))
  through(near, s.top, fill(s.curve))
  through(ground, s.base, (on) => on.fillRect(0, s.base + 6, s.w, s.h)) // The hours stand on it, also below a gap.
  through(edge, 0, (on) => line(on, s, s.curve, 2.2))
  const [top, tall] = bandOf(s)
  ctx.fillStyle = 'rgba(255,248,236,.1)'
  ctx.fillRect(0, top, s.w, tall)
  grain(ctx, s.w, s.h, 0.05)
}

// ---- Bloom ----

const bloom: Draw = (ctx, s) => {
  const px = ctx.getTransform().a
  const { wall } = strips(`bloom ${s.dusk}`, s, (hour) => ({ wall: room(hour).wall.map((one, i) => (s.dusk ? mix(one, ['#574644', '#463735'][i]!, 0.82) : mix(one, '#cdb49b', 0.35))) }))
  stretch(ctx, s, wall, 0, s.h)
  const [top, tall] = bandOf(s)
  ctx.fillStyle = s.dusk ? 'rgba(255,226,206,.12)' : 'rgba(255,252,246,.36)'
  ctx.fillRect(0, top, s.w, tall)
  // The sheet's upper edge throws a shadow into the cut.
  const above = ctx.createLinearGradient(0, 0, 0, 16)
  above.addColorStop(0, `rgba(70,40,24,${s.dusk ? 0.5 : 0.34})`)
  above.addColorStop(0.35, `rgba(70,40,24,${s.dusk ? 0.2 : 0.12})`)
  above.addColorStop(1, 'rgba(70,40,24,0)')
  ctx.fillStyle = above
  ctx.fillRect(0, 0, s.w, 16)
  ctx.save()
  ctx.shadowColor = `rgba(70,38,22,${s.dusk ? 0.7 : 0.42})`
  ctx.shadowBlur = 11 * px
  ctx.shadowOffsetY = -1.5 * px
  ctx.fillStyle = s.paper
  land(ctx, s, s.curve)
  ctx.rect(-20, s.base + 6, s.w + 40, s.h)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = s.dusk ? 'rgba(255,232,216,.34)' : '#ffffff'
  line(ctx, s, s.curve, 1.6)
}
// ---- Blocks ----

const flat = {
  day: { panel: '#ffd970', band: 'rgba(80,50,0,.11)', ink: '#1f1410' },
  dusk: { panel: '#6a4e10', band: 'rgba(255,234,180,.13)', ink: '#ffeab4' },
  night: { panel: '#1b0f07', band: '#2d190c', ink: '#d6863f' },
}
const blocksIn = (time?: 'night'): Draw => (ctx, s) => {
  const { panel, band, ink } = flat[time ?? (s.dusk ? 'dusk' : 'day')]
  ctx.beginPath()
  ctx.roundRect(5, 0, s.w - 10, s.h, 24)
  ctx.clip() // A red night would fill the corners too.
  ctx.fillStyle = panel
  ctx.fillRect(0, 0, s.w, s.h)
  const [top, tall] = bandOf(s)
  ctx.fillStyle = band
  ctx.fillRect(0, top, s.w, tall)
  const left = 12
  const pitch = (s.wide - left) / s.parts.length
  const near = Math.min(s.parts.length - 1, Math.floor(s.at * s.parts.length))
  ctx.fillStyle = ink
  s.parts.forEach((one, i) => {
    if (!one) return
    const [high, low] = [up(s, one[1]), up(s, one[0])]
    const long = Math.max(pitch - 2, low - high)
    ctx.globalAlpha = i === near ? 1 : lerp(1, 0.36, s.reads)
    ctx.beginPath()
    ctx.roundRect(left + i * pitch + 1, (high + low) / 2 - long / 2, pitch - 2, long, 3.5)
    ctx.fill()
  })
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.roundRect(left + s.at * (s.wide - left) - 2, label, 4, s.h - label - 34, 2)
  ctx.fill()
}

// ---- Night: an ember line in the dark ----

const night = (soft: boolean): Draw => (ctx, s) => {
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, s.w, s.h)
  const [top, tall] = bandOf(s)
  ctx.fillStyle = '#190d06'
  ctx.fillRect(0, top, s.w, tall)
  ctx.save()
  s.before.forEach((curve, i) => {
    ctx.strokeStyle = fade('#8a4a1c', soft ? 0 : 0.2 + i * 0.12)
    line(ctx, s, curve, 1.2)
  })
  ctx.shadowColor = '#e07a30'
  ctx.shadowBlur = soft ? 14 * ctx.getTransform().a : 0
  ctx.strokeStyle = '#dd8740'
  line(ctx, s, s.curve, soft ? 1.6 : 2.2)
  ctx.restore()
}

// Where the finger is, or now
const mark = (colour: string, size: number): Draw => (ctx, s) => {
  const v = heightAt(s.curve, s.at)
  const [x, y] = [s.at * s.wide, v === null ? undefined : up(s, v)]
  ctx.fillStyle = fade(colour, 0.7)
  ctx.fillRect(x - 0.75, label, 1.5, (y ?? s.h) - label)
  if (y === undefined) return
  ctx.save()
  ctx.shadowColor = 'rgba(60,36,20,.6)'
  ctx.shadowBlur = size > 6 ? 21 : 0
  ctx.shadowOffsetY = 6
  disc(ctx, x, y, size, colour)
  ctx.restore()
}

const looks: Record<LookName, readonly [day: readonly [Draw, Draw?], night: readonly [Draw, Draw?]]> = {
  hills: [[hills, mark('#ffffff', 6)], [night(false), mark('#ef9a50', 6)]],
  bloom: [[bloom, mark('#fffaf4', 10)], [night(true), mark('#ffb469', 10)]],
  blocks: [[blocksIn()], [blocksIn('night')]],
}

// While a finger reads along, only the marker moves. So everything behind it is kept.
let behind: { of: readonly unknown[]; onto: (to: Ctx) => void } | undefined
export function drawAir(ctx: Ctx, look: LookName, s: AirScene, night: 'no' | 'amber' | 'red') {
  const [draw, marker] = looks[look][night === 'no' ? 0 : 1]
  ctx.save()
  if (!marker) draw(ctx, s)
  else {
    const px = ctx.getTransform().a
    const of = [draw, s.curve, s.band, s.w, s.h, s.hours, s.dusk, s.paper, px]
    if (!behind || of.some((one, i) => one !== behind!.of[i])) {
      const { ctx: on, onto } = layer('behind', 0, 0, s.w, s.h, px)
      draw(on, s)
      behind = { of, onto }
    }
    behind.onto(ctx)
    marker(ctx, s)
  }
  if (night === 'red') redden(ctx, s.w, s.h, 1)
  ctx.restore()
}
