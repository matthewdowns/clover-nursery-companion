// What's behind the words: the app's own drawings, as wide as the window, with the day that the phone shows
import type { Phone } from '../../app/demo/main.ts'
import { drawnOf, landsBefore } from '../../app/src/day/drawn.ts'
import { lineAt } from '../../app/src/day/line.ts'
import { logOf } from '../../app/src/day/log.ts'
import { drawRoom, edgesAt } from '../../app/src/look/bloom.ts'
import { ease, Moves, Painter } from '../../app/src/look/canvas.ts'
import { landUntil, rolling, type Land, type Span } from '../../app/src/look/day.ts'
import { drawHills, paints, type Light } from '../../app/src/look/hills.ts'
import { redden } from '../../app/src/look/ink.ts'

// Where the phone stands beside the words, and can be used. As in style.css
export const beside = matchMedia('(min-width: 47.5em) and (min-height: 37.5em)')

interface Day {
  t: number
  land: Land
  past: readonly Land[]
  lights: readonly Light[]
}
const none: Day = { t: 14.2, land: () => 0, past: Array(4).fill(() => 0), lights: [] }

// As the app's own Hills has it
function dayOf({ clover }: Phone): Day {
  const line = lineAt(clover.now(), clover.zone.value)
  const t = line.hours(clover.now())
  const day = drawnOf(logOf([...clover.entries.value.values()].map((one) => one.entry), 1), line)
  const slept = day.sleeps.map((one): Span => [one.from, one.to])
  const feeds = day.feeds.map((one) => one.t)
  const lights = feeds.filter((one) => one <= t && one > t - 36)
  return {
    t, past: landsBefore(day, 4), land: rolling(landUntil(slept, feeds, t - 48, t, slept.some(([, to]) => to > t)), slept, feeds, t - 48, t),
    lights: lights.map((one, i) => ({ t: one, open: 1, last: i === lights.length - 1 ? 1 : 0, breath: 0 })),
  }
}

export function picture(canvas: HTMLCanvasElement) {
  const page = document.documentElement
  const [lead, pick, phone] = ['.lead', '.pick', '.phone'].map((one) => document.querySelector(one)!) as [Element, Element, Element]
  const moves = new Moves()
  let day = none

  const painter = new Painter(canvas, (ctx, w, h, time) => {
    const { look, time: light, amber } = page.dataset
    const night = light === 'night' ? 1 : 0
    const room = { at: day.t, dusk: light === 'day' ? 0 : 1 }
    page.style.setProperty('--floor', night ? '#000' : look === 'bloom' ? edgesAt(room)[1] : look === 'hills' ? paints(day.t).ground : 'var(--page)')

    // On a large screen the drawing is larger, and not only wider.
    const zoom = Math.max(1, w / 1500)
    ctx.scale(zoom, zoom)
    ;[w, h] = [w / zoom, h / zoom]
    const top = canvas.getBoundingClientRect().top
    const [words, choices, frame] = [lead, pick, phone].map((one) => {
      const { left, right, top: from, bottom } = one.getBoundingClientRect()
      return { left: left / zoom, right: right / zoom, top: (from - top) / zoom, bottom: (bottom - top) / zoom }
    }) as [Edges, Edges, Edges]
    // The land and the desk begin above the choices, or behind the phone where that stands below them.
    const base = beside.matches ? choices.top - 26 : frame.top + (frame.bottom - frame.top) * 0.55
    if (look === 'hills') {
      drawHills(ctx, {
        w, h, base, words: beside.matches ? words.bottom : choices.bottom, now: day.t, at: day.t, land: day.land, past: day.past, lights: day.lights, rise: moves.at('rise', time, day === none ? 0 : 1),
        sky: !night ? day.t : beside.matches ? 1.4 : 12, // The moon stands beside the phone, or it isn't there.
        night, red: amber === 'red', dot: 0, labels: 0, under: 0, clock: String,
      })
    } else if (look === 'bloom') {
      const dock = base + 8
      drawRoom(ctx, { ...room, w, h, night, dock, top: h * 2 })
      // The phone stands in the arch.
      const middle = (frame.left + frame.right) / 2
      const wide = 2 * (beside.matches ? middle - words.right - 14 : Math.min(middle - 14, (frame.right - frame.left) * 0.66))
      ctx.save()
      ctx.translate(middle - wide / 2, 0)
      ctx.beginPath()
      ctx.rect(-60, 0, wide + 120, dock)
      ctx.clip()
      drawRoom(ctx, { ...room, w: wide, h, night, dock, top: frame.top - wide * 0.13 })
      ctx.restore()
      if (amber === 'red') redden(ctx, w, h, night)
    }
    return moves.busy(time)
  })
  new ResizeObserver(() => painter.draw()).observe(canvas)

  return (phone: Phone) => {
    if (day === none) moves.go('rise', 0, 1, 1300, ease.out, 150)
    day = dayOf(phone)
    painter.draw()
  }
}
interface Edges { left: number; right: number; top: number; bottom: number }
