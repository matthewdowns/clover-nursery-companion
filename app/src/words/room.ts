// What the room's sheets say: the air, its history, and the lights
import { civil, type Flower, type FlowerName, type Lights, type Now } from '../core/index.ts'
import { clockTime, inWords, long, shortDate, weekday, when, type Local, type Piece } from './time.ts'

// ---- The air ----

export const measures = ['temperatureC', 'humidityPercent', 'co2Ppm'] as const
export type Measure = (typeof measures)[number]
export type Band = readonly [low: number, high: number]
export const measureWords: Record<Measure, string> = { temperatureC: 'Temperature', humidityPercent: 'Humidity', co2Ppm: 'CO₂' }

const fahrenheit = (celsius: number) => Math.round(celsius * 1.8 + 32)
// As it's shown, so what's compared is what people see
const warmth = (celsius: number, { units }: Local) => (units.temperature === 'F' ? fahrenheit(celsius) : Math.round(celsius * 10) / 10)

export function figure(measure: Measure, value: number, local: Local): Piece {
  if (measure === 'temperatureC') return { n: String(warmth(value, local)), unit: `°${local.units.temperature}` }
  if (measure === 'humidityPercent') return { n: String(Math.round(value)), unit: '%' }
  return { n: (Math.round(value / 10) * 10).toLocaleString('en-US'), unit: 'ppm' } // It's no more exact than that.
}
const degrees = (celsius: number, local: Local) => inWords([figure('temperatureC', celsius, local)])

export interface Air {
  is: 'never' | 'waking' | 'silent' | 'old' | 'now'
  at: number // When it was read
}
// How much of what Clover last said about the air still holds. It keeps getting older while Clover can't be reached.
export function airNow(heard: Now | null, now: number): Air {
  const { temperatureC: one, co2Ppm } = heard?.room ?? {}
  if (!one || (one.quality === 'missing' && one.age === null)) return { is: co2Ppm?.quality === 'warming' ? 'waking' : 'never', at: 0 }
  const since = Math.max(0, now - (heard?.utc ?? now))
  const old = (one.age ?? Infinity) + since
  const is = one.quality === 'warming' && since <= 1800 ? 'waking' : one.value === null || old > 1800 ? 'silent' : old > 120 ? 'old' : 'now'
  return { is, at: now - old }
}

export interface AirSay {
  big: string
  more?: string
  outside?: boolean // The temperature isn't in the family's band.
}
export const silent: AirSay = { big: 'Clover can’t hear from its air sensor.', more: 'Everything else works.' }
export const neither: AirSay = { big: 'This Clover has no air sensor and no lights.' }
const unreached = 'Clover is out of reach.'

// The one sentence that answers how the room is. `reached` is whether this phone can hear Clover at all.
export function airSay(heard: Now | null, now: number, band: Band, local: Local, reached: boolean): AirSay {
  const { is, at } = airNow(heard, now)
  const { temperatureC, co2Ppm, stuffy } = heard?.room ?? {}
  if (!temperatureC || !co2Ppm) return { big: unreached }
  const about = temperatureC.value === null ? '' : `${temperatureC.quality === 'reduced' ? 'About ' : ''}${degrees(temperatureC.value, local)}`
  if (!reached && is !== 'now') return { big: unreached, ...(about ? { more: `It was ${about} at ${clockTime(at, local)}.` } : {}) }
  if (is === 'waking') return { big: 'The air sensor is waking up.', more: 'That takes less than a minute.' }
  if (is === 'silent' || is === 'never') return silent
  if (is === 'old') return { big: `${about} at ${clockTime(at, local)}.` }
  const [value, low, high] = [temperatureC.value!, ...band].map((one) => warmth(one, local)) as [number, number, number]
  const outside = value > high || value < low
  if (stuffy) {
    const big = outside ? `Getting stuffy, and ${value > high ? 'warm' : 'cool'}.` : 'Getting stuffy.'
    return { big, more: 'A window or an open door would freshen it, if the air outside is good.', outside }
  }
  if (outside) return { big: `${value > high ? 'Warmer' : 'Cooler'} than you like it.\n${about} at the wall.`, outside }
  const more = temperatureC.quality === 'reduced' ? { more: 'The air sensor is less sure than usual.' } : {}
  return { big: `${co2Ppm.quality === 'good' ? 'Fresh enough.\n' : ''}${about} at the wall.`, ...more }
}

export const changedAt = (utc: number, local: Local) => `Something in the air changed at ${clockTime(utc, local)}. Paint, cleaning or cooking can do that.`
export const toCheck = (names: readonly string[]) => `To check ${names.filter(Boolean).join(' or ') || 'the baby'}, feel their chest or the back of their neck.`
export const notDetected = 'Clover doesn’t detect carbon monoxide, smoke or gas. Keep your alarms.'

export function bandSay(measure: Measure, [low, high]: Band, local: Local) {
  if (measure === 'co2Ppm') return `Stuffy above ${inWords([figure(measure, high, local)])}`
  if (measure === 'humidityPercent') return `Suggested: ${low} to ${percent(high)}`
  return `You like ${warmth(low, local)} to ${warmth(high, local)}\u00a0°${local.units.temperature}`
}

export const ranges = ['day', 'week', 'year'] as const
export type Range = (typeof ranges)[number]
export const rangeWords: Record<Range, string> = { day: 'Day', week: 'Week', year: 'Year' }
export const lastWords: Record<Range, string> = { day: 'The last day', week: 'The last week', year: 'The last year' }
export const longer = 'Longer'
export const asList = 'As a list'
export const waking = 'Waking up'
export const noReading = 'No reading'
export const noHistory = (reached: boolean) =>
  reached ? 'That part of the past didn’t come through. It’s asked for again in a minute.' : 'The last day, week and year are on Clover itself, so they’re out of reach too.'

// A minute of the last day, a quarter of an hour in the week, or a day in the year
export const readingAt = (utc: number, range: Range, now: number, local: Local) =>
  range === 'day' ? clockTime(utc, local) : range === 'week' ? when(utc, now, local) : `${shortDate(utc, local)}, on average`
// A whole hour, a day of the week, or a date
export function markSay(utc: number, range: Range, local: Local): string {
  if (range === 'week') return weekday(utc, local)
  if (range === 'year') return shortDate(utc, local)
  const { hour } = civil(utc, local.zone)
  return !local.twelve ? clockTime(utc, local) : hour % 12 ? `${hour % 12} ${hour < 12 ? 'am' : 'pm'}` : hour ? 'noon' : 'midnight'
}
// Which hour, day or four weeks a line of the list is about
export const stretchSay = (from: number, to: number, range: Range, local: Local) =>
  range === 'day' ? markSay(from, range, local) : range === 'week' ? `${weekday(from, local)}, ${shortDate(from, local)}` : `${shortDate(from, local)} to ${shortDate(to - 1, local)}`
export const onAverage = 'On average'
export const lastHeard = (utc: number, now: number, local: Local) => `Last heard at ${when(utc, now, local)}`
export const sinceSay = (utc: number, range: Range, local: Local) => `Since ${range === 'day' ? clockTime(utc, local) : weekday(utc, local)}`
export const readingSay = (at: string, value: Piece | undefined) => `${value ? inWords([value]) : noReading}, ${at}`

// ---- The lights ----

export const noLights = 'This Clover has no lights.'
export const lightsTitle = 'Lights'
export type Which = FlowerName | 'both'
export const whichWords: Record<Which, string> = { left: 'Left', both: 'Both', right: 'Right' }
export const flowerName = (name: FlowerName, only: boolean) => (only ? 'Flower' : `${whichWords[name]} flower`)
export const which = 'Which flower'
export const brightness = 'Brightness'
export const scene = 'Light'
export const sceneWords: Record<Flower['scene'], string> = { off: 'Off', night: 'Night light', steady: 'Steady', breathing: 'Breathing' }
export const lightColor = 'Color'
export const warmWords = { candle: 'Candle', honey: 'Honey', amber: 'Amber' }
export const offIn = 'Off in'
export const offTimes = [15, 30, 60] as const
export const timeSay = (minutes: number) => (minutes === 60 ? '1 hour' : long(minutes))

export const percent = (level: number) => `${level}%`
export const levelSay = ({ scene, level }: Flower) => (scene === 'off' ? sceneWords.off : percent(level))

// What the flowers are set to
export function lampSay({ left, right }: Lights['flowers']): string {
  if (right && (left.scene !== right.scene || levelSay(left) !== levelSay(right))) return `Left ${levelSay(left).toLowerCase()}, right ${levelSay(right).toLowerCase()}`
  if (left.scene === 'off') return right ? 'Both off' : sceneWords.off
  return `${left.scene === 'steady' ? (right ? 'Both' : 'On') : sceneWords[left.scene]} at ${percent(left.level)}`
}

const kept = { night: 'Night keeps them low.', cap: 'They’re as bright as they go.', supply: 'The charger can’t give them more.' }
// Why the flowers don't show what they're set to
export function limitSay({ flowers, limitedBy }: Lights): string {
  const all = Object.values(flowers)
  if (all.some((one) => one.why === 'feeding')) return 'The glow is for the feed.'
  const held = all.filter((one) => one.scene !== 'off' && one.showing && one.showing < one.level).map((one) => one.showing)
  if (!limitedBy || !held.length) return ''
  return limitedBy === 'night' ? `${kept.night} ${percent(Math.max(...held))} for now.` : kept[limitedBy]
}
export const waitingFor = 'Waiting for Clover'
export const lampAway = 'Out of reach. The lights stay as they are.'
export const shortAway = 'Out of reach'
export const lampFailed = 'That didn’t reach Clover.'
