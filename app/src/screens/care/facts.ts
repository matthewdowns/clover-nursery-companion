// Everything the page for the doctor says, the same on the screen and on paper
import { nameInView, numberInView } from '../../children.ts'
import { utcOf, type Entry, type Kind } from '../../core/index.ts'
import { isDaily } from '../../day/log.ts'
import { child, clover, entries, local, log, now } from '../../state.ts'
import * as words from '../../words/care.ts'
import { titleInside, upper } from '../../words/entries.ts'
import { shortDate } from '../../words/time.ts'
import { amountOf } from './given.ts'
import { countDays, dosesOf, type Counted } from './sums.ts'

export interface Fact {
  id: string // The entry it opens
  what: string
  when: string
}
export interface Facts {
  name: string
  born: number | undefined
  counted: Counted[]
  footnotes: string[]
  medicines: Fact[]
  temperatures: Fact[]
  sizes: Fact[]
}

const mine = <K extends Kind>(kind: K, from = 0) =>
  entries.value.filter((one) => one.kind === kind && one.at >= from && one.at <= now.value && isDaily(one, numberInView.value)) as unknown as Entry<K>[]

export const questionsNow = () => mine('note').filter((one) => one.d.question && one.note).reverse()
export const visits = () => mine('visit')

export function factsSince(from: number): Facts {
  const { born = null } = child.value ?? {}
  const [year = 0, month = 1, day = 1] = born?.split('-').map(Number) ?? []
  const { counted, notes } = countDays(log.value, now.value, clover.zone.value, clover.dayStart.value, [3, 7])
  // In the first days, both columns would be about the same days.
  const wide = counted[1]!.days > counted[0]!.days
  return {
    name: nameInView.value,
    born: born ? utcOf(local.value.zone, year, month, day, 43200) : undefined,
    counted: counted.filter((one, i) => one.days && (!i || wide)),
    footnotes: words.footnotes(notes),
    medicines: dosesOf(mine('medicine', from), from, (one) => [upper(titleInside(one)), amountOf(one), one.d.reason?.trim()].filter(Boolean).join(', '))
      .map(({ what, ids, times }) => ({ id: ids[0]!, what, when: words.givenTimes(times, local.value) })),
    temperatures: mine('temperature', from).filter((one) => one.d.value !== undefined).map((one) => ({ id: one.id, what: words.reading(one.d), when: words.dayAndTime(one.at, local.value) })),
    sizes: mine('growth', from).map((one) => ({ id: one.id, what: words.sizesLine(one.d, local.value), when: shortDate(one.at, local.value) })).filter((one) => one.what),
  }
}

export function columns(counted: readonly Counted[]): { name: string; values: string[] }[] {
  const row = (name: string, value: (one: Counted) => string | undefined) => {
    const values = counted.map((one) => value(one) ?? '')
    return values.some(Boolean) ? [{ name, values }] : []
  }
  return [
    ...row(words.rows.feeds, (one) => (one.feeds === undefined ? undefined : words.tenths(one.feeds))),
    ...row(words.rows.milk, (one) => (one.milk === undefined ? undefined : words.milkADay(one.milk, local.value))),
    ...row(words.rows.wet, (one) => (one.wet === undefined ? undefined : words.tenths(one.wet))),
    ...row(words.rows.dirty, (one) => (one.dirty === undefined ? undefined : words.tenths(one.dirty))),
    ...row(words.rows.longest, (one) => (one.longest === undefined ? undefined : words.sleptFor(one.longest))),
  ]
}
