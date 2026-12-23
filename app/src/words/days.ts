// What the page with many days says
import { civil, type Entry, type Kind, type RoomHistory } from '../core/index.ts'
import { amount, contentsWords, details, diaperWords, feedWords, lower, minutesOf, title } from './entries.ts'
import { long, longDate, longWeekday, many, month, monthDay, shortDate, shortMonth, weekday, type Local } from './time.ts'

export const pageName = 'Days'
export const [earlier, later, goToDay, search] = ['Earlier days', 'Later days', 'Go to a day', 'Search']
export const nothing = 'Nothing written'
export const notHere = 'This day isn\u2019t on this phone yet. It comes as soon as Clover is back.'
export const fetching = 'Asking Clover for this day.'
export const addTo = 'Add to this day'
export const caption = 'What was logged, and how the room was.'
export const noRoom = 'No readings of the room that day.'

// The day of the week that a calendar starts with: 0 is Sunday.
export function weekStart(language: string): number {
  const about = new Intl.Locale(language) as Intl.Locale & Record<'weekInfo', { firstDay: number } | undefined> & { getWeekInfo?: () => { firstDay: number } }
  return ((about.getWeekInfo?.() ?? about.weekInfo)?.firstDay ?? (about.region === 'US' ? 7 : 1)) % 7
}

const yearIn = (utc: number, { zone }: Local) => civil(utc, zone).year
const otherYear = (utc: number, now: number, local: Local) => yearIn(utc, local) !== yearIn(now, local)
// "December", or "December 2025" once that isn't this year. On top of the page it's "Dec 2025".
export const monthName = (utc: number, now: number, local: Local, name = month) => (otherYear(utc, now, local) ? `${name(utc, local)} ${yearIn(utc, local)}` : month(utc, local))
export const topName = (utc: number, now: number, local: Local) => monthName(utc, now, local, shortMonth)

// `ago` counts days.
export const dayName = (utc: number, ago: number, local: Local) => (ago ? ago === 1 ? 'Yesterday' : longWeekday(utc, local) : 'Today')
export const dateName = (utc: number, now: number, local: Local) => shortDate(utc, local, otherYear(utc, now, local))

const dateIn = (utc: number, { zone }: Local) => civil(utc, zone).day
// A day ends in the morning. After midnight, today still has yesterday's date, so it says until when.
export const todayName = ({ from, to }: { from: number; to: number }, now: number, local: Local) =>
  dateName(from, now, local) + (dateIn(from, local) === dateIn(now, local) ? '' : `, until ${hourName(civil(to, local.zone).hour, local.twelve)}`)
export const ridgeName = (utc: number, ago: number, local: Local) => (ago ? `${weekday(utc, local)} ${dateIn(utc, local)}` : 'Today')
export const stripName = (utc: number, local: Local): [date: string, weekday: string] => [String(dateIn(utc, local)), weekday(utc, local)]
// Where a month begins, its name says more than a 1.
export const gardenName = (utc: number, local: Local): [date: string, month: string] => (dateIn(utc, local) === 1 ? ['', shortMonth(utc, local)] : [String(dateIn(utc, local)), ''])
export const weekdayLetters = (week: number[], local: Local) => week.map((utc) => weekday(utc, local).charAt(0))

// A length of time stays on one line.
export const tied = (words: string) => words.replace(/(\d) (h|min)\b/g, '$1\u00a0$2').replace(/(\u00a0h) (?=\d)/g, '$1\u00a0')

export interface Sums { feeds: number; milk: number | undefined; mixed: boolean; diapers: number; longest: number }
export function totals({ feeds, milk, mixed, diapers, longest }: Sums, local: Local): string[] {
  return [
    feeds && many(feeds, 'feed'), milk && amount(milk, local) + (mixed ? ' by bottle' : ''), diapers && many(diapers, 'diaper'),
    longest && `longest sleep ${tied(long(longest))}`,
  ].filter((one) => typeof one === 'string')
}
// `count` is for a day without any of these.
export const dayLabel = (utc: number, ago: number, all: string[], count: number, local: Local) =>
  [ago < 2 ? `${dayName(utc, ago, local)}, ${monthDay(utc, local)}` : longDate(utc, local), ...(all.length ? all : [count === 1 ? '1 entry' : count ? `${count} entries` : nothing.toLowerCase()])].join(', ')

export function hourName(hour: number, twelve: boolean): string {
  if (!twelve) return `${String(hour).padStart(2, '0')}:00`
  return hour === 12 ? 'Noon' : `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`
}

export const lately = (minutes: number) => `Lately, about every ${tied(long(minutes))}.`

export const milkWords = (one: Entry) => (one.kind === 'bottle' || one.kind === 'tube' ? lower(contentsWords[one.d.contents ?? ''] ?? '') : '')

// One line of the day, and what stands beside it more quietly
export function inList(one: Entry, now: number, local: Local, item: { name?: string; unit?: string } = {}): [words: string, more: string] {
  const more = details(one, now, local, item.unit)
  switch (one.kind) {
    case 'breast': return [feedWords(one, now, local), '']
    case 'bottle':
    case 'tube': return [feedWords(one, now, local), milkWords(one)]
    case 'sleep': {
      const time = one.running || one.end !== undefined ? long(minutesOf(one, now)) : ''
      return [one.running ? `Asleep for ${time}` : `Slept ${time}`.trim(), one.d.place ?? '']
    }
    case 'diaper': return [diaperWords(one), more]
    case 'note': return ['', one.d.question ? title(one) : '']
    case 'first': return [title(one), '']
    default: return [title(one, item.name), more]
  }
}
// A feed that began within half an hour of the end of the one before
export const sameFeed = 'same feed'
export const byName = (one: Entry, name: string) => name && (one.kind === 'bottle' || one.kind === 'tube' || one.kind === 'medicine' ? `from ${name}` : name)

// Nothing about an entry that Clover has
export const saveWords = (save?: string) => (save === 'waiting' ? 'on this phone' : save === 'notSaved' ? 'not saved' : '')

// From the lowest to the highest reading of a day
const range = (all: readonly (number | null)[], show: (value: number) => string, unit: string) => {
  const known = all.filter((one) => one !== null)
  if (!known.length) return ''
  const [low, high] = [show(Math.min(...known)), show(Math.max(...known))]
  return `${low === high ? low : `${low} to ${high}`}\u00a0${unit}`
}
export function roomRanges({ temperatureC, co2Ppm }: RoomHistory, { units }: Local): [temperature: string, air: string] {
  const warm = units.temperature === 'F'
  return [
    range(temperatureC, (c) => String(Math.round(warm ? c * 1.8 + 32 : c)), warm ? '\u00b0F' : '\u00b0C'),
    range(co2Ppm, (ppm) => String(Math.round(ppm / 10) * 10).replace(/\B(?=\d{3}$)/, ','), 'ppm\u00a0CO\u2082'),
  ]
}

// ---- Search ----

export const findHint = 'Notes, firsts, foods, medicine'
export const findEmpty = 'Notes, firsts and visits gather here.'
export const findNothing = 'Nothing written down like that.'
export const findOffline = 'Clover is out of reach, so this may not be everything.'
export const kindChips: Partial<Record<Kind, string>> = {
  note: 'Notes', first: 'Firsts', medicine: 'Medicine', visit: 'Visits', solids: 'Foods', temperature: 'Temperature', growth: 'Growth', bath: 'Baths', tummy: 'Tummy time',
}
export const diaryDate = stripName
export const moreLike = (count: number) => `${count} more like this`
