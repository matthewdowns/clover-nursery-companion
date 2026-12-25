// The last day of air: an edge cut into the sheet's own paper, with the wall behind it in the light of every hour
import { room } from '../../look/bloom.ts'
import { layer, type Ctx } from '../../look/canvas.ts'
import { fade, mix, redden } from '../../look/ink.ts'
import { bandOf, heightAt, label, land, line, up, type AirScene } from './curve.ts'

type Draw = (ctx: Ctx, s: AirScene) => void

// The wall in the colours of every hour side by side. Mixing them takes far longer than drawing with them, so they're
// kept for as long as the hours stay the same.
const steps = 168
let kept: { key: string; wall: HTMLCanvasElement } | undefined
function wallOf(s: AirScene): HTMLCanvasElement {
  const key = `${s.dusk} ${s.w} ${s.hours}`
  if (kept?.key !== key) {
    const wall = Object.assign(document.createElement('canvas'), { width: steps, height: 2 })
    const on = wall.getContext('2d')!
    for (let x = 0; x < steps; x++) {
      room(s.hour(((x + 0.5) / steps) * (s.w / s.wide))).wall.forEach((one, y) => {
        on.fillStyle = s.dusk ? mix(one, ['#574644', '#463735'][y]!, 0.82) : mix(one, '#cdb49b', 0.35)
        on.fillRect(x, y, 1, 1)
      })
    }
    kept = { key, wall }
  }
  return kept.wall
}

const day: Draw = (ctx, s) => {
  const px = ctx.getTransform().a
  ctx.drawImage(wallOf(s), 0.5, 0.5, steps - 1, 1, 0, 0, s.w, s.h) // Stretched, the hours flow into each other.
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
  land(ctx, s)
  ctx.rect(-20, s.base + 6, s.w + 40, s.h)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = s.dusk ? 'rgba(255,232,216,.34)' : '#ffffff'
  line(ctx, s, 1.6)
}
// ---- Night: an ember line in the dark ----

const night: Draw = (ctx, s) => {
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, s.w, s.h)
  const [top, tall] = bandOf(s)
  ctx.fillStyle = '#190d06'
  ctx.fillRect(0, top, s.w, tall)
  ctx.save()
  ctx.shadowColor = '#e07a30'
  ctx.shadowBlur = 14 * ctx.getTransform().a
  ctx.strokeStyle = '#dd8740'
  line(ctx, s, 1.6)
  ctx.restore()
}

// Where the finger is, or now
function mark(ctx: Ctx, s: AirScene, colour: string) {
  const v = heightAt(s.curve, s.at)
  const [x, y] = [s.at * s.wide, v === null ? undefined : up(s, v)]
  ctx.fillStyle = fade(colour, 0.7)
  ctx.fillRect(x - 0.75, label, 1.5, (y ?? s.h) - label)
  if (y === undefined) return
  ctx.save()
  ctx.shadowColor = 'rgba(60,36,20,.6)'
  ctx.shadowBlur = 21
  ctx.shadowOffsetY = 6
  ctx.beginPath()
  ctx.arc(x, y, 10, 0, Math.PI * 2)
  ctx.fillStyle = colour
  ctx.fill()
  ctx.restore()
}

// While a finger reads along, only the marker moves. So everything behind it is kept.
let behind: { of: readonly unknown[]; onto: (to: Ctx) => void } | undefined
export function drawAir(ctx: Ctx, s: AirScene, at: 'day' | 'amber' | 'red') {
  const draw = at === 'day' ? day : night
  const px = ctx.getTransform().a
  const of = [draw, s.curve, s.band, s.w, s.h, s.hours, s.dusk, s.paper, px]
  ctx.save()
  if (!behind || of.some((one, i) => one !== behind!.of[i])) {
    const { ctx: on, onto } = layer('behind', 0, 0, s.w, s.h, px)
    draw(on, s)
    behind = { of, onto }
  }
  behind.onto(ctx)
  mark(ctx, s, at === 'day' ? '#fffaf4' : '#ffb469')
  if (at === 'red') redden(ctx, s.w, s.h, 1)
  ctx.restore()
}
