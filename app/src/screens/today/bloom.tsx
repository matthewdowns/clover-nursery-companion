// Bloom: a clock whose petals are the feeds. Each parent has a shape, round or pointed.
import { shelved } from '../../children.ts'
import { drawBloom, reach } from '../../look/bloom.ts'
import { Moves } from '../../look/canvas.ts'
import { atHours, drawing, expecting, fading, hours as today, night, say, time as light, told } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import type { Paint } from '../../ui/picture.ts'
import { behind } from '../../visit.ts'
import { places } from '../../words/frame.ts'
import { Corners, Lead, Over, Room, useTurned } from './corners.tsx'
import { Dock } from './dock.tsx'
import { around, Flower } from './flower.ts'
import { floorOf, inPicture, LookBack, pictureOf, turning, useTodayPicture } from './picture.tsx'
import { Shelves } from './shelves.tsx'
import { Slot } from './slot.tsx'
import { WaitingDock } from './waiting.tsx'

// Where the dial goes. It takes the room between the top of the arch and the slot.
// The arch begins low enough to leave the words in both corners alone.
let known = ''
let begins = 0
function archTop(page: HTMLElement, w: number) {
  const corners = page.querySelector<HTMLElement>('header')
  const key = `${w} ${document.documentElement.dataset.size} ${corners?.textContent}`
  if (key === known) return begins
  known = key
  const at = page.getBoundingClientRect()
  const [r, needs] = [w / 2, [w * 0.06]]
  for (const one of corners?.querySelectorAll('span') ?? []) {
    const box = one.getBoundingClientRect()
    const far = r - Math.min(box.right - at.left, at.right - box.left) - 7 // From the middle
    if (box.width && far > 0) needs.push(box.bottom - at.top - 3 + Math.sqrt(r * r - far * far) - r)
  }
  return (begins = Math.round(Math.max(...needs)))
}

function dialIn(page: HTMLElement, w: number) {
  const top = archTop(page, w)
  const { floor: ends, beside } = floorOf(page)
  // With shelves beside it, what was just written down stands at the bottom of the picture.
  const floor = beside && shelved.value ? page.querySelector<HTMLElement>('.slot')!.offsetTop : ends
  const dock = beside ? ends + 40 : page.querySelector<HTMLElement>('.dock')!.offsetTop - 14
  const room = floor - top - 6
  const fits = Math.min(w / 390, room / (reach * 2 + 8))
  // The words in the dial can't grow. Where they'd be too small to read, they stand by themselves.
  const small = document.documentElement.dataset.size === 'large' && !(expecting.value && fits > 0.8)
  if (small || fits < (shelved.value ? 0.48 : 0.55)) {
    // Then all of it is paper, with a smaller flower under the words if there's room.
    const words = page.querySelector<HTMLElement>('.words')!
    const under = words.offsetTop + words.offsetHeight
    const own = Math.min(0.54, (floor - under - 10) / (reach * 2 + 8))
    return { plain: true, top: -w, dock, size: own > 0.36 ? own : 0, x: w / 2, y: (under + floor) / 2 }
  }
  const size = fits
  return { plain: false, top, dock, size, x: w / 2, y: top + 8 * size + reach * size + (room - 2 * reach * size - 8 * size) * 0.35 }
}

export function bloom(canvas: HTMLCanvasElement): Paint {
  const page = canvas.parentElement!
  const words = page.querySelector<HTMLElement>('.words')!
  const moves = new Moves()
  const flowers = new Map<number, Flower>()
  return (ctx, w, h, time) => {
    const [t, view] = [today.value - behind.value, atHours.value - behind.value]
    const dial = dialIn(page, w)
    page.classList.toggle('plain', dial.plain)
    words.style.setProperty('--dial', dial.size.toFixed(4))
    words.style.top = `${dial.y}px`
    const seen = (nth: number) => {
      const { number, day, asleep, feeding } = pictureOf(nth)
      // By day it blooms as it opens, one petal after another. Whoever comes in later is in bloom already.
      const flower = flowers.get(number) ?? new Flower(night.value || flowers.size ? 0 : 70)
      flowers.set(number, flower)
      return flower.at(day, { t, view, asleep, feeding }, time)
    }
    const room = {
      ...dial, w, h, at: view, dusk: moves.follow('dusk', light.value === 'day' ? 0 : 1, time, fading.value), night: moves.follow('night', night.value ? 1 : 0, time, fading.value),
      red: choices.value.night === 'red', bud: moves.follow('bud', expecting.value ? 1 : 0, time, 2600), knob: moves.follow('knob', expecting.value ? 0 : 1, time, 900),
    }
    // Turning to another child brings their flower in from the side.
    const stands = moves.follow('who', inPicture.value, time, turning)
    const [left, right] = [Math.floor(stands), Math.ceil(stands)]
    const flower = (nth: number) => ({ ...room, ...seen(nth), x: dial.x + (nth - stands) * w })
    const [one, other] = [flower(left), left === right ? undefined : flower(right)]
    drawBloom(ctx, one, other)
    return moves.busy(time) || !!other || one.busy
  }
}

export function BloomToday() {
  const canvas = useTodayPicture(bloom)
  const s = say.value
  const { key, ...turned } = useTurned()
  const dial = () => dialIn(canvas.current!.parentElement!, canvas.current!.offsetWidth)
  const hours = (dx: number, dy: number, x: number, y: number) => {
    const one = dial()
    if (!one.size) return -dx / 40
    const [rx, ry] = [x - one.x, y - one.y]
    const r = Math.max(56, Math.hypot(rx, ry))
    return ((ry * dx - rx * dy) / (r * r) / Math.PI) * 6
  }
  const near = (x: number, y: number) => {
    const one = dial()
    if (!one.size) return
    const r = Math.hypot(x - one.x, y - one.y) / one.size
    if (r < 92 || r > 172) return
    const hour = (Math.atan2(y - one.y, x - one.x) / Math.PI) * 6 + 3
    const off = (t: number) => Math.abs(((((t - hour) % 12) + 18) % 12) - 6)
    const feed = drawing.value.feeds.filter((two) => two.t <= atHours.value && atHours.value - two.t < around).sort((a, b) => off(a.t) - off(b.t))[0]
    return feed && off(feed.t) < 0.6 ? feed.t : undefined
  }
  return (
    <section aria-label={places.today} class={shelved.value ? 'page today shelved' : 'page today'}>
      <canvas ref={canvas} aria-hidden="true" />
      <div class="picture">
        {!expecting.value && <LookBack hours={hours} near={near} />}
        {shelved.value ? <header><span /><Room /></header> : <Corners />}
        <div class={`words ${s.pieces.length ? '' : 'ready'}`}>
          <h1 key={key} {...turned}>
            <Lead />{' '}
            {s.pieces.length
              ? <span class={s.time ? 'big time' : 'big'}>{s.pieces.map((one) => <span key={one.unit}><b>{one.n}</b> {one.unit} </span>)}</span>
              : <span class="big">{s.big}</span>}
          </h1>
          {s.pieces.length > 0 && <p class={s.ago ? 'detail' : 'detail twice'}>{s.time ? '' : s.ago ? 'ago' : s.brief ?? s.more}</p>}
          {(s.more || s.pieces.length > 0) && <p class="more">{s.more}</p>}
          <Over of={told.value} />
        </div>
      </div>
      <Slot />
      {shelved.value ? <Shelves /> : expecting.value ? <WaitingDock /> : <Dock />}
    </section>
  )
}
