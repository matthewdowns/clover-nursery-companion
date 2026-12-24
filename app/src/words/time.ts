// How times read, and how long something took. What depends on the family or the phone comes in as `local`.
import { civil, minutesBetween, type Units, type Zone } from '../core/index.ts'
import { daysBetween, wallDate } from '../day/line.ts'

const DAY = 86400

export interface Local {
  zone: Zone
  units: Units
  twelve: boolean // "3:12 pm", or "15:12"
  language: string // For the order of day and month
}

// Some looks set the numbers large and their units small.
export interface Piece {
  n: string
  unit: string
}
export const inWords = (pieces: Piece[]) => pieces.map(({ n, unit }) => (unit ? `${n} ${unit}` : n)).join(' ')

export const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

// The digits of a time that nobody has typed to its end are shown as they are. The first is an hour already, but "20" is on
// its way to 2:05 where clocks go to 12, and says nothing yet.
export const begun = (digits: string) => digits.length > 0 && digits.length < 3
export const saysNothing = (digits: string, twelve: boolean) => twelve && digits.length === 2 && Number(digits) > 12

export function clockPiece(utc: number, { zone, twelve }: Local): Piece {
  const { hour, minute } = civil(utc, zone)
  const minutes = String(minute).padStart(2, '0')
  return twelve ? { n: `${hour % 12 || 12}:${minutes}`, unit: hour < 12 ? 'am' : 'pm' } : { n: `${String(hour).padStart(2, '0')}:${minutes}`, unit: '' }
}
export const clock = (utc: number, local: Local) => clockPiece(utc, local).n
export const clockTime = (utc: number, local: Local) => inWords([clockPiece(utc, local)])
// "10 pm" and "6:30 am", from minutes after midnight
export function hourSay(minutes: number, { twelve }: Pick<Local, 'twelve'>): string {
  const [h, m] = [Math.floor(minutes / 60), String(minutes % 60).padStart(2, '0')]
  if (!twelve) return `${String(h).padStart(2, '0')}:${m}`
  if (m === '00' && h % 12 === 0) return h ? 'noon' : 'midnight'
  return `${h % 12 || 12}${m === '00' ? '' : `:${m}`}\u00a0${h < 12 ? 'am' : 'pm'}`
}
// "12:55 to 1:15 pm"
export function spanWords(at: number, end: number, local: Local): string {
  const [from, to] = [clockPiece(at, local), clockPiece(end, local)]
  return `${from.unit === to.unit ? from.n : clockTime(at, local)} to ${clockTime(end, local)}`
}

export function lengthPieces(minutes: number): Piece[] {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60]
  return [...(h ? [{ n: String(h), unit: 'h' }] : []), ...(m || !h ? [{ n: String(m), unit: 'min' }] : [])]
}
export const long = (minutes: number) => inWords(lengthPieces(minutes))
// Where a line breaks, these stay together.
export const tied = (words: string) => words.replaceAll(' ', '\u00a0')
export const ago = (minutes: number) => (minutes ? `${long(minutes)} ago` : 'Just now')

// How long ago something was, in minutes. After a day a date says more, so there's no answer.
export const since = (utc: number, now: number) => (now - utc < DAY ? minutesBetween(utc, now) : undefined)

const formats = new Map<string, Intl.DateTimeFormat>()
function written(utc: number, { zone, language }: Local, options: Intl.DateTimeFormatOptions) {
  const key = language + JSON.stringify(options)
  let format = formats.get(key)
  if (!format) formats.set(key, (format = new Intl.DateTimeFormat(/^en\b/.test(language) ? language : 'en-GB', { ...options, timeZone: 'UTC' })))
  return format.format(wallDate(utc, zone))
}
export const weekday = (utc: number, local: Local) => written(utc, local, { weekday: 'short' })
export const longWeekday = (utc: number, local: Local) => written(utc, local, { weekday: 'long' })
export const month = (utc: number, local: Local) => written(utc, local, { month: 'long' })
export const shortMonth = (utc: number, local: Local) => written(utc, local, { month: 'short' })
export const shortDate = (utc: number, local: Local, year = false) => written(utc, local, { month: 'short', day: 'numeric', ...(year && { year: 'numeric' }) })
export const monthDay = (utc: number, local: Local) => written(utc, local, { month: 'long', day: 'numeric' })
export const longDate = (utc: number, local: Local) => written(utc, local, { weekday: 'long', month: 'long', day: 'numeric' })
export const fullDate = (utc: number, local: Local) => written(utc, local, { month: 'long', day: 'numeric', year: 'numeric' })
// A day on the calendar, YYYY-MM-DD, such as a birthday
export const monthAndDay = (day: string, local: Local, month: 'long' | 'short' = 'long') =>
  written(Date.parse(day) / 1000, { ...local, zone: { offsetAt: () => 0 } }, { month, day: 'numeric' })

// "December 22"
export const dayOf = (utc: number, local: Local) => written(utc, local, { month: 'long', day: 'numeric' })

// A time today, or since this time yesterday, needs no day. Further off the day comes first, and then the date.
export function whenPiece(utc: number, now: number, local: Local): Piece {
  const { n, unit } = clockPiece(utc, local)
  const days = daysBetween(utc, now, local.zone)
  const wall = (one: number) => one + local.zone.offsetAt(one)
  // When the clocks go forward, this time yesterday is only 23 hours ago.
  if (!days || (days === 1 && Math.max(now - utc, wall(now) - wall(utc)) < DAY)) return { n, unit }
  if (Math.abs(days) < 7) return { n: `${weekday(utc, local)} ${n}`, unit }
  if (Math.abs(days) < 300) return { n: `${shortDate(utc, local)}, ${n}`, unit }
  return { n: written(utc, local, { month: 'short', day: 'numeric', year: 'numeric' }), unit: '' }
}
export const when = (utc: number, now: number, local: Local) => inWords([whenPiece(utc, now, local)])

// `born` is a date, YYYY-MM-DD. Both answers are whole ones, and below zero before that day.
export function ageAt(born: string, utc: number, { zone }: Local) {
  const [year = 0, month = 1, day = 1] = born.split('-').map(Number)
  const at = civil(utc, zone)
  const midnight = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 1000 / DAY
  return {
    days: midnight(at.year, at.month, at.day) - midnight(year, month, day),
    months: (at.year - year) * 12 + at.month - month - (at.day < day ? 1 : 0),
  }
}
function lived({ days, months }: { days: number; months: number }) {
  if (days < 0) return ''
  if (!days) return 'Born today'
  if (days < 14) return many(days, 'day')
  if (months < 3) return many(Math.floor(days / 7), 'week')
  return months < 24 ? many(months, 'month') : many(Math.floor(months / 12), 'year')
}
export const age = (born: string, utc: number, local: Local) => lived(ageAt(born, utc, local))

// For a baby born three weeks early or more, counted from the day they were due. It starts after that day, and stops
// at two years.
export function correctedAge(born: string, due: string | null, utc: number, local: Local): string {
  if (!due || (Date.parse(due) - Date.parse(born)) / 1000 / DAY < 21 || ageAt(born, utc, local).months >= 24) return ''
  const corrected = ageAt(due, utc, local)
  return corrected.days > 0 ? `(${lived(corrected)} corrected)` : ''
}
// "10 weeks (6 weeks corrected)", wherever a doctor asks for it or a size is compared
export const fullAge = ({ born, due }: { born: string; due: string | null }, utc: number, local: Local) =>
  `${age(born, utc, local)} ${correctedAge(born, due, utc, local)}`.trim()
