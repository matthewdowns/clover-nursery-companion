// The log in the hours that the pictures draw
import type { Entry } from '../core/index.ts'
import { rolling, stretches, writtenLand, type Land } from '../look/day.ts'
import type { Line } from './line.ts'
import { endOf, type Log } from './log.ts'

export interface Drawn {
  feeds: { id: string; t: number; to: number; by: number | undefined }[]
  sleeps: { id: string; from: number; to: number }[]
  diapers: { id: string; t: number }[]
}

export function drawnOf(log: Log, { hours }: Pick<Line, 'hours'>): Drawn {
  // When the clocks go back in between, the end reads earlier than the start.
  const end = (one: Entry) => (one.running ? Infinity : Math.max(hours(one.at), hours(endOf(one))))
  return {
    feeds: log.feeds.map((one) => ({ id: one.id, t: hours(one.at), to: end(one), by: one.by })),
    sleeps: log.sleeps.map((one) => ({ id: one.id, from: hours(one.at), to: end(one) })),
    diapers: log.diapers.map(({ id, at }) => ({ id, t: hours(at) })),
  }
}

// The land of the days before, oldest first, each moved to the hours of today
export const landsBefore = ({ feeds, sleeps }: Drawn, days: number): Land[] =>
  Array.from({ length: days }, (_, i) => {
    const later = (days - i) * 24
    const slept = sleeps.map((one) => [one.from + later, one.to + later] as const)
    const fed = feeds.map((one) => one.t + later)
    return rolling(writtenLand(stretches(slept, fed, -30, 54), -30, 54), slept, fed, -30, 54, i * 2.7 + 1.5)
  })
