// What the room is like now, what's picked of it, and where the finger is
import { computed, signal } from '@preact/signals'
import { clamp } from '../../look/day.ts'
import { clover, family, local, now, said } from '../../state.ts'
import { airNow, airSay, changedAt, figure, neither, readingAt, silentSay, type AirSay, type Measure, type Range } from '../../words/room.ts'
import { pasts } from './history.ts'
import { changeIn, DAY, spanAt, valueAt, type Past } from './sums.ts'

export const picked = signal<Measure>('temperatureC')
export const range = signal<Range>('day')
export const reading = signal<number | undefined>(undefined) // The time under the finger. Without one, it rests where the air was last read.

export const heard = computed(() => clover.state.value.now)
export const reached = computed(() => clover.state.value.link !== 'away')
const lastOf = (past: Past | undefined) => past?.temperatureC.findLastIndex((value) => value !== null) ?? -1
export const air = computed(() => {
  const one = airNow(heard.value, now.value)
  const { day } = pasts.value
  const last = lastOf(day)
  // A sensor that Clover can't find after a restart was there before, if there's anything from it.
  return day && last >= 0 && (one.is === 'never' || one.is === 'silent') ? { is: 'silent' as const, at: day.from + last * day.step } : one
})
// This Clover was built without its sensor.
export const airless = computed(() => !!heard.value && air.value.is === 'never')

export const airSentence = computed((): AirSay => {
  if (airless.value) return neither
  const one = air.value.is === 'silent' && reached.value ? silentSay(air.value.at, now.value, local.value) : airSay(heard.value, now.value, family.value.room, local.value, reached.value, family.value.own)
  if (one.more || one.outside || air.value.is !== 'now' || !pasts.value.day) return one
  const change = changeIn(pasts.value.day, now.value)
  return change ? { ...one, more: changedAt(change, local.value) } : one
})

export const span = said(() => {
  const one = spanAt(range.value, now.value, clover.zone.value)
  const { year } = pasts.value
  if (range.value !== 'year' || !year || year.part) return one
  // A year that Clover has only been there for the end of starts with its first day, or four weeks ago.
  const first = year.temperatureC.findIndex((value) => value !== null)
  return first > 0 ? { ...one, from: Math.min(year.from + first * DAY, one.to - 28 * DAY) } : one
})
export const rest = computed(() => clamp(air.value.is === 'silent' || air.value.is === 'old' ? air.value.at : now.value, span.value.from, now.value))

const near: Record<Range, number> = { day: 300, week: 1800, year: 0 }
// When the first reading came, if the day or the week has a stretch from before there was a Clover
export const began = computed(() => {
  const past = range.value === 'year' ? undefined : pasts.value[range.value]
  const first = past?.temperatureC.findIndex((value) => value !== null) ?? -1
  return past && first * past.step > (range.value === 'day' ? 3600 : DAY) ? past.from + first * past.step : undefined
})

// What stands in the picture for a measure: now's value, or the one under the finger
export function pieceOf(measure: Measure) {
  const past = pasts.value[range.value]
  const last = heard.value?.room?.[measure].value
  const back = reading.value !== undefined || (air.value.is === 'silent' && last === null)
  const value = back ? past && valueAt(past[measure], past, reading.value ?? rest.value, near[range.value]) : last
  return typeof value === 'number' ? figure(measure, value, local.value) : undefined
}
// The week is kept by the quarter of an hour.
export const timeOf = (at: number) => readingAt(range.value === 'week' ? at - (at % 900) : at, range.value, now.value, local.value)
