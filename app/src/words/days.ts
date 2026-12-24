// What the page with many days says
import { civil, type Entry, type Kind, type RoomHistory } from '../core/index.ts'
import type { Counted } from '../screens/care/sums.ts'
import type { LookName } from '../ui/choices.ts'
import { milkADay, tenths } from './care.ts'
import { amount, contentsWords, details, diaperWords, feedWords, lower, minutesOf, title } from './entries.ts'
import { headline, plain } from './entry.ts'
import { clockTime, hourSay, long, longDate, longWeekday, many, month, monthDay, shortDate, shortMonth, weekday, type Local } from './time.ts'

export const pageName = 'Days'
export const [earlier, later, goToDay, search] = ['Earlier days', 'Later days', 'Go to a day', 'Search']
export const nothing = 'No entries'
export const notHere = 'This day isn\u2019t available offline'
export const fetching = 'Loading…'
export const addTo = 'Add entry'
export const noRoom = 'No room data'

// What the marks in a picture of days mean. Around a flower there's no room for the hours, so it says where noon is.
export const marks: Record<LookName, readonly (readonly [mark: 'awake' | 'slept' | 'fed' | 'noon', words: string])[]> = {
  hills: [['awake', 'Awake'], ['fed', 'Feed']],
  bloom: [['fed', 'Feed'], ['slept', 'Sleep'], ['noon', 'Noon at the top']],
  blocks: [['slept', 'Sleep'], ['fed', 'Feed']],
}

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
// A day ends in the morning, not at midnight: "Dec 21, 6 am to 6 am". One that ends at midnight needs only its date.
export type From = { from: number; to: number }
const hourAt = (utc: number, local: Local) => {
  const { hour, minute } = civil(utc, local.zone)
  return hourSay(hour * 60 + minute, local)
}
export const hoursOf = ({ from, to }: From, local: Local) => `${hourAt(from, local)} to ${hourAt(to, local)}`
export const dateLine = (day: From, now: number, local: Local) =>
  dateName(day.from, now, local) + (civil(day.from, local.zone).hour ? `, ${hoursOf(day, local)}` : '')
// The list begins with the end of the night, which has the next day's date.
export const isAfterMidnight = (utc: number, { from }: From, local: Local) => dateIn(utc, local) !== dateIn(from, local)
export const halfName = (after: boolean, { from, to }: From, local: Local) =>
  `${after ? 'After' : 'Before'} midnight, ${longWeekday(after ? to : from, local)}, ${shortDate(after ? to : from, local)}`
// In the morning, last night's entries are on the page of the day before.
export const nightBefore = (day: From, now: number, local: Local) =>
  `Before ${hourAt(day.from, local)}: show ${isAfterMidnight(now, day, local) ? 'the night before' : 'last night'}`
// The days that a page of the picture has
export const spanName = (from: number, to: number, local: Local) => `${shortDate(from, local)} to ${shortDate(to, local)}`
export const ridgeName = (utc: number, ago: number, local: Local) => (ago ? `${weekday(utc, local)} ${dateIn(utc, local)}` : 'Today')
export const stripName = (utc: number, local: Local): [date: string, weekday: string] => [String(dateIn(utc, local)), weekday(utc, local)]
// Where a month begins, its name says more than a 1.
export const gardenName = (utc: number, local: Local): [date: string, month: string] => (dateIn(utc, local) === 1 ? ['', shortMonth(utc, local)] : [String(dateIn(utc, local)), ''])
export const weekdayLetters = (week: number[], local: Local) => week.map((utc) => weekday(utc, local).charAt(0))

// Where a line breaks, a number stays with its unit, and a length of time or a weight in one piece.
export const tied = (words: string) => words.replace(/([\d¼½¾]|\ba) (?=\S)/g, '$1\u00a0').replace(/(\d\u00a0(?:h|lb)) (?=\d)/g, '$1\u00a0')

// `by` is how the milk was given beside the breast. Each sum names its mark in the strip below.
export interface Sums { feeds: number; milk: number | undefined; by: readonly ('bottle' | 'tube')[]; diapers: number; slept: number; longest: number }
export type Sum = readonly [words: string, mark: 'fed' | 'changed' | 'slept']
export function totals({ feeds, milk, by, diapers, slept, longest }: Sums, local: Local): Sum[] {
  const fed = [feeds ? many(feeds, 'feed') : '', milk ? amount(milk, local).replace(' ', '\u00a0') + (by.length ? ` by ${by.join(' and ')}` : '') : ''].filter(Boolean).join(', ')
  const all: Sum[] = [[fed, 'fed'], [diapers ? many(diapers, 'diaper') : '', 'changed'], [slept ? `Slept ${tied(long(slept))}${slept > longest ? ` in all, longest\u00a0${tied(long(longest))}` : ''}` : '', 'slept']]
  return all.filter(([words]) => words)
}
// `count` is for a day without any of these.
export const dayLabel = (utc: number, ago: number, all: string[], count: number, local: Local) =>
  [ago < 2 ? `${dayName(utc, ago, local)}, ${monthDay(utc, local)}` : longDate(utc, local), ...(all.length ? all : [count === 1 ? '1 entry' : count ? `${count} entries` : nothing.toLowerCase()])].join(', ')

export const lately = (minutes: number) => `Fed about every ${tied(long(minutes))} in the last 24\u00a0hours`

// Whole days only, and as many as were logged: the same numbers as on the page for the doctor
export function averageWords({ days, feeds, bottle, tube }: Counted, local: Local): string {
  const milk = ([['bottle', bottle], ['tube', tube]] as const).flatMap(([way, ml]) => (ml ? [`${milkADay(ml, local)}\u00a0${local.units.volume} by ${way}`] : []))
  return feeds ? `${days}-day average: ${[`${tenths(feeds)}\u00a0feeds`, ...milk].join(', ')}` : ''
}

const milkWords = (one: Entry) => (one.kind === 'bottle' || one.kind === 'tube' ? lower(contentsWords[one.d.contents ?? ''] ?? '') : '')

// One line of the day, and what stands beside it more quietly
export function inList(one: Entry, now: number, local: Local, item: { name?: string; unit?: string } = {}): [words: string, more: string] {
  const more = details(one, now, local, item.unit)
  switch (one.kind) {
    case 'breast': return [plain(headline(one, now, local)), '']
    case 'bottle':
    case 'tube': return [feedWords(one, now, local), milkWords(one)]
    case 'sleep': {
      const time = one.running || one.end !== undefined ? long(minutesOf(one, now)) : ''
      return [one.running ? `Asleep, ${time} so far` : `Slept ${time}`.trim(), one.d.place ?? '']
    }
    case 'diaper': return [diaperWords(one), more]
    case 'note': return ['', one.d.question ? title(one) : '']
    case 'first': return [title(one), '']
    default: return [title(one, item.name), more]
  }
}
// A feed that began within half an hour of the end of the one before
export const countedWith = (one: Entry, local: Local) => `counted as one feed with the ${tied(clockTime(one.at, local))} ${{ bottle: 'bottle', tube: 'tube feed' }[one.kind as string] ?? 'feed'}`
export const byName = (one: Entry, name: string) => name && `${one.kind === 'bottle' || one.kind === 'tube' || one.kind === 'medicine' ? 'given by' : 'from'} ${name}`

// Nothing about an entry that Clover has
export const saveWords = (save?: string) => (save === 'waiting' ? 'not synced' : save === 'notSaved' ? 'not saved' : '')

// From the lowest to the highest reading of a day
const range = (of: string, all: readonly (number | null)[], show: (value: number) => string, unit: string) => {
  const known = all.filter((one) => one !== null)
  if (!known.length) return ''
  const [low, high] = [show(Math.min(...known)), show(Math.max(...known))]
  return `${of} ${low === high ? low : `${low} to ${high}`}\u00a0${unit}`
}
export function roomRanges({ temperatureC, co2Ppm }: RoomHistory, { units }: Local): [temperature: string, air: string] {
  const warm = units.temperature === 'F'
  return [
    range('Room', temperatureC, (c) => String(Math.round(warm ? c * 1.8 + 32 : c)), warm ? '\u00b0F' : '\u00b0C'),
    range('CO\u2082', co2Ppm, (ppm) => String(Math.round(ppm / 10) * 10).replace(/\B(?=\d{3}$)/, ','), 'ppm'),
  ]
}

// ---- Search ----

export const findHint = 'Notes, milestones, foods'
export const findEmpty = 'No notes, milestones or visits yet'
export const findNothing = 'No results'
export const found = (count: number) => (!count ? findNothing : count > 50 ? 'More than 50 results' : many(count, 'result')) // Only for screen readers. More may come as someone scrolls.
export const findElsewhere = 'The search covers notes, milestones, foods, medicine and visits. Feeds, diapers and sleep are in Days.'
export const findOffline = 'The Clover box is offline. Some entries may be missing.'
export const kindChips: Partial<Record<Kind, string>> = {
  note: 'Notes', first: 'Milestones', medicine: 'Medicine', visit: 'Doctor’s visits', solids: 'Foods', temperature: 'Temperature', growth: 'Weight and length', bath: 'Baths', tummy: 'Tummy time',
}
export const diaryDate = stripName
export const moreLike = (count: number) => `Show ${count} earlier entries like this`
