// Bloom: one child's flower, with a petal for each feed, a dot for each diaper and the sleep around it
import type { Entry } from '../../core/index.ts'
import type { Drawn } from '../../day/drawn.ts'
import type { BloomScene } from '../../look/bloom.ts'
import { Crowd, Glide, Moves, type Moving } from '../../look/canvas.ts'
import { shapeOf } from '../../state.ts'
import { breathAt, breathes } from './picture.tsx'

export const around = 11.8 // hours a petal stays

interface When {
  t: number // now
  view: number // the moment in view
  asleep: Entry | undefined
  feeding: Entry | undefined
}
export type Seen = Pick<BloomScene, 'petals' | 'diapers' | 'sleeps' | 'asleep'> & { busy: Moving }

export class Flower {
  readonly #petals: Crowd<Drawn['feeds'][number]>
  readonly #dots: Crowd<Drawn['diapers'][number]>
  readonly #times = new Glide()
  readonly #lasts = new Glide()
  readonly #starts = new Glide()
  readonly #moves = new Moves()

  // At first, one petal opens so many milliseconds after another.
  constructor(apart: number) {
    this.#petals = new Crowd(680, apart)
    this.#dots = new Crowd(480, apart)
  }

  at(day: Drawn, { t, view, asleep, feeding }: When, time: number): Seen {
    const [petals, dots, times, lasts, starts] = [this.#petals, this.#dots, this.#times, this.#lasts, this.#starts]
    const live = <T extends { t: number }>(list: readonly T[]) => list.filter((one) => one.t <= Math.min(t, view + 0.02) && view - one.t < around)
    const feeds = live(day.feeds)
    const last = feeds.at(-1)
    petals.see(feeds, time)
    dots.see(live(day.diapers), time)
    for (const one of [times, lasts, starts]) one.begin(time)
    const breathing = !!feeding && breathes()
    const breath = breathing ? breathAt(time) : 0
    const all = [...petals].map(({ item, k }) => ({
      t: times.to(item.id, item.t, 0.002), shape: shapeOf(item.by), open: k(time),
      last: lasts.to(item.id, item.id === last?.id ? 1 : 0, 0.01), breath: item.id === feeding?.id ? breath : 0,
    }))
    return {
      petals: all.sort((a, b) => a.t - b.t), diapers: [...dots].map(({ item, k }) => ({ t: item.t, open: k(time) })),
      sleeps: day.sleeps.filter((one) => one.from <= t && one.to > view - 12).map((one) => [starts.to(one.id, one.from, 0.002), Math.min(one.to, t)] as const),
      asleep: this.#moves.follow('asleep', asleep ? 1 : 0, time, 400),
      busy: this.#moves.busy(time) || petals.busy(time) || dots.busy(time) || times.busy || lasts.busy || starts.busy || (breathing && 'slowly'),
    }
  }
}
