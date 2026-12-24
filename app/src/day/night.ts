// When the app goes dark. What that looks like is up to the looks.
import { civil, utcOf, type Now, type Settings, type Zone } from '../core/index.ts'

export type Quiet = Pick<Settings, 'quietStartMinute' | 'quietEndMinute'>

const minuteOf = (utc: number, zone: Zone) => {
  const { hour, minute } = civil(utc, zone)
  return hour * 60 + minute
}
// They may go past midnight. The same minute twice means there are none.
const within = (minute: number, from: number, to: number) => (from < to ? minute >= from && minute < to : from > to && (minute >= from || minute < to))

export const isQuiet = (utc: number, zone: Zone, quiet: Quiet) => within(minuteOf(utc, zone), quiet.quietStartMinute, quiet.quietEndMinute)

// Night is quiet hours in a dark room. Clover knows when the room is dark, and `old` is how many seconds ago it
// said so. Without a light sensor, or without Clover, the hours are enough.
export function isNight(utc: number, zone: Zone, quiet: Quiet, heard: Now | null, old: number): boolean {
  if (!isQuiet(utc, zone, quiet)) return false
  const lux = heard?.room?.lux
  const seen = lux?.quality === 'good' && old + (lux.age ?? 0) < 300
  return !seen || heard?.night.why === 'dark_room'
}

// From two hours before quiet hours until they end
export function isEvening(utc: number, zone: Zone, quiet: Quiet): boolean {
  const { quietStartMinute: from, quietEndMinute: to } = quiet
  return from !== to && (isQuiet(utc, zone, quiet) || within(minuteOf(utc, zone), (from + 1320) % 1440, from))
}

// When quiet hours next start or end. A choice made by hand holds until then.
export function nextTurn(utc: number, zone: Zone, quiet: Quiet): number {
  const { year, month, day } = civil(utc, zone)
  const turns = [0, 1].flatMap((later) => [quiet.quietStartMinute, quiet.quietEndMinute].map((minute) => utcOf(zone, year, month, day + later, minute * 60)))
  return Math.min(...turns.filter((one) => one > utc))
}
