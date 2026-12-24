// The sums that the pictures and the list of the air need
import type { Zone } from '../../core/index.ts'
import { stuffyAbove } from '../../words/days.ts'
import type { Band, Measure, Range } from '../../words/room.ts'

export type Row = readonly (number | null)[]
export type Past = Record<Measure | 'vocIndex', Row> & { from: number; step: number; part?: boolean } // `part` if more of it is on its way

export const DAY = 86400

// Each picture ends now, and has a number of stretches side by side.
export interface Span {
  from: number
  to: number
  count: number
}
const spans: Record<Range, readonly [step: number, unit: number, count: number]> = { day: [60, 3600, 24], week: [900, 6 * 3600, 28], year: [DAY, 14 * DAY, 26] }

export function spanAt(range: Range, now: number, zone: Zone): Span {
  const [step, unit, count] = spans[range]
  const off = zone.offsetAt(now)
  const to = (Math.floor((now + off) / step) + 1) * step - off
  return { from: to - unit * count, to, count }
}

// What's written under a picture: midnight, six, noon and six, the middle of each day, or the first of every third month.
// Of a year that Clover hasn't been there for yet, it's every week or every few.
export function marksIn({ from, to }: Span, range: Range, zone: Zone): number[] {
  const days = (to - from) / DAY
  if (days > 130) {
    const first = new Date(from * 1000)
    return Array.from({ length: 14 }, (_, i) => first.getUTCMonth() + i).filter((month) => month % 3 === 0).map((month) => Date.UTC(first.getUTCFullYear(), month, 1, 12) / 1000)
      .filter((utc) => utc > from && utc < to)
  }
  const every = range === 'day' ? 6 * 3600 : range === 'week' ? DAY : Math.ceil(days / 28) * 7 * DAY
  const wall = Math.ceil((from + zone.offsetAt(from)) / every) * every - (range === 'day' ? 0 : DAY / 2)
  return Array.from({ length: 8 }, (_, i) => wall + i * every).map((one) => one - zone.offsetAt(one - zone.offsetAt(from))).filter((utc) => utc > from && utc < to)
}

export const mean = (row: Row) => {
  const known = row.filter((one) => one !== null)
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null
}

export interface Part {
  low: number
  high: number
  mean: number
}

// The row in `count` equal parts from one time to another. A part without a single reading is null.
export function partsOf(row: Row, { from, step }: Past, start: number, to: number, count: number): (Part | null)[] {
  const long = (to - start) / count
  return Array.from({ length: count }, (_, i) => {
    const first = Math.floor((start + i * long - from) / step)
    const end = Math.max(first + 1, Math.floor((start + (i + 1) * long - from) / step))
    const known = row.slice(Math.max(0, first), Math.max(0, end)).filter((one) => one !== null)
    return known.length ? { low: Math.min(...known), high: Math.max(...known), mean: mean(known)! } : null
  })
}

// What was read at a time, or as near to it as `near` seconds
export function valueAt(row: Row, { from, step }: Past, at: number, near = 0): number | null {
  const i = Math.floor((at - from) / step)
  for (let off = 0; off * step <= near; off++) {
    const value = row[i - off] ?? row[i + off]
    if (value !== undefined && value !== null) return value
  }
  return null
}

// When something in the air last changed, if that's still worth a word: the sensor's own index is 100 on an average day.
export function changeIn({ vocIndex, from, step }: Past, now: number): number | undefined {
  let start: number | undefined
  let last = -Infinity
  for (let i = Math.max(0, Math.floor((now - 4 * 3600 - from) / step)); i < vocIndex.length; i++) {
    const high = (vocIndex[i] ?? 0) >= 180
    if (high && i - last > 20) start = i
    if (high) last = i
  }
  return start !== undefined && last - start >= 3 && now - (from + last * step) < 3600 ? from + start * step : undefined
}

const usual: Record<Measure, Band> = { temperatureC: [0, 0], humidityPercent: [20, 60], co2Ppm: [400, 1400] }
export const bands = (temperature: Band): Record<Measure, Band> => ({ temperatureC: temperature, humidityPercent: [30, 50], co2Ppm: [0, stuffyAbove] })

// From the bottom of the picture to its top. It holds the band and everything there is.
export function scaleOf(measure: Measure, [low, high]: Band, parts: readonly (Part | null)[]): Band {
  const known = parts.filter((one) => one !== null)
  const [least, most] = measure === 'temperatureC' ? [low - 0.6, high + 0.6] : usual[measure]
  const [bottom, top] = [Math.min(least, ...known.map((one) => one.low)), Math.max(most, ...known.map((one) => one.high))]
  const spare = (top - bottom) * 0.04
  return [bottom < least ? bottom - spare : bottom, top > most ? top + spare : top]
}
