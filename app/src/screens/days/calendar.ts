// Days by their number, counted from January 1, 1970, so that they can be added up, and where the hours of one of them
// fall. A day has 23 or 25 hours when the clocks change.
import type { Day, Zone } from '../../core/index.ts'
import { hourSay } from '../../words/time.ts'

export const numberOf = (date: string) => Date.parse(date) / 864e5
export const dateOf = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10)

// Days stand in rows, one in each or a whole week. A week starts on the day `start`, and 0 is Sunday.
export interface Rows {
  across: 1 | 7
  start: number
}
const ahead = ({ across, start }: Rows) => (across === 7 ? 4 - start : 0) // Day 0 was a Thursday.
export const rowOf = (n: number, rows: Rows) => Math.floor((n + ahead(rows)) / rows.across)
export const daysIn = (last: number, count: number, rows: Rows) =>
  Array.from({ length: count * rows.across }, (_, i) => (last - count + 1) * rows.across - ahead(rows) + i)

// A day is drawn as 24 hours, however many it has.
export const hourOn = (day: Day, utc: number) => ((utc - day.from) / (day.to - day.from)) * 24

// The hour on the wall, with its minutes
export const clockHour = (utc: number, zone: Zone) => ((utc + zone.offsetAt(utc)) % 86400) / 3600

// Where the hours of the wall clock fall in it
export function hoursOn(day: Day, zone: Zone, twelve: boolean): (readonly [at: number, name: string])[] {
  const start = clockHour(day.from, zone)
  return [0, 6, 12, 18, 24, 30].flatMap((hour) => {
    if (hour < start) return []
    const plain = day.from + (hour - start) * 3600
    const utc = plain + zone.offsetAt(day.from) - zone.offsetAt(plain)
    return utc < day.to - 1800 ? [[hourOn(day, utc), hourSay((hour % 24) * 60, { twelve })] as const] : []
  })
}
