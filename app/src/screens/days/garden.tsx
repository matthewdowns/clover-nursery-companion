// Each day is a small flower in a calendar, with its date in the middle. They open one after another.
import { ease, Moves } from '../../look/canvas.ts'
import { clamp, type Span } from '../../look/day.ts'
import { drawFlower, type SmallFlower } from '../../look/bloom.ts'
import { family, local, night, shapeOf, time as light } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { usePicture, type Paint } from '../../ui/picture.ts'
import { gardenName, weekdayLetters } from '../../words/days.ts'
import { clockHour } from './calendar.ts'
import { until } from './day.ts'
import { dayOf, daysOn, first, isOn, logOn, picked, rows, today } from './model.ts'
import { DayButton, page, Pages, resting } from './pages.tsx'

const isDay = (n: number, page: number) => n >= first.value && n <= today.value && isOn(n, page)
const lightNow = (moves: Moves, time: number) => ({
  dusk: moves.follow('dusk', light.value === 'day' ? 0 : 1, time, 900), night: moves.follow('night', night.value ? 1 : 0, time, 900), red: choices.value.night === 'red', colour: family.value.colour,
})

// By the clock on the wall, so that noon is always at the top
function flowerOf(n: number): Pick<SmallFlower, 'petals' | 'sleeps'> {
  const { day, drawn, log } = logOn(n)
  const { zone } = local.value
  const start = clockHour(day.from, zone)
  return {
    petals: log.feeds.map((one) => ({ t: clockHour(one.at, zone), shape: shapeOf(one.by) })),
    sleeps: drawn.sleeps.map((one): Span => [start + clamp(one.from, 0, 24), start + clamp(one.to, 0, until(n))]),
  }
}

const garden = (which: number) => (): Paint => {
  const moves = new Moves()
  let open = night.value // Nothing moves by itself at night.
  return (ctx, w, h, time) => {
    if (!open && which === page.value && resting.value) {
      open = true
      moves.go('open', 0, 1, 1500, ease.out, 80)
    }
    const [wide, high] = [(w - 12) / 7, h / rows]
    const lit = lightNow(moves, time)
    const days = daysOn(which)
    const order = days.map((n, i) => [n, i] as const).sort(([a], [b]) => Number(a === picked.value) - Number(b === picked.value))
    for (const [n, i] of order) {
      if (!isDay(n, which)) continue
      const strong = moves.follow(`on ${n}`, n === picked.value ? 1 : 0, time, 260)
      drawFlower(ctx, {
        x: 6 + ((i % 7) + 0.5) * wide, y: (Math.floor(i / 7) + 0.5) * high, size: Math.min(wide, high) * (1 + 0.14 * strong), strong,
        open: open ? clamp(moves.at('open', time, 1) * 2 - i / days.length) : 0, ...flowerOf(n),
      }, lit)
    }
    return moves.busy(time)
  }
}

function Leaf({ which, choose }: { which: number; choose: (n: number) => void }) {
  const canvas = usePicture(garden(which), { watch: () => [picked.value, page.value, resting.value, first.value, logOn(today.value)] })
  return (
    <>
      <canvas ref={canvas} aria-hidden="true" />
      {daysOn(which).map((n) => (isDay(n, which)
        ? <DayButton key={n} n={n} choose={choose}>{gardenName(dayOf(n).from, local.value)}</DayButton>
        : <span key={n} class="none" aria-hidden="true">{isOn(n, which) && gardenName(dayOf(n).from, local.value)}</span>))}
    </>
  )
}

export const Garden = ({ choose }: { choose: (n: number) => void }) => (
  <>
    <p class="weekdays" aria-hidden="true">{weekdayLetters(daysOn(0).slice(0, 7).map((n) => dayOf(n).from), local.value).map((name, i) => <span key={i}>{name}</span>)}</p>
    <Pages>{(which) => <Leaf which={which} choose={choose} />}</Pages>
  </>
)
