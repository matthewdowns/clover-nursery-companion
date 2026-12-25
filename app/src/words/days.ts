// What the page with many days says
import { civil, type Entry, type Kind, type RoomHistory } from '../core/index.ts'
import type { Counted } from '../screens/care/sums.ts'
import { milkADay, tenths } from './care.ts'
import { amount, contentsWords, details, diaperWords, feedWords, lower, minutesOf, title, whereWords } from './entries.ts'
import { clockTime, long, longDate, longWeekday, many, month, monthDay, shortDate, weekday, type Local } from './time.ts'

export const pageName = 'Journal'
export const [earlier, later, goToDay, search] = ['Previous month', 'Next month', 'Go to a day', 'Search']
export const nothing = 'Nothing logged on this day'
export const notHere = 'This day isn\u2019t available offline'
export const fetching = 'Loading…'
export const addTo = 'Add entry'
export const noRoom = 'No room data'

export const chooseDay = 'Choose a day'
export const whatFlowers = 'Days with a flower have entries'
export const moreAbout = (today: boolean) => (today ? 'More about today' : 'More about this day')
export const showHours = 'Show hours'
export const hoursTitle = 'Sleep as bars, feeds as drops, diapers as dots'
// What the marks in a picture of days mean. Around a flower there's no room for the hours, so it says where noon is.
export const marks: readonly (readonly [mark: 'slept' | 'fed' | 'noon', words: string])[] = [['fed', 'Feed'], ['slept', 'Sleep'], ['noon', 'Noon at the top']]

// The day of the week that a calendar starts with: 0 is Sunday.
export function weekStart(language: string): number {
  const about = new Intl.Locale(language) as Intl.Locale & Record<'weekInfo', { firstDay: number } | undefined> & { getWeekInfo?: () => { firstDay: number } }
  return ((about.getWeekInfo?.() ?? about.weekInfo)?.firstDay ?? (about.region === 'US' ? 7 : 1)) % 7
}

const yearIn = (utc: number, { zone }: Local) => civil(utc, zone).year
const otherYear = (utc: number, now: number, local: Local) => yearIn(utc, local) !== yearIn(now, local)
// "December", or "December 2025" once that isn't this year
export const monthName = (utc: number, now: number, local: Local) => (otherYear(utc, now, local) ? monthTitle(utc, local) : month(utc, local))
export const monthTitle = (utc: number, local: Local) => `${month(utc, local)} ${yearIn(utc, local)}`

export const dateName = (utc: number, now: number, local: Local) => shortDate(utc, local, otherYear(utc, now, local))

const dateIn = (utc: number, { zone }: Local) => civil(utc, zone).day
// `ago` counts days.
export const dayName = (from: number, ago: number, local: Local): string => (ago ? ago === 1 ? 'Yesterday' : longWeekday(from, local) : 'Today')
export const dayLine = (from: number, now: number, local: Local) => `${monthDay(from, local)}${otherYear(from, now, local) ? `, ${yearIn(from, local)}` : ''}`
export const wasOld = (name: string, age: string, today: boolean) => `${name || 'The baby'} ${today ? 'is' : 'was'} ${age}${/\b(week|day|month|year)s?\b/.test(age) ? ' old' : ''}`
export const gardenName = (utc: number, local: Local) => String(dateIn(utc, local))
export const weekdayLetters = (week: number[], local: Local) => week.map((utc) => weekday(utc, local).charAt(0))

// Where a line breaks, a number stays with its unit, and a length of time or a weight in one piece.
export const tied = (words: string) => words.replace(/([\d¼½¾]|\ba) (?=\S)/g, '$1\u00a0').replace(/(\d\u00a0(?:h|lb)) (?=\d)/g, '$1\u00a0')

// How many of one way to feed, and how much that was in all: minutes at the breast, or millilitres. Nothing if a part of it isn't known.
export interface Share { of: 'bottle' | 'tube' | 'breast'; count: number; much: number | undefined }
export interface Sums { feeds: number; shares: readonly Share[]; diapers: number; slept: number; longest: number }
const wayNames = { bottle: 'bottle', tube: 'tube feed', breast: 'breastfeed' }
// The three numbers of a day, each with its units
export type Figure = readonly [name: string, pieces: readonly (readonly [number: string, unit: string])[]]
export const figure = { feeds: 'Feeds', diapers: 'Diapers', sleep: 'Sleep' }
// What stands behind them, each a line of its own: "17¾ oz in 5 bottles", "58 min in 4 breastfeeds"
export function totals({ shares, slept, longest }: Sums, local: Local): string[] {
  const fed = shares.map(({ of, count, much }) => [much ? tied(of === 'breast' ? long(much) : amount(much, local)) : '', tied(many(count, wayNames[of]))].filter(Boolean).join(' in '))
  return [...fed, ...(slept > longest ? [`Longest sleep ${tied(long(longest))}`] : [])]
}
export const briefly = ({ feeds, diapers, slept }: Sums) => [feeds ? many(feeds, 'feed') : '', diapers ? many(diapers, 'diaper') : '', slept ? `slept ${long(slept)}` : ''].filter(Boolean)
// `count` is for a day without any of these.
export const dayLabel = (from: number, ago: number, all: string[], count: number, local: Local) =>
  [ago < 2 ? `${dayName(from, ago, local)}, ${monthDay(from, local)}` : longDate(from, local), ...(all.length ? all : [count === 1 ? '1 entry' : count ? `${count} entries` : 'nothing logged'])].join(', ')

export const oneFeed = 'Feeds less than 30\u00a0min apart count as one'
export const lately = (minutes: number) => `Fed about every ${tied(long(minutes))} in the last 24\u00a0hours`

// Whole days only, and as many as were logged: the same numbers as on the page for the doctor
export function averageWords({ of, days, feeds, bottle, tube }: Counted, local: Local): string {
  const milk = ([['bottle', bottle], ['tube', tube]] as const).flatMap(([way, ml]) => (ml ? [`${milkADay(ml, local)}\u00a0${local.units.volume} by ${way}`] : []))
  return feeds ? `Average per day, ${days < of ? `${days} of the ` : ''}last ${of} days: ${[`${tenths(feeds)}\u00a0feeds`, ...milk].join(', ')}` : ''
}

const milkWords = (one: Entry) => (one.kind === 'bottle' || one.kind === 'tube' ? lower(contentsWords[one.d.contents ?? ''] ?? '') : '')

// One line of the day, and what stands beside it more quietly
export function inList(one: Entry, now: number, local: Local, item: { name?: string; unit?: string } = {}): [words: string, more: string] {
  const more = details(one, now, local, item.unit)
  switch (one.kind) {
    case 'breast': {
      const [time, where] = [one.running || one.end !== undefined ? long(minutesOf(one, now)) : '', lower(whereWords(one))]
      return [`${one.running ? `Breastfeeding, ${time} so far` : `Breastfed ${time}`.trim()}${where === 'breast' ? '' : `, ${where}`}`, '']
    }
    case 'bottle':
    case 'tube': return [feedWords(one, now, local), milkWords(one)]
    case 'sleep': {
      const time = one.running || one.end !== undefined ? long(minutesOf(one, now)) : ''
      return [one.running ? `Asleep, ${time} so far` : `Slept ${time}`.trim(), [one.end !== undefined && `until\u00a0${clockTime(one.end, local)}`, one.d.place].filter(Boolean).join(', ')]
    }
    case 'diaper': return [diaperWords(one), more]
    case 'note': return ['', one.d.question ? title(one) : '']
    case 'first': return [title(one), '']
    default: return [title(one, item.name), one.running ? `${long(minutesOf(one, now))} so far` : more]
  }
}
export const byWhom = (name: string, you: boolean) => (you ? 'by you' : name && `by ${name}`)
// What the parents sent each other. `by` is empty for one's own, and `to` is whoever else there is.
export function sentWords(one: Entry<'heart' | 'turn'>, by: string, to: string, local: Local): [words: string, more: string] {
  if (one.kind === 'heart') return [by ? `Heart from ${by}` : `Heart to ${to}`, '']
  const { takenAt } = one.d
  return [by ? `Handoff from ${by}` : to ? `You asked ${to} to take over` : 'Handoff sent', takenAt ? `accepted at ${clockTime(takenAt, local)}` : by ? 'not accepted' : 'no answer yet']
}

// Nothing about an entry that Clover has
export const saveWords = (save?: string) => (save === 'waiting' ? 'not synced' : save === 'notSaved' ? 'not saved' : '')

// From the lowest to the highest reading of a day
const range = (of: string, all: readonly (number | null)[], show: (value: number) => string, unit: string) => {
  const known = all.filter((one) => one !== null)
  if (!known.length) return ''
  const [low, high] = [show(Math.min(...known)), show(Math.max(...known))]
  return `${of} ${low === high ? low : `${low} to ${high}`}\u00a0${unit}`
}
export const stuffyAbove = 1200 // Parts of CO₂ in a million parts of air
export function roomRanges({ temperatureC, co2Ppm }: RoomHistory, { units }: Local): [temperature: string, air: string] {
  const warm = units.temperature === 'F'
  const thousands = (ppm: number) => String(Math.round(ppm / 10) * 10).replace(/\B(?=\d{3}$)/, ',')
  const air = range('CO\u2082', co2Ppm, thousands, 'ppm')
  return [range('Room', temperatureC, (c) => String(Math.round(warm ? c * 1.8 + 32 : c)), warm ? '\u00b0F' : '\u00b0C'), air && `${air}, stuffy above\u00a0${thousands(stuffyAbove)}`]
}

// ---- Search ----

export const findHint = 'Notes, letters, milestones'
export const findEmpty = 'No notes, letters or milestones yet'
export const findNothing = (chip = '') => (chip ? `No results in “${chip}”` : 'No results')
export const findAll = 'Search everything'
export const findElsewhere = 'The search finds notes, milestones, letters, photos, hearts, handoffs, visits, foods, medicine, temperatures and weights. To see feeds, diapers and sleep, close the search and choose a day.'
export const found = (count: number): string => (!count ? findNothing() : count > 50 ? 'More than 50 results' : many(count, 'result')) // Only for screen readers. More may come as someone scrolls.
export const findOffline = 'The Clover box is offline. Some entries may be missing.'
export const kindChips: Partial<Record<Kind, string>> = {
  note: 'Notes', first: 'Milestones', letter: 'Letters', photo: 'Photos', medicine: 'Medicine', visit: 'Doctor’s visits', solids: 'Foods', temperature: 'Temperature', growth: 'Weight and length', bath: 'Baths', tummy: 'Tummy time', heart: 'Hearts', turn: 'Handoffs',
}
export const letterTo = (to = '') => (to ? `Letter to ${to}` : 'Letter')
export const [show, everything] = ['Show', 'Everything']
export const moreLike = (count: number) => `Show ${count} earlier entries like this`
