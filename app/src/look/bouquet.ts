// Bloom: many days as one bouquet, like a plate in a book about plants. The first day is in the middle. Each feed is a
// petal at its hour, once around for a day with noon on top, and sleep is the band around the heart.
import type { FamilyColour } from '../core/index.ts'
import { inkOf, type Lamp } from './bloom.ts'
import { ease, type Ctx } from './canvas.ts'
import { clamp, lerp } from './day.ts'
import { tones } from './family.ts'
import { mix, turned } from './ink.ts'
import { fedOn, inside, type Come, type Drawing, type PlateDay } from './plate.ts'

export interface BouquetScene {
  x: number
  y: number // the middle of it
  wide: number // how much room there is from side to side
  light: Lamp
  month: number // Which one it is since birth, or 0 for the whole first year
  days: readonly PlateDay[]
  come: Come
  foil?: readonly [ink: string, cloth: string] // Stamped into cloth, in one colour
}

const leaves = {
  round: 'M0-34C8-58 39-90 38-126C36-148 18-158 0-158C-18-158-36-148-38-126C-39-90-8-58 0-34Z',
  pointed: 'M0-34C8-56 38-86 36-114C34-134 14-146 0-163C-14-146-34-134-36-114C-38-86-8-56 0-34Z',
}
const veins = 'M0-50V-138M-3-56C-12-84-15-108-12-134M3-56C12-84 15-108 12-134M-5-60C-20-84-27-104-25-124M5-60C20-84 27-104 25-124'
// The flowers of each month have a colour of their own, by degrees from the coral that Today has: rose, then pink, and
// back over apricot to marigold. A year of them blooms in rings. In a family's colour they stay nearer to it, clear of the blue of sleep.
const turns = [0, -24, -46, -62, -36, -14, 6, 16, 26, 33, 23, 11]
const byMonth = (colour: FamilyColour) => (colour === 'terracotta' ? turns : turns.map((by) => by * tones[colour].months))
export const turnOf = (month: number, colour: FamilyColour) => `${month ? byMonth(colour)[(month - 1) % 12] : 0}deg` // The same for a petal beside it
const around = (t: number) => ((t - 12) / 12) * Math.PI

// Seeds in a sunflower: each a golden angle further on, so they never line up. The whole of it is moved to the middle.
function places(n: number, wide: number) {
  const all = Array.from({ length: n }, (_, i) => {
    const [r, a] = [Math.sqrt(i + 0.5), i * Math.PI * (3 - Math.sqrt(5)) - Math.PI / 2]
    return [r * Math.cos(a), r * Math.sin(a)] as const
  })
  const middle = [0, 1].map((of) => (Math.min(...all.map((one) => one[of]!)) + Math.max(...all.map((one) => one[of]!))) / 2)
  const size = n > 60 ? 2.3 : 2.75
  const far = Math.max(...all.map(([x, y]) => Math.hypot(x - middle[0]!, y - middle[1]!))) + size * 0.49
  const k = wide / 2 / far
  return { size: size * k, at: all.map(([x, y]) => [(x - middle[0]!) * k, (y - middle[1]!) * k] as const) }
}

export function* drawBouquet(ctx: Ctx, s: BouquetScene): Drawing {
  const c = inkOf(s.light)
  const { foil } = s
  const { size, at } = places(s.days.length, s.wide)
  const px = ctx.getTransform().a
  const shade = ([near, far]: readonly [string, string]) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 160)
    g.addColorStop(0.24, near)
    g.addColorStop(1, far)
    return g
  }
  const blush = (colour: string) => (s.light.night ? mix(colour, c.petal[0], 0.3) : mix(colour, '#d8486a', 0.2))
  const fine = size * px > 90 ? new Path2D(veins) : undefined
  const petal = [fine && c.blend === 'multiply' ? mix(c.petal[0], '#fff6ef', 0.4) : c.petal[0], mix(c.petal[1], c.last[1], fine ? 0.3 : 0.7)] as const
  const inks = byMonth(s.light.colour).map((by) => {
    const [near, far, vein] = [...petal, c.vein].map((one) => (s.light.night ? one : turned(one, by))) as [string, string, string]
    return { round: shade([near, far]), pointed: shade([near, blush(far)]), vein }
  })
  const inkFor = (i: number) => inks[s.month ? (s.month - 1) % 12 : Math.floor((i / s.days.length) * 12)]!
  const shapes = { round: new Path2D(leaves.round), pointed: new Path2D(leaves.pointed) }
  const on = (i: number) => {
    ctx.save()
    ctx.translate(s.x + at[i]![0], s.y + at[i]![1])
    ctx.scale(size / 324, size / 324)
  }

  for (let i = 0; i < s.days.length; i++) {
    const there = clamp(s.come(i))
    if (there <= 0) continue
    const k = ease.open(there)
    const ink = inkFor(i)
    on(i)
    for (const { t, shape } of fedOn(s.days[i]!)) {
      ctx.save()
      ctx.rotate(around(t + s.days[i]!.start))
      ctx.scale(lerp(0.4, 1, k), lerp(0.5, 1, k))
      if (foil) {
        ctx.strokeStyle = foil[0]
        ctx.lineWidth = 2.4
        ctx.fillStyle = foil[1]
        ctx.fill(shapes[shape])
        ctx.stroke(shapes[shape])
        ctx.lineWidth = 1.4
        ctx.globalAlpha = 0.7
        ctx.stroke(new Path2D(veins))
        ctx.restore()
        continue
      }
      ctx.globalCompositeOperation = c.blend
      ctx.globalAlpha = (s.light.night ? 0.66 : 0.9) * clamp(there * 1.5)
      ctx.fillStyle = ink[shape]
      ctx.fill(shapes[shape])
      if (fine) {
        ctx.globalAlpha = 0.2 * there
        ctx.strokeStyle = ink.vein
        ctx.lineWidth = 1.5
        ctx.stroke(fine)
      }
      ctx.restore()
    }
    ctx.restore()
    yield
  }

  // The hearts come last, so no petal lies on one.
  for (let i = 0; i < s.days.length; i++) {
    const there = clamp(s.come(i) * 2)
    if (there <= 0) continue
    const day = s.days[i]!
    on(i)
    ctx.scale(there, there)
    const round = (r: number, colour: string) => {
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fillStyle = colour
      ctx.fill()
    }
    if (!foil) ctx.shadowColor = c.cast
    ctx.shadowBlur = size * px * 0.015
    round(58, foil ? foil[1] : c.track)
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = foil ? foil[0] : c.sleep
    ctx.lineWidth = 19
    for (const [from, to] of inside(day)) {
      ctx.beginPath()
      ctx.arc(0, 0, 48.5, around(from + day.start) - Math.PI / 2, around(to + day.start) - Math.PI / 2)
      ctx.stroke()
    }
    if (!foil) round(39, c.face[0])
    ctx.restore()
    if (i % 8 === 7) yield
  }
}
