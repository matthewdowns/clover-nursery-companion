// Hills: the day as a landscape, with the feeds as lights on it.
import { useState } from 'preact/hooks'
import { shelved } from '../../children.ts'
import { ease, Moves } from '../../look/canvas.ts'
import { lerp } from '../../look/day.ts'
import { beforeSunrise, drawHills, hoursAcross, place } from '../../look/hills.ts'
import { atHours, drawing, expecting, fading, hours, line, local, night, say, told } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import type { Paint } from '../../ui/picture.ts'
import { behind } from '../../visit.ts'
import { clock } from '../../words/time.ts'
import { places } from '../../words/frame.ts'
import type { Say } from '../../words/today.ts'
import { Corners, Lead, Over, Room, useTurned } from './corners.tsx'
import { Dock } from './dock.tsx'
import { floorOf, inPicture, Key, LookBack, pictureOf, turning, useTodayPicture } from './picture.tsx'
import { Shelves } from './shelves.tsx'
import { empty, Slot } from './slot.tsx'
import { between, Valley } from './valley.ts'
import { WaitingDock } from './waiting.tsx'

let risen = false

export function hills(canvas: HTMLCanvasElement): Paint {
  const page = canvas.parentElement!
  const words = page.querySelector<HTMLElement>('.words')!
  const clear = () => {
    const { left, top } = canvas.getBoundingClientRect()
    return [...page.querySelectorAll('header > *, .words :is(.lead, .big, .detail)')].flatMap((one) => {
      const lines = document.createRange()
      lines.selectNodeContents(one)
      return Array.from(lines.getClientRects(), (box) => ({ left: box.left - left, right: box.right - left, top: box.top - top, bottom: box.bottom - top }))
    })
  }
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
    const { floor, beside, within, foot } = floorOf(page)
    const under = words.offsetTop + words.offsetHeight
    // On a small phone the words take the room of the land, so there it lies lower, behind the slot.
    const base = within ? floor : beside ? floor - 40 : Math.max(floor - 9, Math.min(under + 48, foot - 32))
    // The sun comes up once the baby is there.
    const dawn = moves.follow('dawn', expecting.value ? 1 : 0, time, 3200)
    drawHills(ctx, {
      w, h, words: under, clear, base, under: base + 26, now: t, at, sky: lerp(((at % 24) + 24) % 24, beforeSunrise, dawn), dot: 1 - dawn,
      night: moves.follow('night', night.value ? 1 : 0, time, fading.value), red: choices.value.night === 'red', rise: moves.at('rise', time, 1), land: is.land, past: is.past,
      lights: is.lights, labels: moves.follow('labels', empty.value ? 1 : 0, time, 220) * (left === right ? 1 : 0), clock: (one) => clock(line.value.utc(one), local.value),
    })
    return moves.busy(time) || is.busy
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
  const { key, ...turned } = useTurned()
  const near = (x: number) => {
    const w = canvas.current!.offsetWidth
    const t = atHours.value + hoursAcross(x - w * place, w)
    const one = drawing.value.feeds.filter((two) => two.t <= hours.value).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]
    return one && Math.abs(one.t - t) < hoursAcross(26, w) ? one.t : undefined
  }
  return (
    <section aria-label={places.today} class={shelved.value ? 'page today shelved' : 'page today'}>
      <canvas ref={canvas} aria-hidden="true" />
      <div class="picture">
        {shelved.value ? <header><Room /></header> : <Corners />}
        <Key />
        <div class="words">
          <h1 key={key} {...turned}><Lead /> <Figures {...s} key={s.time ? 'time' : s.lead} /></h1>
          {!expecting.value && <p class="detail">{s.more}</p>}
          <Over of={told.value} />
        </div>
        {!expecting.value && <LookBack hours={(dx) => hoursAcross(dx, canvas.current!.offsetWidth)} near={near} />}
      </div>
      <Slot />
      {shelved.value ? <Shelves /> : expecting.value ? <WaitingDock /> : <Dock />}
    </section>
  )
}
