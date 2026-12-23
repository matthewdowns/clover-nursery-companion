// Bloom: a clock whose petals are the feeds. Each parent has a shape, round or pointed.
import type { Drawn } from '../../day/drawn.ts'
import { drawBloom, reach } from '../../look/bloom.ts'
import { Crowd, Glide, Moves } from '../../look/canvas.ts'
import { asleep, atHours, drawing, expecting, fading, feeding, hours as today, night, say, shapeOf, time as light, told } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import type { Paint } from '../../ui/picture.ts'
import { behind } from '../../visit.ts'
import { places } from '../../words/frame.ts'
import { Corners, Over } from './corners.tsx'
import { Dock } from './dock.tsx'
import { breathAt, breathes, floorOf, LookBack, useTodayPicture } from './picture.tsx'
import { Slot } from './slot.tsx'
import { WaitingDock } from './waiting.tsx'

const around = 11.8 // hours a petal stays

// SKETCH: a second flower beside the dial
export const beside: { place?: (dial: { x: number; y: number; size: number; top: number; dock: number }, w: number, floor: number) => { x: number; y: number; size: number }; draw?: (ctx: CanvasRenderingContext2D, page: HTMLElement, time: number) => void } = {}

// Where the dial goes. It takes the room between the top of the arch and the slot.
export function dialIn(page: HTMLElement, w: number) {
  const top = Math.round(w * 0.06)
  const { floor, beside: apart } = floorOf(page)
  const dock = apart ? floor + 40 : page.querySelector<HTMLElement>('.dock')!.offsetTop - 14
  const room = floor - top - 6
  const fits = Math.min(w / 390, room / (reach * 2 + 8))
  // The words in the dial can't grow. Where they'd be too small to read, they stand by themselves.
  const small = document.documentElement.dataset.size === 'large' && !(expecting.value && fits > 0.8)
  const size = small || fits < 0.55 ? 0 : fits
  const dial = { top, dock, size, x: w / 2, y: top + 8 * size + reach * size + (room - 2 * reach * size - 8 * size) * 0.35 }
  return beside.place ? { ...dial, ...beside.place(dial, w, floor) } : dial
}

export function bloom(canvas: HTMLCanvasElement): Paint {
  const page = canvas.parentElement!
  const words = page.querySelector<HTMLElement>('.words')!
  const moves = new Moves()
  const petals = new Crowd<Drawn['feeds'][number]>(680)
  const dots = new Crowd<Drawn['diapers'][number]>(480)
  const times = new Glide()
  const lasts = new Glide()
  const starts = new Glide()
  return (ctx, w, h, time) => {
    const [t, view] = [today.value - behind.value, atHours.value - behind.value]
    const dial = dialIn(page, w)
    page.classList.toggle('plain', !dial.size)
    words.style.setProperty('--dial', dial.size.toFixed(4))
    words.style.top = `${dial.y}px`
    words.style.left = `${dial.x}px`
    const live = <T extends { t: number }>(list: readonly T[]) => list.filter((one) => one.t <= Math.min(t, view + 0.02) && view - one.t < around)
    const feeds = live(drawing.value.feeds)
    const last = feeds.at(-1)
    petals.see(feeds, time)
    dots.see(live(drawing.value.diapers), time)
    for (const one of [times, lasts, starts]) one.begin(time)
    const breathing = !!feeding.value && breathes()
    const breath = breathing ? breathAt(time) : 0
    const all = [...petals].map(({ item, k }) => ({
      t: times.to(item.id, item.t, 0.002), shape: shapeOf(item.by), open: k(time),
      last: lasts.to(item.id, item.id === last?.id ? 1 : 0, 0.01), breath: item.id === feeding.value?.id ? breath : 0,
    }))
    drawBloom(ctx, {
      ...dial, w, h, at: view, dusk: moves.follow('dusk', light.value === 'day' ? 0 : 1, time, fading.value), night: moves.follow('night', night.value ? 1 : 0, time, fading.value),
      red: choices.value.night === 'red', bud: moves.follow('bud', expecting.value ? 1 : 0, time, 2600), knob: moves.follow('knob', expecting.value ? 0 : 1, time, 900), asleep: moves.follow('asleep', asleep.value ? 1 : 0, time, 400),
      petals: all.sort((a, b) => a.t - b.t), diapers: [...dots].map(({ item, k }) => ({ t: item.t, open: k(time) })),
      sleeps: drawing.value.sleeps.filter((one) => one.from <= t && one.to > view - 12).map((one) => [starts.to(one.id, one.from, 0.002), Math.min(one.to, t)] as const),
    })
    beside.draw?.(ctx, page, time)
    return moves.busy(time) || petals.busy(time) || dots.busy(time) || times.busy || lasts.busy || starts.busy || breathing
  }
}

export function BloomToday() {
  const canvas = useTodayPicture(bloom)
  const s = say.value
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
    <section aria-label={places.today} class="page today">
      <canvas ref={canvas} aria-hidden="true" />
      <div class="picture">
        {!expecting.value && <LookBack hours={hours} near={near} />}
        <Corners />
        <div class={`words ${s.pieces.length ? '' : 'ready'}`}>
          <h1>
            {s.lead && <span class="lead">{s.lead}</span>}{' '}
            {s.pieces.length
              ? <span class={s.time ? 'big time' : 'big'}>{s.pieces.map((one) => <span key={one.unit}><b>{one.n}</b> {one.unit} </span>)}</span>
              : <span class="big">{s.big}</span>}
          </h1>
          {s.pieces.length > 0 && <p class="detail">{s.time ? '' : s.ago ? 'ago' : s.brief ?? s.more}</p>}
          {s.more && <p class="more">{s.more}</p>}
          <Over of={told.value} />
        </div>
      </div>
      <Slot />
      {expecting.value ? <WaitingDock /> : <Dock />}
    </section>
  )
}
