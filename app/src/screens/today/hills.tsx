// Hills: the day as a landscape, with the feeds as lights on it.
import { useState } from 'preact/hooks'
import { computed } from '@preact/signals'
import { landsBefore, type Drawn } from '../../day/drawn.ts'
import { Crowd, ease, Glide, Moves } from '../../look/canvas.ts'
import { keepLand, landUntil, lerp, rolling, type Land, type Span } from '../../look/day.ts'
import { drawHills, hoursAcross, place } from '../../look/hills.ts'
import { asleep, atHours, drawing, expecting, fading, feeding, hours, line, local, night, say, told } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import type { Paint } from '../../ui/picture.ts'
import { behind } from '../../visit.ts'
import { clock } from '../../words/time.ts'
import { places } from '../../words/frame.ts'
import type { Say } from '../../words/today.ts'
import { Corners, Over } from './corners.tsx'
import { Dock } from './dock.tsx'
import { breathAt, breathes, floorOf, LookBack, useTodayPicture } from './picture.tsx'
import { empty, Slot } from './slot.tsx'
import { WaitingDock } from './waiting.tsx'

const past = computed(() => landsBefore(drawing.value, 4))
const beforeSunrise = 6.75

let risen = false

function hills(canvas: HTMLCanvasElement): Paint {
  const page = canvas.parentElement!
  const words = page.querySelector<HTMLElement>('.words')!
  const clear = () => {
    const { left, top } = canvas.getBoundingClientRect()
    return [...page.querySelectorAll('header > *, .words :is(.lead, .big, .detail)')].map((one) => {
      const box = one.getBoundingClientRect()
      return { left: box.left - left, right: box.right - left, top: box.top - top, bottom: box.bottom - top }
    })
  }
  const moves = new Moves()
  const lights = new Crowd<Drawn['feeds'][number]>(520)
  const times = new Glide()
  const lasts = new Glide()
  if (!risen && !behind.value) moves.go('rise', 0, 1, 1300, ease.out, 150)
  risen = true

  // When something is added, taken back or changed, the land flows into its new shape.
  let shown: Land = () => 0
  let was: Land | undefined
  let known: unknown
  let dreaming = false
  return (ctx, w, h, time) => {
    const { feeds: all, sleeps } = drawing.value
    const late = behind.value
    const t = hours.value - late
    const sleeping = late ? sleeps.some((one) => one.from <= t && one.to > t) : !!asleep.value
    if (known !== drawing.value || (dreaming !== sleeping && !late)) {
      if (known) {
        was = keepLand(shown, t - 30, t + 5)
        moves.go('land', 0, 1, 800, ease.both)
      }
      known = drawing.value
    }
    dreaming = sleeping
    const slept = sleeps.map((one): Span => [one.from, one.to])
    const fed = all.map((one) => one.t)
    const is = rolling(landUntil(slept, fed, t - 48, t, sleeping), slept, fed, t - 48, t)
    const k = moves.at('land', time, 1)
    const before = was
    shown = before && k < 1 ? (x) => lerp(before(x), is(x), k) : is

    const feeds = all.filter((one) => one.t <= t && one.t > t - 36)
    const last = feeds.at(-1)
    lights.see(feeds, time)
    times.begin(time)
    lasts.begin(time)
    const breathing = !!feeding.value && breathes()
    const breath = breathing ? breathAt(time) : 0
    const lit = [...lights].map(({ item, k: open }) => ({
      t: times.to(item.id, item.t, 0.002), open: ease.out(open(time)), last: lasts.to(item.id, item.id === last?.id ? 1 : 0, 0.01), breath: item.id === last?.id ? breath : 0,
    }))
    const { floor, beside } = floorOf(page)
    const base = beside ? floor - 40 : floor - 9
    // For a family that still waits, it's always just before sunrise. The sun comes up once the baby is there.
    const dawn = moves.follow('dawn', expecting.value ? 1 : 0, time, 3200)
    drawHills(ctx, {
      w, h, words: words.offsetTop + words.offsetHeight, clear, base, under: base + 26, now: t, at: atHours.value - late,
      sky: lerp((((atHours.value - late) % 24) + 24) % 24, beforeSunrise, dawn), dot: 1 - dawn,
      night: moves.follow('night', night.value ? 1 : 0, time, fading.value), red: choices.value.night === 'red', rise: moves.at('rise', time, 1), land: shown, past: past.value,
      lights: lit.sort((a, b) => a.t - b.t), labels: moves.follow('labels', empty.value ? 1 : 0, time, 220), clock: (one) => clock(line.value.utc(one), local.value),
    })
    return moves.busy(time) || lights.busy(time) || times.busy || lasts.busy || breathing
  }
}

// "1 h 15 min ago": the figures large, and always as large, so that what's under them stays where it is
let lookedBack = false
function Figures({ pieces, big, ago, time }: Say) {
  // It comes up from below when it says something else. The time that a finger moves is there at once, and so is the way back.
  const [calm] = useState(() => {
    const was = lookedBack
    lookedBack = time
    return time || was ? 'calm' : ''
  })
  return pieces.length
    ? <span class={`big ${calm}`}>{pieces.map(({ n, unit }, i) => <span key={unit}>{n}<small> {unit}{ago && i === pieces.length - 1 && ' ago'}</small> </span>)}</span>
    : <span class={`big ready ${calm}`}>{big}</span>
}

export function HillsToday() {
  const canvas = useTodayPicture(hills)
  const s = say.value
  const near = (x: number) => {
    const w = canvas.current!.offsetWidth
    const t = atHours.value + hoursAcross(x - w * place, w)
    const one = drawing.value.feeds.filter((two) => two.t <= hours.value).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]
    return one && Math.abs(one.t - t) < hoursAcross(26, w) ? one.t : undefined
  }
  return (
    <section aria-label={places.today} class="page today">
      <canvas ref={canvas} aria-hidden="true" />
      <div class="picture">
        {!expecting.value && <LookBack hours={(dx) => hoursAcross(dx, canvas.current!.offsetWidth)} near={near} />}
        <Corners />
        <div class="words">
          <h1>{s.lead && <span class="lead">{s.lead}</span>} <Figures {...s} key={s.time ? 'time' : s.lead} /></h1>
          {s.more && <p class="detail">{s.more}</p>}
          <Over of={told.value} />
        </div>
      </div>
      <Slot />
      {expecting.value ? <WaitingDock /> : <Dock />}
    </section>
  )
}
