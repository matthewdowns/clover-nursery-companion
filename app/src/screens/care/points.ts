// What a growth graph shows: the family's own points, round numbers beside them and ages below. Nothing to compare with.
import { childrenOf, utcOf, type Entry, type Units, type Zone } from '../../core/index.ts'

export type Measure = 'weight' | 'length' | 'head'
export interface Point {
  id: string
  at: number
  value: number // Grams or millimetres
  home: boolean // Another scale than the doctor's
  where?: 'home' | 'visit' | undefined
  percentile?: string | undefined // Word for word, from the doctor
}

const field = { weight: 'grams', length: 'lengthMm', head: 'headMm' } as const
// Which of them a percentile is of: only one is asked for, and what was weighed comes first.
export const percentileOf = (d: Pick<Entry<'growth'>['d'], 'grams' | 'lengthMm'>): Measure => (d.grams ? 'weight' : d.lengthMm ? 'length' : 'head')

export function pointsOf(entries: Iterable<Entry>, measure: Measure, child = 1): Point[] {
  const all: Point[] = []
  for (const { id, kind, at, d, ...one } of entries as Iterable<Entry<'growth'>>) {
    const value = kind === 'growth' ? d[field[measure]] : undefined
    if (!value || !childrenOf(one).includes(child)) continue
    all.push({ id, at, value, home: d.where === 'home', where: d.where, percentile: (percentileOf(d) === measure && d.percentile?.trim()) || undefined })
  }
  return all.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
}

// ---- Beside it ----

const sizes = { kg: 1000, lb: 453.59237, cm: 10, in: 25.4 }
const steps = [0.5, 1, 2, 5, 10, 20, 50]
// The least that's shown from bottom to top, so that a small change doesn't look like a big one
const least = { weight: 1800, length: 100, head: 50 }

export interface Scale {
  low: number
  high: number
  marks: { value: number; text: string }[]
}
export function scaleOf(points: readonly Point[], measure: Measure, units: Units): Scale {
  const unit = measure === 'weight' ? units.weight : units.length
  const values = points.map((one) => one.value)
  const [min, max] = [Math.min(...values), Math.max(...values)]
  const room = Math.max(least[measure], (max - min) * 1.24)
  const low = Math.max(0, (min + max - room) / 2)
  const high = low + room
  const step = steps.find((one) => room / (one * sizes[unit]) <= 4) ?? 100
  const marks: Scale['marks'] = []
  for (let n = Math.ceil(low / sizes[unit] / step) * step; n * sizes[unit] <= high; n += step) marks.push({ value: n * sizes[unit], text: `${n} ${unit}` })
  return { low, high, marks }
}

// ---- Below it ----

const DAY = 86400
const lengths = [
  ...[1, 2, 7, 14].map((n) => ({ days: n, months: 0 })),
  ...[1, 2, 3, 6, 12, 24, 60].map((n) => ({ days: 0, months: n })),
]
const name = (days: number, months: number) => {
  const [n, one] = months ? (months % 12 ? [months, 'month'] : [months / 12, 'year']) : days % 7 ? [days, 'day'] : [days / 7, 'week']
  return `${n} ${one}${n === 1 ? '' : 's'}`
}

export function agesOf(born: string, from: number, to: number, zone: Zone, most = 4): { at: number; text: string }[] {
  const [year = 1970, month = 1, day = 1] = born.split('-').map(Number)
  for (const { days, months } of lengths) {
    if ((to - from) / (days * DAY + months * 30.4 * DAY) >= most) continue
    const out: { at: number; text: string }[] = []
    for (let n = 1; ; n++) {
      const at = utcOf(zone, year, month + n * months, day + n * days, DAY / 2)
      if (at > to) return out
      if (at >= from) out.push({ at, text: name(n * days, n * months) })
    }
  }
  return []
}
