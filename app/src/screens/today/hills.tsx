// Hills: the day as a landscape, with the feeds as lights on it.
import { shelved } from '../../children.ts'
import { ease, Moves } from '../../look/canvas.ts'
import { lerp } from '../../look/day.ts'
import { drawHills, hoursAcross, place } from '../../look/hills.ts'
import { atHours, drawing, expecting, fading, hours, line, local, night, say, told } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import type { Paint } from '../../ui/picture.ts'
import { behind } from '../../visit.ts'
import { clock } from '../../words/time.ts'
import { places } from '../../words/frame.ts'
import { Corners, Lead, Over, Room, useTurned } from './corners.tsx'
import { Dock } from './dock.tsx'
import { floorOf, inPicture, LookBack, pictureOf, turning, useTodayPicture } from './picture.tsx'
import { Shelves } from './shelves.tsx'
import { empty, Slot } from './slot.tsx'
import { between, Valley } from './valley.ts'
import { WaitingDock } from './waiting.tsx'

const beforeSunrise = 6.75

let risen = false

export function hills(canvas: HTMLCanvasElement): Paint {
  const page = canvas.parentElement!
  const words = page.querySelector<HTMLElement>('.words')!
  const moves = new Moves()
  const valleys = new Map<number, Valley>()
  if (!risen && !behind.value) moves.go('rise', 0, 1, 1300, ease.out, 150)
  risen = true

  return (ctx, w, h, time) => {
    const late = behind.value
    const t = hours.value - late
    const at = atHours.value - late
    const seen = (nth: number) => {
      const { number, day, asleep, feeding } = pictureOf(nth)
      const valley = valleys.get(number) ?? new Valley()
      valleys.set(number, valley)
      return valley.at(day, { t, late, asleep, feeding }, time)
    }
    // Turning to another child slides the land along. The sky stays, because it's the same time for all of them.
    const stands = moves.follow('who', inPicture.value, time, turning)
    const [left, right] = [Math.floor(stands), Math.ceil(stands)]
    const is = left === right ? seen(left) : between(seen(left), seen(right), stands - left, at + hoursAcross(1 - place, 1))
    const { floor, beside } = floorOf(page)
    const base = beside ? floor - 40 : floor - 9
    // For a family that still waits, it's always just before sunrise. The sun comes up once the baby is there.
    const dawn = moves.follow('dawn', expecting.value ? 1 : 0, time, 3200)
    drawHills(ctx, {
      w, h, words: words.offsetTop + words.offsetHeight, base, under: base + 26, now: t, at, sky: lerp(((at % 24) + 24) % 24, beforeSunrise, dawn), dot: 1 - dawn,
      night: moves.follow('night', night.value ? 1 : 0, time, fading.value), red: choices.value.night === 'red', rise: moves.at('rise', time, 1), land: is.land, past: is.past,
      lights: is.lights, labels: moves.follow('labels', empty.value ? 1 : 0, time, 220) * (left === right ? 1 : 0), clock: (one) => clock(line.value.utc(one), local.value),
    })
    return moves.busy(time) || is.busy
  }
}

export function HillsToday() {
  const canvas = useTodayPicture(hills)
  const s = say.value
  const { key, ...turned } = useTurned()
  const near = (x: number) => {
    const w = canvas.current!.offsetWidth
    const t = atHours.value + hoursAcross(x - w * place, w)
    const one = drawing.value.feeds.filter((two) => two.t <= hours.value).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]
    return one && Math.abs(one.t - t) < hoursAcross(26, w) ? one.t : undefined
  }
  const long = !s.pieces.length ? 'ready' : s.big.length > 13 ? 'longer' : s.big.length > 10 ? 'long' : ''
  return (
    <section aria-label={places.today} class={shelved.value ? 'page today shelved' : 'page today'}>
      <canvas ref={canvas} aria-hidden="true" />
      <div class="picture">
        {!expecting.value && <LookBack hours={(dx) => hoursAcross(dx, canvas.current!.offsetWidth)} near={near} />}
        {shelved.value ? <header><Room /></header> : <Corners />}
        <div class="words">
          <h1 key={key} {...turned}><Lead /> <span class={`big ${long}`} key={s.time ? 'time' : s.lead}>{s.big}</span></h1>
          {s.more && <p class="detail">{s.more}</p>}
          <Over of={told.value} />
        </div>
      </div>
      <Slot />
      {shelved.value ? <Shelves /> : expecting.value ? <WaitingDock /> : <Dock />}
    </section>
  )
}
