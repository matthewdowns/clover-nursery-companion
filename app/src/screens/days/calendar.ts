// Days by their number, counted from January 1, 1970, so that they can be added up, and where the hours of one of them
// fall. A day has 23 or 25 hours when the clocks change.
import type { Day, Zone } from '../../core/index.ts'
import { hourSay } from '../../words/time.ts'

export const numberOf = (date: string) => Date.parse(date) / 864e5
export const dateOf = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10)

// Months by their number, counted from January 1970, and the first day of one
export const monthOf = (n: number) => { const date = new Date(n * 864e5); return (date.getUTCFullYear() - 1970) * 12 + date.getUTCMonth() }
export const firstOf = (month: number) => Date.UTC(1970, month, 1) / 864e5

// A month in rows of a week, which starts on the day `start`: 0 is Sunday. It begins with what's left of the month before.
export function daysIn(month: number, rows: number, start: number): number[] {
  const first = firstOf(month)
  const before = (first + 4 - start) % 7 // Day 0 was a Thursday.
  return Array.from({ length: rows * 7 }, (_, i) => first - ((before + 7) % 7) + i)
}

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
