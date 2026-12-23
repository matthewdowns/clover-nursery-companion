// Bloom, for a helper: a clover with one leaf for each fact, coral for the feed, sage for the diaper and blue for sleep.
// A leaf is deep when its thing has just happened, and grows pale with the hours.
import { drawRoom } from '../../look/bloom.ts'
import { ease, layer, type Ctx } from '../../look/canvas.ts'
import { clamp, lerp } from '../../look/day.ts'
import { fade, mix, redden } from '../../look/ink.ts'

export interface Leaf {
  is: 'fed' | 'changed' | 'slept'
  x: number // where its tip is, and how long and at which angle it lies from there
  y: number
  long: number
  turn: number
  fresh: number // 1 right after it happened, 0 many hours later
  open: number
  breath: number
}
interface CloverScene {
  w: number
  h: number
  top: number // of the arch
  dock: number // where the clay starts
  at: number
  dusk: number
  night: number
  red: boolean
  leaves: readonly Leaf[]
}

// Pointing up from its tip at 0, 0. It's 100 long.
let path: Path2D | undefined
const leaf = () => (path ??= new Path2D('M0 0C-12-7-39-16-52-43C-63-68-51-96-29-101C-14-104-4-99 0-94C4-99 14-104 29-101C51-96 63-68 52-43C39-16 12-7 0 0Z'))

type Tones = Record<Leaf['is'], readonly [fresh: readonly [string, string], old: readonly [string, string]]>
const byDay: Tones = {
  fed: [['#ffd6ba', '#f08c5c'], ['#fdeade', '#f6c3aa']],
  changed: [['#dcebd4', '#93b888'], ['#eaf1e5', '#c3d6bb']],
  slept: [['#dde1f8', '#8f9ada'], ['#ebedf9', '#bfc6e8']],
}
const byDusk: Tones = {
  fed: [['#b5603d', '#8a4329'], ['#7d4b3a', '#64392b']],
  changed: [['#5a7a51', '#3f5a39'], ['#50614a', '#3f4d3a']],
  slept: [['#5f69ab', '#444c85'], ['#535876', '#41455f']],
}
const byNight: Tones = {
  fed: [['#40200c', '#6b3410'], ['#1f1007', '#331a0a']],
  changed: [['#40200c', '#6b3410'], ['#1f1007', '#331a0a']],
  slept: [['#40200c', '#6b3410'], ['#1f1007', '#331a0a']],
}
const stems = ['#8fae84', '#4d6646', '#3a1f0d'] as const
const casts = ['rgba(110,66,40,.34)', 'rgba(20,9,5,.55)', 'rgba(0,0,0,0)'] as const

function plant(ctx: Ctx, s: CloverScene, tones: Tones, mood: 0 | 1 | 2) {
  const px = ctx.getTransform().a
  const [first] = s.leaves
  if (!first) return
  ctx.save()
  // It stands behind the edge of the clay.
  ctx.beginPath()
  ctx.rect(0, 0, s.w, s.dock - 1)
  ctx.clip()
  ctx.lineWidth = first.long * 0.052
  ctx.strokeStyle = stems[mood]
  ctx.beginPath()
  ctx.moveTo(first.x, first.y)
  ctx.bezierCurveTo(first.x + 2, lerp(first.y, s.dock, 0.4), first.x + first.long * 0.02, lerp(first.y, s.dock, 0.7), first.x + first.long * 0.1, s.dock + 4)
  ctx.stroke()
  ctx.restore()
  for (const one of s.leaves) {
    const [now, old] = tones[one.is]
    const k = ease.open(clamp(one.open))
    const size = (one.long / 100) * lerp(0.72, 1, k)
    ctx.save()
    ctx.translate(one.x, one.y)
    ctx.rotate(one.turn)
    ctx.scale(size * lerp(0.55, 1, k), size)
    const paper = ctx.createRadialGradient(0, -58, 0, 0, -58, 60)
    paper.addColorStop(0.2, mix(old[0], now[0], one.fresh))
    paper.addColorStop(1, mix(old[1], now[1], one.fresh))
    ctx.fillStyle = paper
    ctx.shadowColor = one.breath ? fade(now[1], 0.5 + one.breath * 0.4) : casts[mood]
    ctx.shadowBlur = (one.breath ? 26 + one.breath * 20 : 20) * px
    ctx.shadowOffsetY = one.breath ? 0 : 7 * px
    ctx.fill(leaf())
    ctx.shadowColor = 'transparent'
    // The fold down its middle, as far as the words
    ctx.clip(leaf())
    for (const [x, tone, alpha] of [[-0.5, '#ffffff', mood ? 0.14 : 0.8], [0.5, now[1], 0.8]] as const) {
      const line = ctx.createLinearGradient(0, 0, 0, -100)
      for (const [at, there] of [[0, 1], [0.2, 0]] as const) line.addColorStop(at, fade(tone, alpha * there))
      ctx.strokeStyle = line
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, -100)
      ctx.stroke()
    }
    ctx.restore()
  }
}

export function drawClover(ctx: Ctx, s: CloverScene) {
  drawRoom(ctx, s)
  const px = ctx.getTransform().a
  for (const [name, tones, mood, alpha] of [['day', byDay, 0, (1 - s.night) * (1 - s.dusk)], ['dusk', byDusk, 1, (1 - s.night) * s.dusk], ['ember', byNight, 2, s.night]] as const) {
    if (alpha <= 0) continue
    if (alpha >= 1) {
      plant(ctx, s, tones, mood)
      continue
    }
    const one = layer(name, 0, 0, s.w, s.h, px)
    plant(one.ctx, s, tones, mood)
    one.onto(ctx, alpha)
  }
  if (s.red && s.night > 0) redden(ctx, s.w, s.h, s.night)
}
