// What a picture can show: a month by its number, the first year, or a single day by its date
import { useMemo } from 'preact/hooks'
import { local, look } from '../../state.ts'
import { book, dates, monthTitle } from '../../words/book.ts'
import { hoursOf } from '../../words/days.ts'
import { lower } from '../../words/entries.ts'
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
// On paper a month that isn't over ends with the last day in its picture.
const datesOf = ({ from, to, over }: Pick<Month, 'from' | 'to' | 'over'>) => ({
  dates: dates(middle(from), over ? middle(to - 1) : undefined, local.value),
  printed: dates(middle(from), middle(over ? to - 1 : today.value), local.value),
})

const soFar = ({ from, to }: Days) => Math.min(to, today.value) - from // Today may have nothing yet.

interface Shows extends Omit<Plated, 'days'> {
  of: string // What it is a picture of, in words
  title: string
  dates: string
  printed: string // The dates on paper
  hours: string // Those of a single day. Bloom writes them on its flower.
  span: number // How many whole days it's about so far. Those without anything aren't drawn.
  parts: readonly Days[] // Oldest first
}

// Blocks fills a month's sheet from the top as the days go by. A month that's over is as high as it has days.
export function showing(what: string): Shows | undefined {
  if (what === 'year') {
    const { from, to } = firstYear.value
    const parts = months.value.filter((one) => one.n <= 12).toReversed()
    return parts.length ? { of: book.theYear, title: book.year, ...datesOf({ from, to, over: to <= today.value }), hours: '', span: soFar({ from, to }), parts, number: '1', rows: to - from, month: 0 } : undefined
  }
  if (isDay(what)) {
    const n = numberOf(what)
    if (n > today.value) return undefined
    const month = months.value.find((one) => n >= one.from)
    const [words, date] = [keptOn(n)?.d.text, fullDate(middle(n), local.value)]
    const hours = look.value === 'bloom' ? '' : hoursOf(dayOf(n), local.value)
    return { of: monthDay(middle(n), local.value), title: words || date, dates: words ? date : '', printed: words ? date : '', hours, span: 1, parts: [{ from: n, to: n + 1 }], number: String(+what.slice(8)), rows: 1, month: month?.n ?? 1 }
  }
  const month = monthAt(Number(what))
  if (!month?.n) return undefined
  return { of: lower(monthTitle(month.n)), title: monthTitle(month.n), ...datesOf(month), hours: '', span: soFar(month), parts: [month], number: what, rows: month.over ? 0 : month.to - month.from, month: month.n }
}

export function platedOf({ number, rows, month }: Omit<Plated, 'days'>, found: readonly Stretch[]): Plated {
  const days = found.flatMap((one) => one.days)
  return { days, number, rows: rows || Math.max(12, days.length), month }
}

export interface Shown extends Omit<Shows, 'parts' | 'number' | 'rows' | 'month'> {
  plated: Plated | undefined // Once it has been read
  all: boolean // False if Clover would have more
}
export function useShown(what: string, near = true): Shown | undefined {
  const shows = showing(what)
  const found = useStretches(shows?.parts ?? [], near)
  const { number = '', rows = 0, month = 0 } = shows ?? {}
  const plated = useMemo(() => (found.length && !found.includes(undefined) ? platedOf({ number, rows, month }, found as Stretch[]) : undefined), [...found, number, rows, month])
  return shows && { ...shows, plated, all: found.every((one) => one?.all !== false) }
}
