// Blocks: many days as strips under each other, with the number of the month printed over them.
import type { Ctx } from './canvas.ts'
import { fedOn, inside, type Come, type Drawing, type PlateDay } from './plate.ts'

export interface WeaveInk {
  slept: string
  fed: string
  number: string
  over: 'multiply' | 'screen' // How the number is printed: on paper it darkens, and on a dark page it lights up.
}

export interface WeaveScene {
  x: number
  y: number
  w: number
  h: number
  rows: number // how many days there's room for
  number: string
  ink: WeaveInk
  days: readonly PlateDay[]
  come: Come
}

export const numberFont = '\'Bricolage Grotesque\', \'Bricolage Grotesque Before\', system-ui, sans-serif'

export function* drawWeave(ctx: Ctx, s: WeaveScene): Drawing {
  const { x, w, ink } = s
  const row = s.h / s.rows
  const gap = row * ctx.getTransform().a > 6 ? row * 0.07 : 0 // A year of them has no room for lines in between.
  const thick = row - 2 * gap
  const bar = (from: number, to: number, top: number, least: number, corner: number) => {
    ctx.beginPath()
    ctx.roundRect(x + (from / 24) * w, top, Math.max(least, (Math.min(24, to) - from) * w / 24), thick, Math.min(thick * corner, w * 0.012))
    ctx.fill()
  }
  for (let i = 0; i < s.days.length; i++) {
    const there = s.come(i)
    if (there <= 0) continue
    const day = s.days[i]!
    const top = s.y + i * row + gap
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, top, w * there, thick)
    ctx.clip()
    ctx.translate((there - 1) * w * 0.3, 0)
    ctx.fillStyle = ink.slept
    for (const [from, to] of inside(day)) bar(from, to, top, 0, 0.24)
    ctx.fillStyle = ink.fed
    for (const { t, to } of fedOn(day)) bar(t, Math.min(to, day.until), top, w * 0.009, 0.14)
    ctx.restore()
    yield
  }

  if (!s.number) return
  ctx.save()
  ctx.font = `700 condensed 100px ${numberFont}`
  const { actualBoundingBoxAscent: up, actualBoundingBoxLeft: left, actualBoundingBoxRight: right } = ctx.measureText(s.number)
  const high = (s.h * 0.93) / up
  const wide = Math.min(high * 1.15, (w * 0.93) / (left + right))
  ctx.globalCompositeOperation = ink.over
  ctx.fillStyle = ink.number
  ctx.translate(x + w / 2 - ((right - left) / 2) * wide, s.y + s.h * 0.965)
  ctx.scale(wide, high)
  ctx.fillText(s.number, 0, 0)
  ctx.restore()
}
