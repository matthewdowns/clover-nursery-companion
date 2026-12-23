// Wren's days: when they wake, and what happens while they're up. Each date has its own, and it never changes. The last
// hours can move a little, so that the page looks right whatever the time is.
import { isFeed, round } from '../src/core/kinds.ts'
import { civil, utcOf, type Zone } from '../src/core/time.ts'
import type { Kind, Side, SideSpell } from '../src/core/types.ts'
import { chances } from './chance.ts'

export interface Care {
  kind: Kind
  from: number
  to?: number
  by: number
  child?: number[]
  assumed?: string[]
  d: { sides?: SideSpell[] } & Record<string, unknown>
}

export interface Habits {
  feeds: 'both' | 'bottle' | 'tube'
  pace: 'usual' | 'busy' | 'newborn'
  twins: boolean
  metric: boolean
  born: number
  isJoHere(utc: number): boolean
}

export const mlOf = (ounces: number) => round(ounces * 29.5735295625, 1)

// The times when Wren is up, in minutes after midnight, and when a feed starts in each
type Part = 'night' | 'dawn' | 'morning' | 'midday' | 'afternoon' | 'evening' | 'late'
type Up = [part: Part, from: number, to: number, feeds: readonly number[]]
const nights: Up[] = [['night', 165, 200, [5]], ['dawn', 320, 344, [4]]]
const fourNaps: Up[] = [
  ...nights, ['morning', 405, 485, [6]], ['midday', 550, 635, [6]], ['midday', 710, 795, [8]], ['afternoon', 890, 980, [8]],
  ['evening', 1020, 1200, [12, 90, 153]], ['late', 1400, 1432, [5]],
]
const threeNaps: Up[] = [
  ...nights, ['morning', 405, 495, [6]], ['midday', 590, 680, [6]], ['afternoon', 800, 900, [8]],
  ['evening', 1010, 1200, [8, 90, 163]], ['late', 1400, 1432, [5]],
]
const twiceAsOften: Up[] = [
  ...nights, ['morning', 405, 485, [6, 48]], ['midday', 550, 635, [6, 48]], ['midday', 710, 795, [6, 48]], ['midday', 890, 980, [6, 50]],
  ['evening', 1020, 1200, [5, 50, 95, 152]], ['late', 1400, 1432, [5]],
]
// The first days: every two or three hours, and nearly without a break in the evening
const newborn: Up[] = [20, 165, 330, 480, 610, 740, 880, 1000, 1075, 1150, 1230, 1335].map((from) => ['late', from, from + 40, [4]])

const other = (side: Side): Side => (side === 'left' ? 'right' : 'left')
const minute = 60

export function daysOf(zone: Zone, from: number, to: number, habits: Habits): Care[] {
  const { year, month, day } = civil(from, zone)
  const up: { from: number; to: number; events: Care[] }[] = []
  const around: Care[] = []
  for (let i = -1; i * 86400 <= to - from + 2 * 86400; i++) {
    const date = Date.UTC(year, month - 1, day + i) / 86400000
    const at = (minutes: number) => utcOf(zone, year, month, day + i, Math.round(minutes * minute))
    const today = chances(10, date)
    const plan = habits.pace === 'newborn' ? newborn : habits.pace === 'busy' ? twiceAsOften : today() < 0.35 ? threeNaps : fourNaps
    let side: Side = date % 2 ? 'left' : 'right'
    plan.forEach(([part, start, end, feeds], nth) => {
      const r = chances(11, date, nth)
      if (part === 'dawn' && r() > 0.6) return
      const begins = at(start + 14 * r() - 7)
      const jo = habits.isJoHere(begins)
      const events: Care[] = []
      for (const [n, offset] of feeds.entries()) {
        const fed = feed(begins + (offset + 3 * r()) * minute, part, side, r, habits, jo)
        side = other(fed[0]!.d.sides?.at(-1)?.side ?? other(side))
        const done = Math.max(...fed.map((one) => one.to ?? one.from))
        // One diaper for each time they're up, and two in the evening. Fewer in the first days.
        const none = (n > 0 && n < feeds.length - 1) || (habits.pace === 'newborn' && r() < 0.4)
        const changed = none ? [] : diapers(r() < 0.3 ? fed[0]!.from - 150 : done + 240 * r() + 60, part, r, habits, jo)
        events.push(...fed, ...changed)
      }
      if (habits.pace === 'usual') events.push(...extras(begins, part, date, r, habits, jo))
      const whole = events.map((one) => ({ ...one, from: Math.round(one.from), ...(one.to === undefined ? {} : { to: Math.round(one.to) }) }))
      up.push({ from: begins, to: Math.max(begins + (end - start) * minute, ...whole.map((one) => (one.to ?? one.from) + 90)), events: whole })
    })
    if (habits.pace === 'newborn' || habits.feeds === 'bottle' || today() < 0.2) continue
    for (const start of habits.feeds === 'tube' ? [525, 865, 1232] : [1232]) {
      const [left, right] = [today, today].map((r) => amount(1.25, 2.25, r, habits))
      const begins = at(start + 8 * today())
      around.push({ kind: 'pump', from: begins, to: begins + Math.round((13 + 5 * today()) * minute), by: 1, d: { leftMl: left, rightMl: right, kept: true } })
    }
  }
  // When the clocks change, two times to be up can meet.
  const turns = up.sort((a, b) => a.from - b.from).filter((one, i) => !i || one.from > up[i - 1]!.to + 600)
  const asleep = turns.slice(1).flatMap((one, i) => sleeps(turns[i]!.to, one.from, zone, habits))
  return [...turns.flatMap((one) => one.events), ...around, ...asleep]
    .filter((one) => one.from >= from && one.from <= to && one.from > habits.born + 2400)
    .sort((a, b) => a.from - b.from)
}

// What someone reads off a bottle: quarter ounces, or 5 ml
function amount(least: number, most: number, r: () => number, { metric }: Habits): number {
  const ounces = least + r() * (most - least)
  return metric ? 5 * Math.round(mlOf(ounces) / 5) : mlOf(Math.round(ounces * 4) / 4)
}

function feed(at: number, part: Part, side: Side, r: () => number, habits: Habits, jo: boolean): Care[] {
  const from = Math.round(at)
  const by = jo ? 3 : r() < 0.5 ? 2 : 1
  const bottle = (child?: number[]): Care => {
    const contents = habits.feeds === 'bottle' ? 'formula' : 'milk'
    const ml = amount(3, 4.5, r, habits)
    // Some were put in with one tap, with the amount from last time.
    return {
      kind: 'bottle', from, to: from + (9 + 8 * r()) * minute, by: habits.feeds === 'bottle' ? by : jo ? 3 : 2, child,
      d: { ml, contents }, ...(r() < 0.15 ? { assumed: ['ml'] } : {}),
    }
  }
  if (habits.feeds === 'bottle') return [bottle()]
  if (habits.feeds === 'tube') {
    const tube: Care = { kind: 'tube', from, to: from + (18 + 8 * r()) * minute, by, d: { ml: amount(1.5, 2, r, habits), contents: 'milk' } }
    if (part !== 'midday' && part !== 'afternoon') return [tube]
    // They're learning, a little at a time.
    const first: Care = { ...bottle(), to: from + 8 * minute, d: { ml: amount(0.5, 1, r, habits), contents: 'milk' } }
    return [first, { ...tube, from: from + 10 * minute, to: tube.to! + 10 * minute }]
  }
  if (!habits.twins && (jo || (part === 'late' && habits.pace !== 'newborn' && r() < 0.7))) return [bottle()]
  const slow = habits.pace === 'newborn' ? 1.3 : part === 'night' || part === 'dawn' ? 0.8 : 1
  const turn = from + Math.round((8 + 6 * r()) * slow * minute)
  const sides: SideSpell[] = [{ side, at: from, end: turn }]
  if (r() < 0.8) sides.push({ side: other(side), at: turn + 40, end: turn + 40 + Math.round((5 + 5 * r()) * slow * minute) })
  const breast: Care = { kind: 'breast', from, to: sides.at(-1)!.end, by: 1, d: { sides } }
  if (!habits.twins) return [breast]
  // One at the breast and one with a bottle, and the other way round next time
  const [first, second] = r() < 0.5 ? [1, 2] : [2, 1]
  return [{ ...breast, child: [first] }, { ...bottle([second]), from: from + 90 }]
}

function diapers(at: number, part: Part, r: () => number, { born, twins, pace }: Habits, jo: boolean): Care[] {
  const by = jo ? 3 : r() < (part === 'evening' || part === 'late' ? 0.65 : 0.4) ? 2 : 1
  const hours = (at - born) / 3600
  const colour = pace === 'newborn'
    ? hours < 34 ? 'black' : hours < 58 ? 'green' : hours < 76 ? 'brown' : 'yellow'
    : r() < 0.8 ? 'yellow' : r() < 0.5 ? 'green' : 'brown'
  const one = (): Care['d'] => {
    const kind = r()
    const size = r() < 0.4 ? {} : { size: ['small', 'medium', 'large'][Math.floor(3 * r())] }
    if (pace === 'newborn' && kind > 0.93) return { what: 'unknown' }
    if (kind > 0.95) return {} // Nobody said which.
    if (kind < 0.5) return { what: 'wet', ...size }
    return { what: kind < 0.75 ? 'both' : 'dirty', colour, ...size, ...(r() < 0.04 ? { rash: true } : {}) }
  }
  const from = Math.round(at)
  if (!twins) return [{ kind: 'diaper', from, by, d: one() }]
  return [1, 2].map((child) => ({ kind: 'diaper', from: from + 200 * (child - 1), by, child: [child], d: one() }))
}

function extras(begins: number, part: Part, date: number, r: () => number, { metric, twins }: Habits, jo: boolean): Care[] {
  const parent = r() < 0.5 ? 1 : 2
  const by = jo ? 3 : parent
  const child = twins ? { child: [1, 2] } : {}
  const from = begins + 44 * minute
  if (part === 'morning') {
    const vitamin = { name: 'Vitamin D', ...(metric ? { amount: '10', unit: 'µg' } : { amount: '400', unit: 'IU' }), givenBy: parent }
    const at = from + 200 * r()
    // Medicine is never for both.
    return twins ? [1, 2].map((one) => ({ kind: 'medicine' as const, from: at + one, by: parent, child: [one], d: vitamin })) : [{ kind: 'medicine', from: at, by: parent, d: vitamin }]
  }
  if (part === 'evening' && date % 3 === 0) {
    return [{ kind: 'bath', from: begins + 118 * minute, to: begins + (130 + 4 * r()) * minute, by: 2, ...child, d: {} }]
  }
  if (part === 'afternoon' && !jo && r() < 0.5) return [{ kind: 'custom', from, to: from + (28 + 8 * r()) * minute, by, ...child, d: {} }]
  if ((part === 'midday' && r() < 0.6) || part === 'afternoon') {
    return [{ kind: 'tummy', from, to: from + (4 + 5 * r()) * minute, by, ...child, d: {} }]
  }
  return []
}

// Each time to be up ends with a sleep, until the next one begins.
function sleeps(from: number, to: number, zone: Zone, { metric, twins, isJoHere }: Habits): Care[] {
  const r = chances(12, Math.round(from / 3600))
  const { hour } = civil(from, zone)
  const naps = metric ? ['Cot', 'Pram', 'Sling'] : ['Crib', 'Stroller', 'Sling']
  const place = hour >= 19 || hour < 6 ? naps[0] : naps[Math.floor(4 * r())]
  const by = isJoHere(from) ? 3 : r() < 0.45 ? 2 : 1
  const one: Care = { kind: 'sleep', from: Math.round(from), to, by, d: place ? { place } : {} }
  if (!twins) return [one]
  return hour >= 19 ? [{ ...one, child: [1, 2] }] : [{ ...one, child: [1] }, { ...one, from: one.from + 400, to: to - 500, child: [2] }]
}

// ---- The moment the page is opened ----

// How it looks at a moment, in seconds
export interface Moment {
  fed: number // Since the last feed started
  done: number // Since it ended. Negative while it runs.
  slept: number | null // Since they fell asleep, or null while they're up
  hours: number // Of the day, such as 13.5
}

// The last hour moves by `shift`, and what's eleven hours old or more stays where it was.
const moved = (at: number, shift: number) => (time: number) =>
  Math.round(time - shift * Math.min(1, Math.max(0, (11 * 3600 - (at + shift - time)) / 36000)))

function momentAt(events: readonly Care[], at: number, shift: number, zone: Zone): Moment | null {
  const now = at + shift
  const to = moved(at, shift)
  const last = events.findLast((one) => isFeed(one.kind) && one.from <= now)
  const asleep = events.findLast((one) => one.kind === 'sleep' && one.from <= now && now < one.to!)
  const { hour, minute: minutes } = civil(at, zone)
  return last ? { fed: at - to(last.from), done: at - to(last.to ?? last.from), slept: asleep ? at - to(asleep.from) : null, hours: hour + minutes / 60 } : null
}

// Moves the last hours as little as it takes for the moment to be as `fits` wants it.
export function settled(events: readonly Care[], at: number, zone: Zone, fits: (moment: Moment) => boolean): Care[] {
  const recent = events.filter((one) => Math.abs(one.from - at) < 2 * 86400)
  const steps = Array.from({ length: 361 }, (_, i) => (i % 2 ? -1 : 1) * Math.ceil(i / 2) * minute)
  const shift = steps.find((one) => {
    const moment = momentAt(recent, at, one, zone)
    return moment !== null && fits(moment)
  }) ?? 0
  return shifted(events, at, shift)
}

export function shifted(events: readonly Care[], at: number, shift: number): Care[] {
  const to = moved(at, shift)
  return events.map((one) => ({
    ...one,
    from: to(one.from),
    ...(one.to === undefined ? {} : { to: to(one.to) }),
    d: one.d.sides ? { ...one.d, sides: one.d.sides.map(({ side, at: begun, end }) => ({ side, at: to(begun), end: to(end!) })) } : one.d,
  }))
}
