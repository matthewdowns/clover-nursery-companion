// The air and the light in the baby's room. All of it follows from the time and from who sleeps, so the same moment
// always reads the same.
import { civil, utcOf, type Zone } from '../src/core/time.ts'
import type { Room } from '../src/core/types.ts'
import { chance, drift } from './chance.ts'

export type Measure = Exclude<keyof Room, 'stuffy' | 'airedAt'>
export const measures: readonly Measure[] = ['co2Ppm', 'temperatureC', 'humidityPercent', 'vocIndex', 'noxIndex', 'lux']
export type Air = Record<Measure, number>

export interface Days {
  zone: Zone
  sleeps: readonly (readonly [from: number, to: number])[]
  airings: readonly number[] // When someone opened the window
  warmth: number // How warm they keep it, in °C
}

const openFor = 1200 // Seconds

// They open the window for a while each morning. This is the last time they did, or the one some days before it.
export function morningAiring(zone: Zone, utc: number, daysBefore = 0): number {
  const { year, month, day } = civil(utc, zone)
  const on = (back: number) => utcOf(zone, year, month, day - back, 8 * 3600 + Math.floor(chance(8, Date.UTC(year, month - 1, day - back) / 86400000) * 1200))
  return on(on(0) <= utc ? daysBefore : daysBefore + 1)
}

// CO2 goes towards a level, quickly or slowly: down with the window open, up while someone sleeps behind a closed door.
const outside = { towards: 430, pace: 480 }
const closed = { towards: 1150, pace: 7200 }
const usual = { towards: 620, pace: 3600 }

interface Stretch {
  from: number
  ppm: number // As it starts
  towards: number
  pace: number
}
const reached = ({ from, ppm, towards, pace }: Stretch, utc: number) => towards + (ppm - towards) * Math.exp((from - utc) / pace)

const isAsleep = ({ sleeps }: Days, utc: number) => sleeps.some(([from, to]) => from <= utc && utc < to)

function stretches(days: Days, from: number, to: number): Stretch[] {
  // After two days nobody can tell what it started at.
  const begin = from - 2 * 86400
  const turns = [begin, ...days.sleeps.flat(), ...days.airings.flatMap((at) => [at, at + openFor])].filter((at) => at >= begin && at <= to)
  const all: Stretch[] = []
  for (const at of [...new Set(turns)].sort((a, b) => a - b)) {
    const last = all.at(-1)
    const open = days.airings.some((one) => one <= at && at < one + openFor)
    all.push({ from: at, ppm: last ? reached(last, at) : usual.towards, ...(open ? outside : isAsleep(days, at) ? closed : usual) })
  }
  return all
}

// How bright it is: dark for the night, with a small lamp while someone is up, and curtains half drawn for a nap
function lightAt(hours: number, asleep: boolean, utc: number): number {
  const night = hours >= 20 || hours < 6.75
  const wander = drift(utc, 2400, 6)
  if (asleep) return night || hours >= 19 ? 0.4 + 0.1 * wander : 25 + 6 * wander
  if (night) return 2 + 0.5 * wander
  const sun = Math.max(0, Math.sin(((hours - 7) / 10) * Math.PI))
  return 110 + 190 * sun + 25 * wander
}

// What the sensors would read at any moment from `from` to `to`
export function airOf(days: Days, from: number, to = from): (utc: number) => Air {
  const all = stretches(days, from, to)
  return (utc) => {
    const { hour, minute, second } = civil(utc, days.zone)
    const hours = hour + minute / 60 + second / 3600
    const asleep = isAsleep(days, utc)
    const since = (at: number) => (at <= utc && utc < at + 4 * 3600 ? utc - at : 0)
    const cold = days.airings.reduce((sum, at) => sum + (1 - Math.exp(-since(at) / 300)) * Math.exp(-since(at) / 2400), 0)
    const cooked = Math.max(0, hours - 17.8) // Dinner shows in the air upstairs.
    const cooking = (1 - Math.exp(-cooked / 0.1)) * Math.exp(-cooked / 0.6)
    return {
      co2Ppm: reached(all.findLast((one) => one.from <= utc) ?? all[0]!, utc) + 12 * drift(utc, 900, 1),
      temperatureC: days.warmth + 0.4 * Math.cos(((hours - 17) / 12) * Math.PI) + 0.25 * drift(utc, 5400, 2) - 1.5 * cold,
      humidityPercent: 43 + 4 * drift(utc, 10800, 3) - 7 * cold,
      vocIndex: 100 + 25 * drift(utc, 3600, 4) + 130 * cooking,
      noxIndex: 1 + 2 * cooking,
      lux: lightAt(hours, asleep, utc),
    }
  }
}
