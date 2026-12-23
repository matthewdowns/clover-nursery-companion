// Hills: one child's land with the lights on it, and how one child's land runs into the next one's
import type { Entry } from '../../core/index.ts'
import { landsBefore, type Drawn } from '../../day/drawn.ts'
import { Crowd, ease, Glide, Moves, type Moving } from '../../look/canvas.ts'
import { keepLand, landUntil, lerp, rolling, smooth, type Land, type Span } from '../../look/day.ts'
import { hoursAcross, type Light } from '../../look/hills.ts'
import { breathAt, breathes } from './picture.tsx'

export interface Seen {
  land: Land
  past: readonly Land[]
  lights: Light[]
  busy: Moving
}

interface When {
  t: number
  late: number // hours that the picture is behind, while it catches up
  asleep: Entry | undefined
  feeding: Entry | undefined
}

export class Valley {
  readonly #lights = new Crowd<Drawn['feeds'][number]>(520)
  readonly #times = new Glide()
  readonly #lasts = new Glide()
  readonly #moves = new Moves()
  #shown: Land = () => 0
  #was: Land | undefined
  #known: Drawn | undefined
  #dreaming = false
  #past: readonly Land[] = []

  // As it was at `t`. When something is added, taken back or changed, the land flows into its new shape.
  at(day: Drawn, { t, late, asleep, feeding }: When, time: number): Seen {
    const { feeds: all, sleeps } = day
    const sleeping = late ? sleeps.some((one) => one.from <= t && one.to > t) : !!asleep
    if (this.#known !== day || (this.#dreaming !== sleeping && !late)) {
      if (this.#known) {
        this.#was = keepLand(this.#shown, t - 30, t + 5)
        this.#moves.go('land', 0, 1, 800, ease.both)
      }
      if (this.#known !== day) this.#past = landsBefore(day, 4)
      this.#known = day
    }
    this.#dreaming = sleeping
    const slept = sleeps.map((one): Span => [one.from, one.to])
    const fed = all.map((one) => one.t)
    const is = rolling(landUntil(slept, fed, t - 48, t, sleeping), slept, fed, t - 48, t)
    const k = this.#moves.at('land', time, 1)
    const before = this.#was
    this.#shown = before && k < 1 ? (x) => lerp(before(x), is(x), k) : is

    const feeds = all.filter((one) => one.t <= t && one.t > t - 36)
    const last = feeds.at(-1)
    this.#lights.see(feeds, time)
    this.#times.begin(time)
    this.#lasts.begin(time)
    const breathing = !!feeding && breathes()
    const breath = breathing ? breathAt(time) : 0
    const lights = [...this.#lights].map(({ item, k: open }) => ({
      t: this.#times.to(item.id, item.t, 0.002), open: ease.out(open(time)), last: this.#lasts.to(item.id, item.id === last?.id ? 1 : 0, 0.01), breath: item.id === last?.id ? breath : 0,
    }))
    return {
      land: this.#shown, past: this.#past, lights: lights.sort((a, b) => a.t - b.t),
      busy: this.#moves.busy(time) || this.#lights.busy(time) || this.#times.busy || this.#lasts.busy || (breathing && 'slowly'),
    }
  }
}

const screen = hoursAcross(1, 1) // as many hours as there are from one edge to the other

// The two stand side by side, one screen apart. `k` of the way from the first to the second, one becomes the other where
// the first one's right edge is.
export function between(a: Seen, b: Seen, k: number, edge: number): Seen {
  const gone = k * screen
  const joined = (one: Land, other: Land): Land => (t) => {
    const at = t + gone
    const over = smooth((at - edge + 1) / 2)
    return over === 0 ? one(at) : over === 1 ? other(at - screen) : lerp(one(at), other(at - screen), over)
  }
  return {
    land: joined(a.land, b.land), past: a.past.map((one, i) => joined(one, b.past[i] ?? one)), busy: true,
    lights: [...a.lights.map((one) => ({ ...one, t: one.t - gone })), ...b.lights.map((one) => ({ ...one, t: one.t - gone + screen }))],
  }
}
