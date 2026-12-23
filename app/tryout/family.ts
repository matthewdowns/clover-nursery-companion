// A made-up family for the try-out: one whole day and night, and the weeks before it.
import { random } from '../src/look/day.ts'

export type Who = 'robin' | 'ash'
export type How = 'left' | 'right' | 'bottle'

// `both`: they fed on both sides, and `how` is the side they're on or ended with.
export interface Feed { id: number; t: number; who: Who; how: How; mins?: number; oz?: number; both?: boolean }
export interface Sleep { id: number; from: number; to: number }
export interface Diaper { id: number; t: number; wet: boolean; dirty: boolean }
export interface Other { id: number; t: number; name: string }
export interface Log { feeds: readonly Feed[]; sleeps: readonly Sleep[]; diapers: readonly Diaper[]; others: readonly Other[] }

let ids = 0
export const nextId = () => ++ids

const nursed = (t: number, how: How, mins: number): Feed => ({ id: nextId(), t, who: 'robin', how, mins })
const bottle = (t: number, oz: number): Feed => ({ id: nextId(), t, who: 'ash', how: 'bottle', oz })
const diaper = (t: number, what = 'wet'): Diaper => ({ id: nextId(), t, wet: what !== 'dirty', dirty: what !== 'wet' })

// 22 December, and the night after it
export const opens = 5 + 20 / 60 + 12
export const sleeps: Sleep[] = ([
  [-15.9, -14.6], [-12.7, -11.1], [-9.2, -7.8], [-6.2, -5.6], [-3.4, -1.2], [-0.6, 1.95], [2.5, 4.5], [5.08, 6.5],
  [7.83, 9], [11.33, 12.83], [15.03, 16.3], [17.53, 17.97],
  [19.87, 22.17], [22.67, 24.93], [25.42, 28.35], [28.85, 30.6], [31.9, 33.2],
] as const).map(([from, to]) => ({ id: nextId(), from, to }))
export const feeds: Feed[] = [
  nursed(-14.4, 'right', 14), nursed(-13.1, 'left', 12), bottle(-10.9, 4), nursed(-9.5, 'right', 15), nursed(-7.6, 'left', 13), bottle(-5.4, 4),
  nursed(-3.9, 'right', 17), bottle(-1.1, 5), bottle(2.08, 4), nursed(4.7, 'right', 12), nursed(6.7, 'left', 16), bottle(9.12, 4), nursed(10.87, 'right', 13),
  nursed(12.97, 'left', 15), bottle(14.55, 4), nursed(16.52, 'right', 14), bottle(18.08, 4), nursed(19.47, 'left', 18),
  bottle(22.23, 5), nursed(25.03, 'right', 11), nursed(28.42, 'left', 12), nursed(30.67, 'right', 15),
]
export const diapers: Diaper[] = [
  diaper(-14.2), diaper(-12.9, 'both'), diaper(-10.7), diaper(-7.4), diaper(-5.2), diaper(-4.2), diaper(-0.9),
  diaper(2.3), diaper(4.95), diaper(6.92), diaper(9.42, 'dirty'), diaper(11.13), diaper(13.33), diaper(14.83, 'both'),
  diaper(16.87), diaper(18.37), diaper(19.6, 'dirty'), diaper(22.43), diaper(25.2), diaper(28.75), diaper(31, 'both'),
]

// Today's age in days, and the date
export const age = 78
export const born = '5 October'
const known = new Map<number, Log>()

// Any earlier day, by a seeded guess at how days go at that age. Its hours count from its own midnight.
export function pastDay(old: number): Log {
  const had = known.get(old)
  if (had) return had
  const next = random(old * 7919 + 13)
  const settled = Math.min(1, old / 80)
  const near = (a: number, b: number) => a + (b - a) * next()
  const feeds: Feed[] = []
  const sleeps: Sleep[] = []
  const diapers: Diaper[] = []
  let side: How = 'left'
  const feed = (t: number, robin: number) => {
    if (next() >= robin) return feeds.push(bottle(t, 3 + Math.round(settled * 3 + near(-1, 1)) / 2))
    side = side === 'left' ? 'right' : 'left'
    return feeds.push(nursed(t, side, Math.round(near(9, 19))))
  }
  const change = (t: number) => diapers.push(diaper(t, next() < 0.3 ? 'both' : next() < 0.12 ? 'dirty' : 'wet'))
  const sleep = (from: number, to: number) => sleeps.push({ id: nextId(), from, to })
  let t = near(0.2, 0.9)
  sleep(-1, t)
  while (t < 5.4) {
    feed(t + 0.08, 0.5)
    if (next() < 0.7) change(t + 0.35)
    const down = t + near(0.4, 0.8)
    t = Math.min(6.7, down + near(1.4, 2.3) + settled * near(0.5, 1.7))
    sleep(down, t)
  }
  while (t < 18.6) {
    feed(t + near(0.1, 0.35), 0.55)
    if (next() < 0.85) change(t + near(0.4, 0.7))
    const down = t + near(0.95, 1.2) + settled * 0.35
    const up = down + (next() < 0.4 ? near(0.5, 0.8) : near(1, 1.9))
    if (up > 19) { t = down + 0.4; break }
    sleep(down, up)
    t = up
  }
  feed(Math.max(t, 18.6) + 0.2, 0)
  const bed = near(19.5, 20.6)
  feed(bed - 0.45, 1)
  change(bed - 0.9)
  const wake = near(22.2, 23.3)
  sleep(bed, wake)
  feed(wake + 0.1, 0)
  sleep(Math.min(23.7, wake + 0.55), 25)
  const day = { feeds, sleeps, diapers, others: [] }
  known.set(old, day)
  return day
}
