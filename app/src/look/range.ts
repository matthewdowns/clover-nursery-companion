// Hills: many days as one range. The first one stands at the horizon and the last one in front, each with its own lights.
import { grain, type Ctx } from './canvas.ts'
import { clamp, landOf, lerp, smooth, stretches, type Land } from './day.ts'
import { crescent, disc, glow, heaven, moonAt, paints, skyOf } from './hills.ts'
import { fade, mix, ramp } from './ink.ts'
import { fedOn, type Come, type Drawing, type PlateDay } from './plate.ts'

export interface RangeScene {
  w: number
  h: number
  words: number // where the words on the sky end
  top: number // the horizon, once there are enough days to reach it
  sky: number // the hour of the sky
  night: boolean
  red: boolean // The night is red, and not amber.
  ground: string // The page around it, which goes on in the picture at night
  days: readonly PlateDay[]
  come: Come
}

// A year of months is one day in the sky: the first one is just before dawn, and the twelfth is night again.
const skies = [5.8, 6.8, 7.7, 8.7, 10, 12.5, 14.6, 16, 17.1, 17.9, 18.7, 19.8]
export const skyOver = (month: number) => (month ? skies[(month - 1) % 12]! : 17.4) // 0 is the whole first year.

// The same sky as a style. Words can stand on it before its hills are there.
export function skyBehind(month: number): string {
  const { sky, front } = paints(skyOver(month))
  return `linear-gradient(${sky[0]}, ${sky[2]} 30%, ${sky[6]} 45%, ${front[1]})`
}

// By night: the ridges, the lights with their glow, and the moon
const amber = { line: '#e08a42', dot: '#ffb469', glow: [[0, 'rgba(255,180,105,.6)'], [1, 'rgba(255,154,92,0)']], moon: '#c67631' } as const
const red = { line: '#ff0000', dot: '#ff0000', glow: [[0, 'rgba(255,0,0,.6)'], [1, 'rgba(255,0,0,0)']], moon: '#b40000' } as const
const sun = [[0, 'rgba(255,224,176,.9)'], [0.3, 'rgba(255,214,160,.38)'], [1, 'rgba(255,190,130,0)']] as const

function landIn({ sleeps, feeds, until }: PlateDay): Land {
  const land = landOf(stretches(sleeps, feeds.map(({ t }) => t), -12, 26))
  return until < 24 ? (t) => land(t) * smooth((until + 1 - t) / 2) : land
}

export function* drawRange(ctx: Ctx, s: RangeScene): Drawing {
  const { w, h, days, night } = s
  const n = days.length
  const k = w / 390
  const p = paints(s.sky)
  const dark = s.red ? red : amber
  // A few days are high hills under a wide sky. More of them stand closer, and reach back to the horizon.
  const tall = Math.min(h * 0.3 * n ** -0.37, 66 * k)
  const low = h - 14 * k
  const top = Math.max(s.top, low - n * tall * 0.95)
  const deep = n > 60 ? 1.15 : lerp(1, 1.6, clamp(n / 20))
  const base = (i: number) => top + (low - top) * ((i + 1) / n) ** deep

  const sky = { w, sky: s.sky, words: s.words - 20 * k, base: top + 138 * 0.72 * k }
  if (night) {
    ctx.fillStyle = s.ground
    ctx.fillRect(0, 0, w, h)
    const moon = moonAt(sky, 0.72 * k)
    if (moon) crescent(ctx, moon.x, moon.y, 13 * k, dark.moon)
  } else {
    skyOf(ctx, { w, h, words: s.words, base: top + (h - top) * 0.14 }, p.sky)
    heaven(ctx, sky, 0.72 * k)
  }

  const tones = [...p.ridge, p.front[0]!, mix(p.front[0]!, p.ground, 0.55)]
  const step = n > 60 ? 0.8 * k : 1.25 * k
  for (let i = 0; i < n; i++) {
    const day = days[i]!
    const there = s.come(i)
    if (there <= 0) continue
    const near = n > 1 ? i / (n - 1) : 1
    const land = landIn(day)
    const foot = base(i) + (1 - there) * tall * 1.6
    const high = lerp(0.62, 1, near) * tall * there
    const y = (t: number) => foot - land(t) * high
    const tone = ramp(tones, near)
    ctx.beginPath()
    for (let x = -step; x <= w + step; x += step) ctx.lineTo(x, y((x / w) * 24))
    ctx.strokeStyle = night ? fade(dark.line, lerp(0.22, 0.62, near)) : fade(mix(p.rim, '#fff4e2', 0.4), lerp(0.2, 0.34, near))
    ctx.lineWidth = lerp(0.8, 1.3, near) * k
    ctx.lineJoin = 'round'
    ctx.stroke()
    // The next one hides the rest, once it stands.
    const under = i < n - 1 && s.come(i + 1) >= 1 ? base(i + 1) + 2 : h + 2
    ctx.lineTo(w + step, under)
    ctx.lineTo(-step, under)
    ctx.closePath()
    const body = ctx.createLinearGradient(0, foot - high, 0, foot + (i ? base(i) - base(i - 1) : tall))
    body.addColorStop(0, tone)
    body.addColorStop(1, mix(tone, p.haze[0]!, lerp(0.4, 0.1, near)))
    ctx.fillStyle = night ? s.ground : body
    ctx.fill()

    const small = n > 60 ? 0.62 : 1
    for (const { t } of fedOn(day)) {
      const [x, up] = [(t / 24) * w, y(t) + (night ? 0 : high * 0.12)]
      ctx.globalAlpha = there * lerp(0.4, 1, near)
      glow(ctx, x, up, lerp(3.4, 8.5, near) * k * small, night ? dark.glow : sun)
      disc(ctx, x, up, lerp(0.75, 1.7, near) * k * small, night ? dark.dot : '#fff6e2')
    }
    ctx.globalAlpha = 1
    yield
  }
  if (!night) grain(ctx, w, h, 0.05)
}

// One day on its own, as a line with its lights on it
export function drawRidge(ctx: Ctx, day: PlateDay, { x, w, base, tall, foil }: { x: number; w: number; base: number; tall: number; foil: string }) {
  const land = landIn(day)
  const y = (t: number) => base - land(t) * tall
  ctx.beginPath()
  for (let at = 0; at <= w; at += 1) ctx.lineTo(x + at, y((at / w) * 24))
  ctx.strokeStyle = foil
  ctx.lineWidth = 1.6
  ctx.lineJoin = 'round'
  ctx.stroke()
  for (const { t } of fedOn(day)) disc(ctx, x + (t / 24) * w, y(t) + 12, 2.6, foil)
}
