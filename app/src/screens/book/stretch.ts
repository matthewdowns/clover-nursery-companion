// What was logged in a stretch of days, as far as the pictures and the joyful sentence need it
import type { Day, Entry, Zone } from '../../core/index.ts'
import { drawnOf } from '../../day/drawn.ts'
import { isDaily, logOf } from '../../day/log.ts'
import type { PlateDay } from '../../look/plate.ts'
import type { Span } from '../../look/day.ts'
import { clockHour, hourOn } from '../days/calendar.ts'

const [HOUR, DAY] = [3600, 86400]

export type Numbered = PlateDay & { n: number }

export interface Stretch {
  days: readonly Numbered[] // Oldest first. A day with nothing on it isn't here, so nothing in the Book looks like a gap.
  glad: Record<string, number> // How many baths there were, as 'bath', and how often each of the family's own things was logged, by its ID
  all: boolean // False if Clover has more of it, and can't be asked right now
}

export interface Days { from: number; to: number } // By their numbers, and without the last one

export interface Whose {
  child: number
  now: number
  zone: Zone
  dayOf: (n: number) => Day
  shapeOf: (by: number | undefined) => PlateDay['feeds'][number]['shape']
}

// What the pictures of these days need: a sleep may have begun the evening before, and a feed may end after it.
export const around = ({ from, to }: Days, { dayOf }: Pick<Whose, 'dayOf'>) => [dayOf(from).from - DAY, dayOf(to).from + 4 * HOUR] as const

function plateDay(day: Day, near: readonly Entry[], { child, now, zone, shapeOf }: Whose): PlateDay | undefined {
  const log = logOf(near.filter((one) => one.at >= day.from - DAY && one.at < day.to + 4 * HOUR), child)
  const its = (one: Entry) => one.at >= day.from && one.at < day.to
  if (!log.feeds.some(its) && !log.sleeps.some(its)) return undefined
  const until = Math.min(24, hourOn(day, now))
  const { feeds, sleeps } = drawnOf(log, { hours: (utc) => hourOn(day, utc) })
  return {
    start: clockHour(day.from, zone), until,
    feeds: feeds.map(({ t, to, by }) => ({ t, to: Math.min(to, until), shape: shapeOf(by) })),
    sleeps: sleeps.map(({ from, to }): Span => [from, to === Infinity ? until : to]),
  }
}

// What the page of a month may count
const joyful = (one: Entry) => (one.kind === 'bath' ? one.kind : one.kind === 'custom' ? one.d.what : undefined)

// The entries are newest first.
export function stretchOf(entries: readonly Entry[], { from, to }: Days, whose: Whose): Omit<Stretch, 'all'> {
  const log = entries.filter((one) => isDaily(one, whose.child))
  const days: Numbered[] = []
  // Each day looks only at what's near it.
  let low = log.length
  for (let n = from; n < to; n++) {
    const day = whose.dayOf(n)
    while (low > 0 && log[low - 1]!.at < day.from - DAY) low--
    let high = low
    while (high > 0 && log[high - 1]!.at < day.to + 4 * HOUR) high--
    const one = plateDay(day, log.slice(high, low), whose)
    if (one) days.push({ ...one, n })
  }
  const glad: Stretch['glad'] = {}
  const [first, last] = [whose.dayOf(from).from, whose.dayOf(to).from]
  for (const one of log) {
    const what = joyful(one)
    if (what && one.at >= first && one.at < last) glad[what] = (glad[what] ?? 0) + 1
  }
  return { days, glad }
}
