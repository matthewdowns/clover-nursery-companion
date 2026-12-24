// What stands on which page: the months, counted from the day of the month they were born, and what the family put in
// each. Nothing here knows the phone, so tests can ask about any family.
import { childrenOf, type Entry, type Kind } from '../../core/index.ts'
import { dateOf, numberOf } from '../days/calendar.ts'
import { foodsOf, same } from '../entry/foods.ts'

export interface Month {
  n: number // 1 is the first one, and 0 is everything from before they came.
  from: number // Its first day, and the first one of the next month. Days are numbers, as in Days.
  to: number
  over: boolean
}

// In a month that's too short, its last day stands for the rest.
export function startOf(born: string, n: number): number {
  const [year = 0, month = 1, day = 1] = born.split('-').map(Number)
  const last = new Date(Date.UTC(year, month + n - 1, 0)).getUTCDate()
  return Date.UTC(year, month + n - 2, Math.min(day, last)) / 864e5
}

// Newest first
export function monthsBy(born: string, today: number): Month[] {
  const all: Month[] = []
  for (let n = 1; n === 1 || startOf(born, n) <= today; n++) all.unshift({ n, from: startOf(born, n), to: startOf(born, n + 1), over: startOf(born, n + 1) <= today })
  return all
}

// The month's own name in the log is the one on the calendar that it starts in, such as 2026-12.
export const keyOf = ({ from }: Month) => dateOf(from).slice(0, 7)

export const isDay = (date: string) => /^\d{4}-\d\d-\d\d$/.test(date) && !Number.isNaN(numberOf(date))

// ---- What's on them ----

export const kept: readonly Kind[] = ['first', 'letter', 'pressed', 'month', 'photo']

export interface Whom {
  number: number
  names: readonly string[] // The one the child has, and those it had before
  parents: readonly string[]
}
// All that's for this child, oldest first. A letter is for whoever it names. What the parents write to each other stays
// between them, and so does a letter with a name that nobody can place.
export const keptFor = (entries: readonly Entry[], { number, names, parents }: Whom) => entries.filter((one) => kept.includes(one.kind) && (
  one.kind === 'letter' && one.d.to ? names.includes(one.d.to) && !parents.includes(one.d.to) : childrenOf(one).includes(number)
)).reverse()
const only = <K extends Kind>(all: readonly Entry[], kind: K) => all.filter((one) => one.kind === kind) as Entry[] as Entry<K>[]

export interface Inside {
  lines: Entry<'month'>[]
  firsts: Entry<'first'>[]
  days: Entry<'pressed'>[]
  letters: { letter: Entry<'letter'>; waits: boolean }[] // One that waits for its day only says when that is.
  photos: Entry<'photo'>[]
}
export const isEmpty = (inside: Inside) => Object.values(inside).every((one) => !one.length)

export interface Around {
  now: number
  dayNumber: (utc: number) => number
}
// A letter goes on the page of the month in which it was written, so that whoever saves one finds it there at once.
export function pageOf(month: Month, all: readonly Entry[], { now, dayNumber }: Around): Inside {
  // Whoever was born in the small hours came on the family's day before, and the month before ends there.
  const [from, to] = month.n ? [month.from - (month.n === 1 ? 1 : 0), month.to] : [-Infinity, month.to - 1]
  const its = (utc: number) => { const day = dayNumber(utc); return day >= from && day < to }
  const key = month.n ? keyOf(month) : ''
  return {
    lines: only(all, 'month').filter((one) => one.d.month === key && one.d.text),
    firsts: only(all, 'first').filter((one) => one.d.title && its(one.at)),
    days: only(all, 'pressed').filter((one) => its(one.at)),
    letters: only(all, 'letter').filter((one) => its(one.at)).map((letter) => ({ letter, waits: !letter.d.openedAt && (letter.d.opens ?? 0) > now })),
    photos: only(all, 'photo').filter((one) => one.d.file && its(one.at)),
  }
}

const mostPhotos = 6
// The photos that a page shows: those on this phone, and first of all the ones that say something. One without words of
// its own stands for the milestone it was added to.
export function photosOn({ photos, firsts }: Inside, isHere: (one: Entry<'photo'>) => boolean): { photo: Entry<'photo'>; words: string; first: Entry<'first'> | undefined }[] {
  const all = photos.filter(isHere).map((photo) => {
    const first = photo.d.text ? undefined : firsts.find((one) => one.id === photo.d.on)
    return { photo, words: photo.d.text || (first?.d.title ?? ''), first }
  })
  const chosen = new Set([...all.filter((one) => one.words), ...all.filter((one) => !one.words)].slice(0, mostPhotos))
  return all.filter((one) => chosen.has(one))
}

// Each food with the day it was first tasted. The entries are newest first.
export function firstTastes(entries: readonly Entry[], child: number, dayNumber: (utc: number) => number): { name: string; day: number }[] {
  const all = new Map<string, { name: string; day: number }>()
  for (const one of entries.toReversed()) {
    if (one.kind !== 'solids' || !childrenOf(one).includes(child)) continue
    for (const name of foodsOf(one.d.foods ?? '')) if (!all.has(same(name))) all.set(same(name), { name, day: dayNumber(one.at) })
  }
  return [...all.values()]
}
