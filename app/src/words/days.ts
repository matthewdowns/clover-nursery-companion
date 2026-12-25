// What the page with many days says
import { addVolumes, civil, type Entry, type Kind, type RoomHistory } from '../core/index.ts'
import type { Feed } from '../day/log.ts'
import type { Counted } from '../screens/care/sums.ts'
import type { LookName } from '../ui/choices.ts'
import { milkADay, tenths } from './care.ts'
import { together } from './children.ts'
import { amount, contentsWords, details, diaperWords, feedWords, lower, minutesOf, title, whereWords } from './entries.ts'
import { clockTime, hourSay, long, longDate, longWeekday, many, month, monthDay, shortDate, shortMonth, weekday, type Local } from './time.ts'

export const pageName = 'Journal'
export const [earlier, later, goToDay, search] = ['Earlier days', 'Later days', 'Go to a day', 'Search']
export const nothing = 'Nothing logged on this day'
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

export const dateName = (utc: number, now: number, local: Local) => shortDate(utc, local, otherYear(utc, now, local))

const dateIn = (utc: number, { zone }: Local) => civil(utc, zone).day
// A day ends in the morning, not at midnight: "Dec 21, 6 am to Dec 22, 6 am". One that ends at midnight needs only its date.
export type From = { from: number; to: number }
const minuteAt = (utc: number, { zone }: Local) => {
  const { hour, minute } = civil(utc, zone)
  return hour * 60 + minute
}
const hourAt = (utc: number, local: Local) => hourSay(minuteAt(utc, local), local)
export const hoursOf = ({ from, to }: From, local: Local) => `${hourAt(from, local)} to ${hourAt(to, local)}`
// After midnight the calendar is a day ahead until the family's day begins. Then no day is called today or yesterday, because
// single entries go by the calendar: the day that's still on says since when it runs, and the others have their own names.
export const isAhead = (from: number, now: number, local: Local) => minuteAt(now, local) < minuteAt(from, local)
// `ago` counts days.
export function dayName(from: number, ago: number, ahead: boolean, local: Local): string {
  if (ahead) return ago ? longWeekday(from, local) : `Since ${longWeekday(from, local)} ${hourAt(from, local)}`
  return ago ? ago === 1 ? 'Yesterday' : longWeekday(from, local) : 'Today'
}
export function dateLine({ from, to }: From, ago: number, ahead: boolean, now: number, local: Local): string {
  const [date, next] = [from, to].map((utc) => dateName(utc, now, local).replace(' ', '\u00a0'))
  if (!minuteAt(from, local)) return date!
  if (ago) return `${date}, ${hourAt(from, local)} to ${next}, ${hourAt(to, local)}`
  return ahead ? date! : `${date}, since ${hourAt(from, local)}`
}
// The list begins with the end of the night, which has the next day's date.
export const isAfterMidnight = (utc: number, { from }: From, local: Local) => dateIn(utc, local) !== dateIn(from, local)
export const halfName = (after: boolean, { from, to }: From, local: Local) =>
  `${longWeekday(after ? to : from, local)}, ${shortDate(after ? to : from, local)}, ${after ? `midnight to ${hourAt(to, local)}` : `${hourAt(from, local)} to midnight`}`
// In the morning, last night's entries are on the page of the day before.
export const nightBefore = ({ from }: From, ahead: boolean, local: Local) =>
  `Show ${ahead ? `the night before, until ${longWeekday(from, local)}` : 'last night, until'} ${hourAt(from, local)}`
// The days that a page of the picture has
export const spanName = (from: number, to: number, local: Local) => `${shortDate(from, local)} to ${shortDate(to, local)}`
export const ridgeName = (from: number, ago: number, ahead: boolean, local: Local) => (ago || ahead ? `${weekday(from, local)} ${dateIn(from, local)}` : 'Today')
export const stripName = (utc: number, local: Local): [date: string, weekday: string] => [String(dateIn(utc, local)), weekday(utc, local)]
// Where a month begins, its name stands with the 1.
export const gardenName = (utc: number, local: Local) => (dateIn(utc, local) === 1 ? shortDate(utc, local) : String(dateIn(utc, local)))
export const weekdayLetters = (week: number[], local: Local) => week.map((utc) => weekday(utc, local).charAt(0))

// Where a line breaks, a number stays with its unit, and a length of time or a weight in one piece.
export const tied = (words: string) => words.replace(/([\d¼½¾]|\ba) (?=\S)/g, '$1\u00a0').replace(/(\d\u00a0(?:h|lb)) (?=\d)/g, '$1\u00a0')

// How many of one way to feed, and how much that was in all: minutes at the breast, or millilitres. Nothing if a part of it isn't known.
export interface Share { of: 'bottle' | 'tube' | 'breast'; count: number; much: number | undefined }
export interface Sums { feeds: number; shares: readonly Share[]; diapers: number; slept: number; longest: number }
const wayNames = { bottle: 'bottle', tube: 'tube feed', breast: 'breastfeed' }
// "9 feeds: 17¾ oz in 5 bottles and 58 min in 4 breastfeeds". With only one way, "9 bottles, 27 oz" says it all.
function fedWords(feeds: number, shares: readonly Share[], local: Local): string {
  const all = shares.map(({ of, count, much }) => [much ? tied(of === 'breast' ? long(much) : amount(much, local)) : '', tied(many(count, wayNames[of]))] as const)
  if (shares.length === 1 && shares[0]!.count === feeds) return all[0]!.toReversed().filter(Boolean).join(', ')
  return feeds ? `${many(feeds, 'feed')}${all.length ? `: ${together(all.map((one) => one.filter(Boolean).join(' in ')))}` : ''}` : ''
}
// Each sum names its mark in the strip below.
export type Sum = readonly [words: string, mark: 'fed' | 'changed' | 'slept']
export function totals({ feeds, shares, diapers, slept, longest }: Sums, local: Local): Sum[] {
  const all: Sum[] = [[fedWords(feeds, shares, local), 'fed'], [diapers ? many(diapers, 'diaper') : '', 'changed'], [slept ? `Slept ${tied(long(slept))}${slept > longest ? ` in\u00a0total, longest sleep\u00a0${tied(long(longest))}` : ''}` : '', 'slept']]
  return all.filter(([words]) => words)
}
// `count` is for a day without any of these.
export const dayLabel = (from: number, ago: number, all: string[], count: number, ahead: boolean, local: Local) =>
  [!ago || (ago === 1 && !ahead) ? `${dayName(from, ago, ahead, local)}, ${monthDay(from, local)}` : longDate(from, local), ...(all.length ? all : [count === 1 ? '1 entry' : count ? `${count} entries` : 'nothing logged'])].join(', ')

// The page for the doctor has them all.
export const toAverages = 'Show daily averages'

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
// A feed that began within half an hour of the end of the one before. `all` are those that count as one, the oldest first.
// Of two bottles, both were given, so it says how much that was together.
export function countedWith(one: Feed, all: readonly Feed[], local: Local): string {
  const time = (of: Entry) => tied(clockTime(of.at, local))
  const first = all[0]!
  const sum = (some: readonly Feed[]) => {
    const ml = some.map((of) => (of.kind === 'breast' ? undefined : of.d.ml))
    return ml.length < 2 || ml.includes(undefined) ? '' : `, ${tied(amount(ml.reduce((a, b) => addVolumes(a!, b!, local.units)), local))} together`
  }
  const same = all.filter((of) => of.kind === one.kind && time(of) === time(one))
  if (one.kind !== 'breast' && same.length > 1) return `${many(same.length, wayNames[one.kind])} at ${time(one)}${sum(same)}`
  return `counted as one feed with the ${time(first)} ${wayNames[first.kind]}${first.kind === 'breast' ? '' : sum(all.filter((of) => of.kind !== 'breast'))}`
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
export const findElsewhere = 'The search finds notes, milestones, letters, photos, hearts, handoffs, visits, foods, medicine, temperatures and weights. To see feeds, diapers and sleep, close the search and tap a day.'
export const found = (count: number): string => (!count ? findNothing() : count > 50 ? 'More than 50 results' : many(count, 'result')) // Only for screen readers. More may come as someone scrolls.
export const findOffline = 'The Clover box is offline. Some entries may be missing.'
export const kindChips: Partial<Record<Kind, string>> = {
  note: 'Notes', first: 'Milestones', letter: 'Letters', photo: 'Photos', medicine: 'Medicine', visit: 'Doctor’s visits', solids: 'Foods', temperature: 'Temperature', growth: 'Weight and length', bath: 'Baths', tummy: 'Tummy time', heart: 'Hearts', turn: 'Handoffs',
}
export const letterTo = (to = '') => (to ? `Letter to ${to}` : 'Letter')
export const diaryDate = stripName
export const moreLike = (count: number) => `Show ${count} earlier entries like this`
