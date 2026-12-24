// What the room is like now, what's picked of it, and where the finger is
import { computed, signal } from '@preact/signals'
import { clamp } from '../../look/day.ts'
import { clover, family, local, look, now, said } from '../../state.ts'
import { airNow, airSay, airWords, backThen, changedAt, figure, neither, noSensor, readingAt, silentSay, type AirSay, type Band, type Measure, type Range, type Whose } from '../../words/room.ts'
import { pasts } from './history.ts'
import { bands, changeIn, DAY, partsOf, spanAt, valueAt, type Past } from './sums.ts'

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

export const whose = computed((): Whose => (!family.value.own ? 'the suggested' : clover.state.value.you?.role === 'helper' ? 'the family’s' : 'your'))
export const airSentence = computed((): AirSay => {
  // It may have lights that this family doesn't use.
  if (airless.value) return Object.keys(clover.state.value.now?.lights?.flowers ?? {}).length ? noSensor : neither
  const one = air.value.is === 'silent' && reached.value ? silentSay(air.value.at, now.value, local.value) : airSay(heard.value, now.value, family.value.room, local.value, reached.value, whose.value)
  if (one.more || one.outside || air.value.is !== 'now' || !pasts.value.day) return one
  const change = changeIn(pasts.value.day, now.value)
  return change ? { ...one, more: changedAt(change, local.value) } : one
})

// The first day of a year that Clover has only been there for the end of
export const firstDay = computed(() => {
  const { year } = pasts.value
  const first = range.value !== 'year' || !year || year.part ? 0 : year.temperatureC.findIndex((value) => value !== null)
  return first > 0 ? year!.from + first * DAY : undefined
})
export const span = said(() => {
  const one = spanAt(range.value, now.value, clover.zone.value)
  // Its picture starts then, or four weeks ago.
  return firstDay.value ? { ...one, from: Math.min(firstDay.value, one.to - 28 * DAY) } : one
})
// The lowest and the highest in the picture
export const ends = computed((): Band | undefined => {
  const past = pasts.value[range.value]
  const all = past && partsOf(past[picked.value], past, span.value.from, span.value.to, 1)[0]
  return all ? [all.low, all.high] : undefined
})
// How many of the three days before there's anything from. Only Hills draws them.
export const daysBehind = computed(() => {
  const { week } = pasts.value
  const { from, to } = span.value
  if (look.value !== 'hills' || range.value !== 'day' || !week) return 0
  return partsOf(week[picked.value], week, from - 3 * DAY, to - DAY, 3).filter((one) => one).length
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
function valueOf(measure: Measure) {
  const past = pasts.value[range.value]
  const last = heard.value?.room?.[measure].value
  const back = reading.value !== undefined || (air.value.is === 'silent' && last === null)
  return back ? past && valueAt(past[measure], past, reading.value ?? rest.value, near[range.value]) : last
}
export function pieceOf(measure: Measure) {
  const value = valueOf(measure)
  return typeof value === 'number' ? figure(measure, value, local.value) : undefined
}
// What the CO₂ means. Of now, Clover says it itself.
export function freshness(): string {
  const [value, last] = [valueOf('co2Ppm'), heard.value?.room]
  if (typeof value !== 'number' || (reading.value === undefined && last?.co2Ppm.quality !== 'good')) return ''
  const isStuffy = reading.value === undefined ? last!.stuffy : value > bands(family.value.room).co2Ppm[1]
  return isStuffy ? airWords.stuffy : airWords.fresh
}
// The week is kept by the quarter of an hour.
export const timeOf = (at: number) => readingAt(range.value === 'week' ? at - (at % 900) : at, range.value, now.value, local.value)
export const airTitle = computed(() => (reading.value === undefined ? airSentence.value.big : backThen(pieceOf('temperatureC'), timeOf(reading.value), range.value)))
