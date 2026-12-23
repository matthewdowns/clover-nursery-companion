// One day, week or year of air as a line across a picture: what's in the picture, and the lines and fills that every look draws it with
import type { Ctx } from '../../look/canvas.ts'
import { lerp } from '../../look/day.ts'
import type { Band } from '../../words/room.ts'
import type { Row } from './sums.ts'

export interface AirScene {
  w: number
  h: number
  wide: number // Now stands here. What's right of it isn't known yet.
  top: number // Where the highest value stands, and the lowest
  base: number
  curve: Row // Heights from 0 to 1, evenly up to now. Null is a gap.
  parts: readonly (Band | null)[] // The lowest and the highest of each hour
  before: readonly Row[] // The days before at the same hours, the oldest first
  band: Band
  at: number // The marker, from 0 to 1
  reads: number // 1 while a finger reads along
  hour: (k: number) => number // The hour of the day at any place from 0 to 1
  hours: string // Differs whenever `hour` does
  paper: string
  dusk: boolean
}

type Point = [x: number, y: number]

export const label = 32 // The time stands above the marker.
export const up = (s: AirScene, v: number) => lerp(s.base, s.top, v)
export const bandOf = (s: AirScene): [top: number, tall: number] => [up(s, s.band[1]), up(s, s.band[0]) - up(s, s.band[1])]

// How high the curve is at any place, from 0 to 1. Null in a gap.
export function heightAt(curve: Row, k: number): number | null {
  const x = Math.min(curve.length - 1, Math.max(0, k * curve.length - 0.5))
  const i = Math.round(x)
  const here = curve[i] ?? null
  return here === null ? null : lerp(here, curve[i + Math.sign(x - i)] ?? here, Math.abs(x - i))
}

// Each unbroken piece of a curve. The first starts at the edge, and the last goes on to the other one.
function pieces(s: AirScene, curve: Row): Point[][] {
  const step = s.wide / curve.length
  const out: Point[][] = []
  let last: Point[] | undefined
  curve.forEach((v, i) => {
    if (v === null) return void (last = undefined)
    const y = up(s, v)
    if (!last) out.push((last = [[i * step, y]]))
    last.push([(i + 0.5) * step, y])
    if (i === curve.length - 1) last.push([s.w + 2, y])
    else if (curve[i + 1] === null) last.push([(i + 1) * step, y])
  })
  return out
}
function trace(ctx: Ctx, points: readonly Point[]) {
  ctx.moveTo(...points[0]!)
  points.slice(1).forEach(([x, y], i) => {
    const [px, py] = points[i]!
    ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2)
  })
  ctx.lineTo(...points.at(-1)!)
}
export function land(ctx: Ctx, s: AirScene, curve: Row) {
  ctx.beginPath()
  for (const points of pieces(s, curve)) {
    trace(ctx, points)
    ctx.lineTo(points.at(-1)![0], s.h + 2)
    ctx.lineTo(points[0]![0], s.h + 2)
    ctx.closePath()
  }
}
export function line(ctx: Ctx, s: AirScene, curve: Row, wide: number) {
  ctx.beginPath()
  for (const points of pieces(s, curve)) trace(ctx, points)
  ctx.lineWidth = wide
  ctx.lineJoin = 'round'
  ctx.stroke()
}

export function dot(ctx: Ctx, x: number, y: number, r: number, colour: string) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = colour
  ctx.fill()
}
