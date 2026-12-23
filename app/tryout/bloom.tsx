// Bloom: a clock whose petals are the feeds. Robin's are round and Ash's are pointed.
import { drawBloom, reach } from '../src/look/bloom.ts'
import { Crowd, Glide, Moves, still } from '../src/look/canvas.ts'
import { Dock, Slot } from './dock.tsx'
import type { Diaper, Feed } from './family.ts'
import { LookBack, usePicture, type Paint } from './picture.tsx'
import { asleep, at, feeding, log, night, now } from './state.ts'
import { numbers, roomSays, say } from './words.ts'

const around = 11.8 // hours a petal stays

// Where the dial goes. It takes the room between the top of the arch and the slot.
function dialIn(page: HTMLElement, w: number) {
  const top = Math.round(w * 0.06)
  const slot = page.querySelector<HTMLElement>('.slot')!.offsetTop
  const dock = page.querySelector<HTMLElement>('.dock')!.offsetTop - 14
  const room = slot - top - 6
  const size = Math.min(w / 390, room / (reach * 2 + 8))
  return { top, dock, size, x: w / 2, y: top + 8 * size + reach * size + (room - 2 * reach * size - 8 * size) * 0.35 }
}

function bloom(canvas: HTMLCanvasElement): Paint {
  const page = canvas.parentElement!
  const words = page.querySelector<HTMLElement>('.words')!
  const moves = new Moves()
  const petals = new Crowd<Feed>(680)
  const dots = new Crowd<Diaper>(480)
  const times = new Glide()
  const lasts = new Glide()
  const starts = new Glide()
  return (ctx, w, h, time) => {
    const [t, view] = [now.value, at.value]
    const dial = dialIn(page, w)
    words.style.setProperty('--dial', dial.size.toFixed(4))
    words.style.top = `${dial.y}px`
    const live = <T extends { t: number }>(list: readonly T[]) => list.filter((one) => one.t <= Math.min(t, view + 0.02) && view - one.t < around)
    const feeds = live(log.value.feeds)
    const last = feeds.reduce<Feed | undefined>((newest, one) => (!newest || one.t >= newest.t ? one : newest), undefined)
    petals.see(feeds, time)
    dots.see(live(log.value.diapers), time)
    for (const one of [times, lasts, starts]) one.begin(time)
    const breath = feeding.value && !still() ? 0.5 - 0.5 * Math.cos((time / 3600) * Math.PI * 2) : 0
    const all = [...petals].map(({ item, k }) => ({
      t: times.to(item.id, item.t, 0.002), shape: item.who === 'robin' ? 'round' as const : 'pointed' as const, open: k(time),
      last: lasts.to(item.id, item === last ? 1 : 0, 0.01), breath: item.id === feeding.value?.id ? breath : 0,
    }))
    drawBloom(ctx, {
      ...dial, w, h, at: view, dusk: 0, red: false, bud: 0, knob: 1, night: moves.follow('night', night.value ? 1 : 0, time, 900), asleep: moves.follow('asleep', asleep.value ? 1 : 0, time, 400),
      petals: all.sort((a, b) => a.t - b.t), diapers: [...dots].map(({ item, k }) => ({ t: item.t, open: k(time) })),
      sleeps: log.value.sleeps.filter((one) => one.from <= t && one.to > view - 12).map((one) => [starts.to(one.id, one.from, 0.002), Math.min(one.to, t)] as const),
    })
    return moves.busy(time) || petals.busy(time) || dots.busy(time) || times.busy || lasts.busy || starts.busy || (!!feeding.value && !still())
  }
}

export function BloomToday() {
  const canvas = usePicture(bloom)
  const s = say.value
  const room = roomSays.value
  const dial = () => dialIn(canvas.current!.parentElement!, canvas.current!.offsetWidth)
  const hours = (dx: number, dy: number, x: number, y: number) => {
    const one = dial()
    const [rx, ry] = [x - one.x, y - one.y]
    const r = Math.max(56, Math.hypot(rx, ry))
    return ((ry * dx - rx * dy) / (r * r) / Math.PI) * 6
  }
  const near = (x: number, y: number) => {
    const one = dial()
    const r = Math.hypot(x - one.x, y - one.y) / one.size
    if (r < 92 || r > 172) return
    const hour = (Math.atan2(y - one.y, x - one.x) / Math.PI) * 6 + 3
    const off = (t: number) => Math.abs(((((t - hour) % 12) + 18) % 12) - 6)
    const feed = log.value.feeds.filter((two) => two.t <= at.value && at.value - two.t < around).sort((a, b) => off(a.t) - off(b.t))[0]
    return feed && off(feed.t) < 0.6 ? feed.t : undefined
  }
  return (
    <main class="page today">
      <canvas ref={canvas} aria-hidden="true" />
      <div class="picture">
        <LookBack hours={hours} near={near} />
        <header><p><b>Wren</b>11 weeks</p><p><b>{room.degrees}°</b>{room.air}</p></header>
        <div class="words">
          <p class="lead">{s.lead}</p>
          <p class={s.time ? 'big time' : 'big'}>{numbers(s).map((one) => <span key={one.unit}><b>{one.n}</b>{one.unit}</span>)}</p>
          <p class="detail">{s.time ? '' : s.ago ? s.mins ? 'ago' : '' : s.more.split(',')[0]}</p>
        </div>
      </div>
      <Slot />
      <Dock />
    </main>
  )
}
