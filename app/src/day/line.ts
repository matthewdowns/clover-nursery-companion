// Pictures use the hours of the wall clock on one long line: 0 is midnight before today, and yesterday is
// below it. When summer time comes or goes they jump as the clock on the wall does. How long something
// lasted never comes from here.
import { civil, utcOf, type Zone } from '../core/index.ts'

const DAY = 86400

export interface Line {
  midnight: number // The start of today, as if the wall clock were UTC
  hours(utc: number): number
  utc(hours: number): number
}

export function lineAt(now: number, zone: Zone): Line {
  const today = civil(now, zone)
  const midnight = Date.UTC(today.year, today.month - 1, today.day) / 1000
  return {
    midnight,
    hours: (utc) => (utc + zone.offsetAt(utc) - midnight) / 3600,
    utc: (hours) => utcOf(zone, today.year, today.month, today.day, hours * 3600),
  }
}

// Which day an hour on the line is in: 0 is today, and -1 yesterday.
export const dayOfHours = (hours: number) => Math.floor(hours / 24)
export const hourOfDay = (hours: number) => ((hours % 24) + 24) % 24

// The same day of the week and month as the wall shows, for writing a date with Intl in UTC
export const wallDate = (utc: number, zone: Zone) => new Date((utc + zone.offsetAt(utc)) * 1000)

export const daysBetween = (from: number, to: number, zone: Zone) =>
  Math.floor((to + zone.offsetAt(to)) / DAY) - Math.floor((from + zone.offsetAt(from)) / DAY)
