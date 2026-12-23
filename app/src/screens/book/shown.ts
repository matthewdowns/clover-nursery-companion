// What a picture can show: a month by its number, the first year, or a single day by its date
import { useMemo } from 'preact/hooks'
import { child, local } from '../../state.ts'
import { book, dates, monthTitle } from '../../words/book.ts'
import { fullDate, monthDay } from '../../words/time.ts'
import { numberOf } from '../days/calendar.ts'
import { dayOf, today } from '../days/model.ts'
import { firstYear, keptOn, monthAt, months } from './months.ts'
import { isDay, type Month } from './pages.ts'
import type { Plated } from './plate.tsx'
import { useStretches } from './read.ts'
import type { Days, Stretch } from './stretch.ts'

const noon = 43_200
export const middle = (n: number) => dayOf(n).from + noon // A moment that's surely on this day
export const datesOf = ({ from, to, over }: Pick<Month, 'from' | 'to' | 'over'>) => dates(middle(from), over ? middle(to - 1) : undefined, local.value)

export interface Shows extends Omit<Plated, 'days'> {
  title: string
  dates: string
  parts: readonly Days[] // Oldest first
}

// Blocks fills a month's sheet from the top as the days go by. A month that's over is as high as it has days.
export function showing(what: string): Shows | undefined {
  if (what === 'year') {
    const { from, to } = firstYear.value
    const parts = months.value.filter((one) => one.n <= 12).toReversed()
    return parts.length ? { title: book.year, dates: datesOf({ from, to, over: to <= today.value }), parts, number: '1', rows: to - from, month: 0 } : undefined
  }
  if (isDay(what)) {
    const n = numberOf(what)
    if (n > today.value) return undefined
    const month = months.value.find((one) => n >= one.from)
    return { title: keptOn(n)?.d.text || monthDay(middle(n), local.value), dates: fullDate(middle(n), local.value), parts: [{ from: n, to: n + 1 }], number: String(+what.slice(8)), rows: 1, month: month?.n ?? 1 }
  }
  const month = monthAt(Number(what))
  if (!month?.n) return undefined
  return { title: monthTitle(month.n, child.value?.name ?? ''), dates: datesOf(month), parts: [month], number: what, rows: month.over ? 0 : month.to - month.from, month: month.n }
}

export function platedOf({ number, rows, month }: Omit<Shows, 'title' | 'dates' | 'parts'>, found: readonly Stretch[]): Plated {
  const days = found.flatMap((one) => one.days)
  return { days, number, rows: rows || Math.max(12, days.length), month }
}

export interface Shown {
  title: string
  dates: string
  plated: Plated | undefined // Once it has been read
  all: boolean // False if Clover would have more
}
export function useShown(what: string, near = true): Shown | undefined {
  const shows = showing(what)
  const found = useStretches(shows?.parts ?? [], near)
  const { number = '', rows = 0, month = 0 } = shows ?? {}
  const plated = useMemo(() => (found.length && !found.includes(undefined) ? platedOf({ number, rows, month }, found as Stretch[]) : undefined), [...found, number, rows, month])
  return shows && { title: shows.title, dates: shows.dates, plated, all: found.every((one) => one?.all !== false) }
}
