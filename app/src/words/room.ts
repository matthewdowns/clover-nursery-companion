// What the room's sheets say: the air, its history, and the lights
import { civil, type Flower, type FlowerColour, type FlowerName, type Lights, type Now } from '../core/index.ts'
import { of } from './children.ts'
import { upper } from './entries.ts'
import { clockTime, hourSay, inWords, long, shortDate, weekday, when, type Local, type Piece } from './time.ts'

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

// Who chose the band. Until the family does, it's what's suggested where they live, and a helper reads the family's.
export type Whose = 'your' | 'the family’s' | 'the suggested'
export const changeRange = 'Change'

export interface AirSay {
  big: string
  more?: string
  outside?: 'above' | 'below' | undefined // The temperature isn't in the family's band.
}
const restart = 'Restart the box in Settings, under Clover box'
export const silentSay = (at: number, now: number, local: Local): AirSay =>
  ({ big: 'Air sensor not responding', more: at > 0 ? `Last reading ${when(at, now, local)}. ${restart}.` : restart })
export const neither: AirSay = { big: 'No air sensor or lights connected', more: 'If your Clover box has them, check their plugs inside it' }
export const noSensor: AirSay = { big: 'No air sensor connected', more: 'If your Clover box has one, check its plug inside it' }
const unreached = 'The Clover box is offline'

// The one sentence that answers how the room is. `reached` is whether this phone can hear Clover at all.
export function airSay(heard: Now | null, now: number, band: Band, local: Local, reached: boolean, whose: Whose = 'your'): AirSay {
  const { is, at } = airNow(heard, now)
  const { temperatureC, co2Ppm, stuffy } = heard?.room ?? {}
  if (!temperatureC || !co2Ppm) return { big: unreached }
  const about = temperatureC.value === null ? '' : `${temperatureC.quality === 'reduced' ? 'about ' : ''}${degrees(temperatureC.value, local)}`
  if (!reached && is !== 'now') return { big: unreached, ...(about ? { more: `Last reading: ${about} at ${clockTime(at, local)}` } : {}) }
  if (is === 'waking') return { big: 'Air sensor warming up', more: 'This takes less than a minute' }
  if (is === 'silent' || is === 'never') return silentSay(at, now, local)
  if (is === 'old') return { big: `Room ${about} at ${clockTime(at, local)}`, more: 'No newer reading yet' }
  const [value, low, high] = [temperatureC.value!, ...band].map((one) => warmth(one, local)) as [number, number, number]
  const outside = value > high ? 'above' : value < low ? 'below' : undefined
  if (stuffy) {
    const big = outside ? `Stuffy and ${outside === 'above' ? 'warm' : 'cool'}` : 'Stuffy'
    return { big: `Room ${about}\n${big}`, more: 'CO₂ is high. Open a window or a door.', outside }
  }
  if (outside) return { big: `Room ${about}\n${upper(outside)} ${whose} limit`, outside }
  const more = temperatureC.quality === 'reduced' ? { more: 'Readings may be less accurate right now' } : {}
  return { big: `Room ${about}${co2Ppm.quality === 'good' ? '\nFresh air' : ''}`, ...more }
}
export const airWords = { fresh: 'fresh', stuffy: 'stuffy' }

export const changedAt = (utc: number, local: Local) => `Air quality changed at ${clockTime(utc, local)}. Paint, cleaning or cooking can cause this.`
export const notDetected = 'Clover doesn’t detect smoke, carbon monoxide or gas'

export function bandSay(measure: Measure, [low, high]: Band, local: Local, whose: Whose = 'your') {
  if (measure === 'co2Ppm') return `Stuffy above ${inWords([figure(measure, high, local)])}`
  if (measure === 'humidityPercent') return `Suggested: ${low} to ${percent(high)}`
  return `${upper(whose)} limits: ${warmth(low, local)} to ${warmth(high, local)}\u00a0°${local.units.temperature}`
}

export const ranges = ['day', 'week', 'year'] as const
export type Range = (typeof ranges)[number]
export const rangeWords: Record<Range, string> = { day: 'Day', week: 'Week', year: 'Year' }
export const lastWords: Record<Range, string> = { day: 'Last 24 hours', week: 'Last 7 days', year: 'Last 12 months' }
// What the graph shows, above it
// `first` is the day of the first reading, in a year that Clover wasn't there for from its start.
const lasts = (range: Range, local: Local, first?: number) => (first ? ` since ${shortDate(first, local)}` : `, ${lastWords[range].toLowerCase()}`)
export const graphSay = (measure: Measure, range: Range, local: Local, first?: number) => measureWords[measure] + lasts(range, local, first)
export const listTitle = (range: Range, local: Local, first?: number) => `Room${lasts(range, local, first)}`
// The year only has the average of each day.
export function endsSay(measure: Measure, [low, high]: Band, range: Range, local: Local) {
  const [least, most] = [low, high].map((one) => inWords([figure(measure, one, local)]))
  return `${range === 'year' ? 'Daily averages: lowest' : 'Lowest'} ${least === most ? `and highest ${least}` : `${least}, highest ${most}`}`
}

export const asList = 'Show as numbers'
export const asGraph = 'Show graph'
export const showDay = 'Show last 24 hours'
export const betweenSay = ([low, high]: Band, local: Local) => {
  const [least, most] = [low, high].map((one) => String(warmth(one, local)))
  const unit = `\u00a0°${local.units.temperature}`
  return least === most ? `${most}${unit} for the last 24 hours` : `Between ${least} and ${most}${unit} in the last 24 hours`
}
export const pageTitle = 'Room and lights'
export const settingsRow = 'Settings for room and lights'
export const waking = 'Warming up'
export const noReading = 'No reading'
export const noHistory = (reached: boolean) =>
  reached ? 'Can’t load the readings. Retrying…' : 'The readings show again when the Clover box is back online'

// A minute of the last day, a quarter of an hour in the week, or a day in the year
export const readingAt = (utc: number, range: Range, now: number, local: Local) =>
  range === 'day' ? clockTime(utc, local) : range === 'week' ? when(utc, now, local) : `${shortDate(utc, local)}, on average`
// A whole hour, a day of the week, or a date
export function markSay(utc: number, range: Range, local: Local): string {
  if (range === 'week') return weekday(utc, local)
  if (range === 'year') return shortDate(utc, local)
  const { hour, minute } = civil(utc, local.zone)
  return hourSay(hour * 60 + minute, local)
}
// Which hour, day or four weeks a line of the list is about
// A day is named by its middle. Where the clocks change in between, it doesn't start at midnight here.
export function stretchSay(from: number, to: number, range: Range, local: Local): string {
  const [first, last] = range === 'day' ? [from, to] : [from + 43200, to - 43200]
  return (markSay(first, range, local) + (range === 'day' ? '' : range === 'week' ? ` ${civil(first, local.zone).day}` : ` to ${shortDate(last, local)}`))
    .replace(/ (?!to)/g, '\u00a0') // It breaks before "to", and nowhere else.
}
export const onAverage: Record<Range, string> = { day: 'Hourly average', week: 'Daily average', year: '4-week average' }
export const noneYet = 'No readings yet'
export const lastHeard = (utc: number, now: number, local: Local) => `Last reading ${when(utc, now, local)}`
export const firstHeard = (utc: number, range: Range, local: Local) => `First reading ${range === 'day' ? clockTime(utc, local) : weekday(utc, local)}`
export const readingSay = (at: string, value: Piece | undefined) => `${value ? inWords([value]) : noReading}, ${at}`

// ---- The lights ----

export const noLights = 'No lights connected'
export const showThem = 'If your Clover box has lights, show them in Settings, under Room and lights'
export const lightsTitle = 'Clover box lights'
export const lightsHere = 'Lights' // Below what the room is like
export type Which = FlowerName | 'both'
export const whichWords: Record<Which, string> = { left: 'Left', both: 'Both', right: 'Right' }
export const flowerName = (name: FlowerName, only: boolean) => (only ? 'Light' : `${whichWords[name]} light`)
export const which = 'Which light'
export const brightnessOf = (one: Which) => (one === 'both' ? brightness : `${brightness}, ${one} light`)
export const moreLight = 'Color and more'
export const brightness = 'Brightness'
export const scene = 'Kind of light'
export const sceneWords: Record<Flower['scene'], string> = { off: 'Off', steady: 'Steady', night: 'Night light', breathing: 'Fade in and out' }
export const lightColor = 'Color'
export const warmWords = { candle: 'Warm white', honey: 'Light amber', amber: 'Amber' }
export const theirColor = (name: string) => `${of(name)} color`
export const plainColor: Record<FlowerColour, string> = { marigold: 'Orange', peony: 'Pink', iris: 'Purple', cornflower: 'Blue', buttercup: 'Yellow', sage: 'Green' }
export const offIn = 'Turn off in'
export const offTimes = [15, 30, 60] as const
export const timeSay = (minutes: number) => (minutes === 60 ? '1 h' : long(minutes))

export const percent = (level: number) => `${level}%`
export const levelSay = ({ scene, level }: Flower) => (scene === 'off' ? sceneWords.off : percent(level))

// How bright it really is. Quiet hours and a weak charger hold it below what it's set to.
const isAt = (one: Flower) => (one.scene === 'off' ? 'off' : `at ${percent(one.showing && one.showing < one.level ? one.showing : one.level)} brightness`)
// What the flowers do now
export function lampSay({ left, right }: Lights['flowers']): string {
  if (right && (left.scene !== right.scene || levelSay(left) !== levelSay(right))) return `Left ${isAt(left)}, right ${isAt(right)}`
  if (left.scene === 'off') return right ? 'Both off' : sceneWords.off
  return left.scene === 'breathing' ? `${right ? 'Both fading' : 'Fading'} in and out, up to ${isAt(left).slice(3)}` : `${left.scene === 'steady' ? (right ? 'Both on' : 'On') : sceneWords[left.scene]} ${isAt(left)}`
}

export const untilOff = (two: boolean) => (two ? 'until you turn them off' : 'until you turn it off')

// What a feed has put on. It's set to off.
export function litByFeed({ left, right }: Lights['flowers']): string {
  const [isLeft, isRight] = [left.why === 'feeding', right?.why === 'feeding']
  if (!isLeft && !isRight) return ''
  const lit = isLeft && isRight ? 'Both lights are' : right ? `The ${isLeft ? 'left' : 'right'} light is` : 'The light is'
  return `${lit} on for this feed`
}

// What follows after that: when the flowers get as bright as they're set to, or why they don't. `ends` is when quiet hours do, while they last.
export function limitSay({ flowers, limitedBy }: Lights, ends?: string): string {
  const feed = litByFeed(flowers)
  if (feed) return feed
  const [left, right = left] = [flowers.left, flowers.right]
  if (!limitedBy || ![left, right].some((one) => one.scene !== 'off' && one.showing && one.showing < one.level)) return ''
  const set = left.scene === right.scene && left.level === right.level ? percent(left.level) : 'brighter'
  if (limitedBy === 'night') return ends ? `${set} after quiet hours end at ${ends}, if the room isn’t dark then` : `${set} when the room isn’t dark`
  return `not ${set}, because ${limitedBy === 'cap' ? 'of the Clover box’s power limit' : 'the charger is weak'}`
}
export const byItself = (two: boolean) => (two ? 'They turn on by themselves during feeds.' : 'It turns on by itself during feeds.')
export const duringFeeds = { off: 'for this feed', once: 'Turn off for this feed', always: 'Turn off for all feeds', isOff: 'Turned off for all feeds. You can turn it on again in Settings for room and lights.' }
export const everyNight = 'To have it on every night, go to Settings for room and lights'
export const waitingFor = 'Connecting to the Clover box…'
export const lampAway = 'The Clover box is offline. You can change the lights when it’s back online.'
export const shortAway = 'Offline'
export const lampFailed = 'The lights didn’t change. Try again.'
