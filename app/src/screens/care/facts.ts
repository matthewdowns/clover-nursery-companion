// Everything the page for the doctor says, the same on the screen and on paper
import { nameInView, numberInView } from '../../children.ts'
import { civil, dayAt, utcOf, type Entry, type Kind } from '../../core/index.ts'
import { isDaily } from '../../day/log.ts'
import { child, clover, entries, items, local, log, now } from '../../state.ts'
import * as words from '../../words/care.ts'
import { amountOf, details, minutesOf, titleInside, upper } from '../../words/entries.ts'
import { fullAge, long, shortDate } from '../../words/time.ts'
import { countDays, dosesOf, ways, type Counted } from './sums.ts'

export interface Fact {
  ids: string[] // The entries it stands for, the latest first
  title: string // Of the page that has all of them
  what: string
  when: string
}
export interface Facts {
  name: string
  born: number | undefined
  age: string
  counted: Counted[]
  footnotes: words.Footnote[]
  crying: Fact[]
  medicines: Fact[]
  temperatures: Fact[]
  sizes: Fact[]
}

const mine = <K extends Kind>(kind: K, from = 0, number = numberInView.value) =>
  entries.value.filter((one) => one.kind === kind && one.at >= from && one.at <= now.value && isDaily(one, number)) as unknown as Entry<K>[]

export const questionsNow = () => mine('note').filter((one) => one.d.question && one.note).reverse()
export const visits = (number?: number) => mine('visit', 0, number)
// A visit is logged after it was, and what happened that day belongs to it: so its day begins at midnight at home.
export const dayOfVisit = ({ at }: Entry<'visit'>) => {
  const { year, month, day } = civil(at, local.value.zone)
  return utcOf(local.value.zone, year, month, day, 0)
}
const counts = () => countDays(log.value, now.value, clover.zone.value, clover.dayStart.value, [3, 7])
// The entries behind one of the footnotes
export const those = (key: string) => words.footnotes(counts().notes, local.value).find((one) => one.key === key)?.ids ?? []

// Every day with crying in it, the latest first: how long in all, and when
function cryingSince(from: number): Fact[] {
  const kind = items.value.find((one) => one.symbol === 'crying')?.id
  const days = new Map<number, Entry[]>()
  for (const one of mine('custom', from)) {
    if (one.d.what !== kind || !one.end || one.end <= one.at) continue
    const day = dayAt(one.at, clover.zone.value, clover.dayStart.value).from
    days.set(day, [...(days.get(day) ?? []), one as Entry])
  }
  return [...days].sort(([a], [b]) => b - a).map(([day, all]) => ({
    ids: all.map((one) => one.id),
    title: words.cryingOn(day, local.value),
    what: long(all.reduce((sum, one) => sum + minutesOf(one, now.value), 0)), // As in Days
    when: words.cried(day, all.map((one) => [one.at, one.end!] as const).sort(([a], [b]) => a - b), local.value),
  }))
}

const dosesSince = (from: number): Fact[] =>
  dosesOf(mine('medicine', from), from, (one) => [upper(titleInside(one)), amountOf(one), one.d.reason?.trim()].filter(Boolean).join(', '))
    .map(({ what, ids, times }) => ({ ids, title: what, what, when: words.givenTimes(times, local.value) }))

// Those that can stand for several entries. No two have the same title.
export const rowsSince = (from: number) => [...cryingSince(from), ...dosesSince(from)]

export function factsSince(from: number): Facts {
  const { born = null, due = null } = child.value ?? {}
  const [year = 0, month = 1, day = 1] = born?.split('-').map(Number) ?? []
  const { lately, counted, notes } = counts()
  // In the first days, both columns would be about the same days.
  const wide = counted[1]!.days > counted[0]!.days
  return {
    name: nameInView.value,
    born: born ? utcOf(local.value.zone, year, month, day, 43200) : undefined,
    age: born ? fullAge({ born, due }, now.value, local.value) : '',
    counted: [...(lately ? [lately] : []), ...counted.filter((one, i) => one.days && (!i || wide))],
    footnotes: words.footnotes(notes, local.value),
    crying: cryingSince(from),
    medicines: dosesSince(from),
    temperatures: mine('temperature', from).filter((one) => one.d.value !== undefined).map((one) => ({ ids: [one.id], title: '', what: details(one, now.value, local.value), when: words.dayAndTime(one.at, local.value) })),
    sizes: mine('growth', from).map((one) => ({ ids: [one.id], title: '', what: words.sizesLine(one.d, local.value), when: shortDate(one.at, local.value) })).filter((one) => one.what),
  }
}

export function columns(counted: readonly Counted[]): { name: string; values: string[] }[] {
  const row = (name: string, value: (one: Counted) => string | undefined) => {
    const values = counted.map((one) => value(one) ?? '')
    return values.some(Boolean) ? [{ name, values }] : []
  }
  return [
    ...row(words.rows.feeds, (one) => (one.feeds === undefined ? undefined : words.tenths(one.feeds))),
    ...ways.flatMap((way) => row(words.milkBy(way, local.value), (one) => (one[way] === undefined ? undefined : words.milkADay(one[way], local.value)))),
    ...row(words.rows.wet, (one) => (one.wet === undefined ? undefined : words.tenths(one.wet))),
    ...row(words.rows.dirty, (one) => (one.dirty === undefined ? undefined : words.tenths(one.dirty))),
    ...row(words.rows.longest, (one) => (one.longest === undefined ? undefined : long(Math.round(one.longest / 60)))),
  ]
}
