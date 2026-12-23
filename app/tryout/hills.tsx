// Hills: the day as a landscape, with the feeds as lights on it.
import { Crowd, ease, Glide, Moves, still } from '../src/look/canvas.ts'
import { awake, keepLand, landUntil, lerp, writtenLand, type Land } from '../src/look/day.ts'
import { drawHills, hoursAcross, place } from '../src/look/hills.ts'
import { Dock, Slot } from './dock.tsx'
import { age, pastDay, type Feed } from './family.ts'
import { LookBack, usePicture, type Paint } from './picture.tsx'
import { asleep, at, feeding, log, night, now, receipt } from './state.ts'
import { bigWords, clock, roomSays, say } from './words.ts'

// The same hours on the four days before, oldest first
const past = [4, 3, 2, 1].map((back) => {
  const sleeps = [-1, 0, 1].flatMap((d) => pastDay(age - back + d).sleeps.map((one) => [one.from + d * 24, one.to + d * 24] as const))
  return writtenLand(awake(sleeps, -30, 54), -30, 54)
})

let risen = false

function hills(canvas: HTMLCanvasElement): Paint {
  const page = canvas.parentElement!
  const words = page.querySelector<HTMLElement>('.words')!
  const slot = page.querySelector<HTMLElement>('.slot')!
  const moves = new Moves()
  const lights = new Crowd<Feed>(520)
  const times = new Glide()
  const lasts = new Glide()
  if (!risen) moves.go('rise', 0, 1, 1300, ease.out, 150)
  risen = true

  // When something is added, taken back or changed, the land flows into its new shape.
  let shown: Land = () => 0
  let was: Land | undefined
  let known: unknown
  let slept = false
  return (ctx, w, h, time) => {
    const [t, sleeping] = [now.value, !!asleep.value]
    if (known !== log.value || slept !== sleeping) {
      if (known) {
        was = keepLand(shown, t - 30, t + 5)
        moves.go('land', 0, 1, 800, ease.both)
      }
      known = log.value
      slept = sleeping
    }
    const is = landUntil(log.value.sleeps.map((one) => [one.from, one.to]), log.value.feeds.map((one) => one.t), t - 48, t, sleeping)
    const k = moves.at('land', time, 1)
    const before = was
    shown = before && k < 1 ? (x) => lerp(before(x), is(x), k) : is

    const feeds = log.value.feeds.filter((one) => one.t <= t)
    const last = feeds.reduce<Feed | undefined>((newest, one) => (!newest || one.t >= newest.t ? one : newest), undefined)
    lights.see(feeds, time)
    times.begin(time)
    lasts.begin(time)
    const breath = feeding.value && !still() ? 0.5 - 0.5 * Math.cos((time / 3600) * Math.PI * 2) : 0
    const all = [...lights].map(({ item, k: open }) => ({
      t: times.to(item.id, item.t, 0.002), open: ease.out(open(time)), last: lasts.to(item.id, item === last ? 1 : 0, 0.01), breath: item === last ? breath : 0,
    }))
    drawHills(ctx, {
      w, h, words: words.offsetTop + words.offsetHeight, base: slot.offsetTop - 9, under: slot.offsetTop + 17, now: t, at: at.value, sky: at.value, dot: 1, red: false,
      night: moves.follow('night', night.value ? 1 : 0, time, 900), rise: moves.at('rise', time, 1), land: shown, past,
      lights: all.sort((a, b) => a.t - b.t), labels: moves.follow('labels', receipt.value ? 0 : 1, time, 220), clock,
    })
    return moves.busy(time) || lights.busy(time) || times.busy || lasts.busy || breath > 0 || (!!feeding.value && !still())
  }
}

export function HillsToday() {
  const canvas = usePicture(hills)
  const s = say.value
  const room = roomSays.value
  const near = (x: number) => {
    const w = canvas.current!.offsetWidth
    const t = at.value + hoursAcross(x - w * place, w)
    const one = log.value.feeds.filter((two) => two.t <= now.value).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]
    return one && Math.abs(one.t - t) < hoursAcross(26, w) ? one.t : undefined
  }
  return (
    <main class="page today">
      <canvas ref={canvas} aria-hidden="true" />
      <div class="picture">
        <LookBack hours={(dx) => hoursAcross(dx, canvas.current!.offsetWidth)} near={near} />
        <header><p><b>Wren</b> 11 weeks</p><p><b>{room.degrees}°</b> {room.air}</p></header>
        <div class="words">
          <p class="lead">{s.lead}</p>
          <Big />
          <p class="detail">{s.more}</p>
        </div>
      </div>
      <Slot />
      <Dock />
    </main>
  )
}

function Big() {
  const s = say.value
  const words = bigWords(s)
  return <p class={`big ${words.length > 13 ? 'longer' : words.length > 10 ? 'long' : ''}`} key={s.time ? 'time' : s.lead}>{words}</p>
}
