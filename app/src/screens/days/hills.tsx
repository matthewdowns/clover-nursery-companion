// Hills: each day is a ridge, the oldest far away and today in front. Turning the page walks back through them.
import { ease, Moves } from '../../look/canvas.ts'
import { drawWeek, type Ridge } from '../../look/hills.ts'
import { hours, local, night } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { usePicture, type Paint } from '../../ui/picture.ts'
import { ridgeName } from '../../words/days.ts'
import { hoursOn } from './calendar.ts'
import { until } from './day.ts'
import { ahead, dayOf, first, landOn, logOn, picked, rows, today } from './model.ts'
import { DayButton, flow, Pages, resting } from './pages.tsx'

function ridge(ago: number, on: (n: number) => number): Ridge | undefined {
  const n = today.value - ago
  if (ago < 0 || n < first.value) return undefined
  const { day, drawn } = logOn(n)
  return { name: ridgeName(day.from, ago, ahead.value, local.value), land: landOn(n), lights: drawn.feeds.map((one) => one.t), until: until(n), on: on(n) }
}

function ridges(canvas: HTMLCanvasElement): Paint {
  const box = canvas.parentElement!.querySelector<HTMLElement>('.pages')!
  const words = [...canvas.parentElement!.querySelectorAll<HTMLElement>(':scope > :is(header, .ofwhom, .means)')].at(-1)!
  const moves = new Moves()
  if (!night.value) moves.go('rise', 0, 1, 1200, ease.out, 60)
  return (ctx, w, h, time) => {
    const gap = box.offsetHeight / rows.value
    const foot = (el: HTMLElement) => el.offsetTop + el.offsetHeight - canvas.offsetTop // The sky begins behind the phone's own signs.
    // While the page turns, no day has the light.
    const on = (n: number) => moves.follow(`on ${n}`, n === picked.value && resting.value ? 1 : 0, time, 240)
    drawWeek(ctx, {
      w, h, gap, words: foot(words), ground: foot(box) - gap * 0.15, letters: parseFloat(getComputedStyle(box).fontSize),
      sky: ((hours.value % 24) + 24) % 24, night: moves.follow('night', night.value ? 1 : 0, time, 900), red: choices.value.night === 'red',
      rise: moves.at('rise', time, 1), count: rows.value, away: flow.value * rows.value, ridge: (ago) => ridge(ago, on),
      hours: hoursOn(dayOf(picked.value), local.value.zone, local.value.twelve),
    })
    return moves.busy(time)
  }
}

export function HillsDays() {
  const canvas = usePicture(ridges, { watch: () => [flow.value, picked.value, rows.value, logOn(today.value), until(today.value), local.value], beside: '.pages, header' })
  return (
    <>
      <canvas ref={canvas} aria-hidden="true" />
      <Pages>{(days) => days.map((n) => (n < first.value ? <i key={n} /> : <DayButton key={n} n={n}><span data-words={ridgeName(dayOf(n).from, today.value - n, ahead.value, local.value)} /></DayButton>))}</Pages>
    </>
  )
}
