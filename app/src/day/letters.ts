// When a letter opens, and who it's for
import { civil, utcOf, type Child, type Entry, type Zone } from '../core/index.ts'
import { isTheirs } from './log.ts'
import { isQuiet, nextTurn, type Quiet } from './night.ts'

type Letter = Entry<'letter'>

// One without a date was open from the start.
export const isOpen = ({ d }: Letter, now: number) => (d.opens ?? 0) <= now
// It opened by itself, and nobody has read it yet.
export const arrived = (one: Letter, now: number) => !!one.d.opens && isOpen(one, now) && !one.d.openedAt
// A letter has the name of whoever it's for. It's yours unless that's another parent, so the children's are for each of you.
export const isFor = ({ d }: Letter, others: readonly string[]) => !d.to || !others.includes(d.to)

// All of them: folded, the next to open first, and read, the last written first. One that another parent wrote to you
// stays a surprise until it opens.
export function lettersOf(entries: readonly Entry[], me: { number: number; name: string } | undefined, now: number) {
  const all = entries.filter((one): one is Letter => one.kind === 'letter' && (isOpen(one, now) || !isTheirs(one, me?.number) || one.d.to !== me?.name))
  const waits = (one: Letter) => !isOpen(one, now) || arrived(one, now)
  return { folded: all.filter(waits).sort((a, b) => a.d.opens! - b.d.opens!), read: all.filter((one) => !waits(one)) }
}

const morning = 8 * 3600
type Born = Pick<Child, 'born' | 'due'>

// The morning a child turns this old. Before the birth, it counts from the day they're due.
export function birthdayAt({ born, due }: Born, years: number, zone: Zone): number | undefined {
  const [year, month = 1, day = 1] = (born ?? due)?.split('-').map(Number) ?? []
  return year ? utcOf(zone, year + years, month, day, morning) : undefined
}
// How old they turn on the day it opens, or 0 if that's another day
export function yearsAt(child: Born, opens: number, zone: Zone): number {
  const years = civil(opens, zone).year - Number((child.born ?? child.due)?.slice(0, 4))
  return years > 0 && birthdayAt(child, years, zone) === opens ? years : 0
}
function morningOf(date: string, zone: Zone): number | undefined {
  const [year, month, day] = date.split('-').map(Number)
  return year && month && day ? utcOf(zone, year, month, day, morning) : undefined
}

// For whoever is up tonight
function nextNight(now: number, zone: Zone, quiet: Quiet): number {
  if (quiet.quietStartMinute !== quiet.quietEndMinute) return nextTurn(now, zone, quiet)
  const { year, month, day, hour } = civil(now, zone)
  return utcOf(zone, year, month, day + (hour < 22 ? 0 : 1), 22 * 3600)
}

// ---- Choosing a day ----

export type Way = 'age' | 'date' | 'night' | 'now'
export interface Wish {
  way: Way
  years: number
  date: string // 2027-03-14
}
interface Around {
  child: Born | undefined // Whoever it's for, unless that's a parent
  paused: boolean // Nobody speaks of ages then.
  now: number
  zone: Zone
  quiet: Quiet
}
export const oldest = 30

// The ways it can open, the one that's meant, and when that is. It's 0 for right away, and for a day that has gone by.
export function opening({ way, years, date }: Wish, { child, paused, now, zone, quiet }: Around) {
  const least = child && !paused ? [1, 2, 3, 4, 5].find((n) => (birthdayAt(child, n, zone) ?? 0) > now) : undefined
  const ways: Way[] = [...(least ? ['age' as const] : []), ...(child || isQuiet(now, zone, quiet) ? [] : ['night' as const]), 'date', 'now']
  const is = ways.includes(way) ? way : ways[0]!
  const at = Math.max(years, least ?? 1)
  const opens = is === 'age' ? birthdayAt(child!, at, zone)! : is === 'date' ? morningOf(date, zone) ?? 0 : is === 'night' ? nextNight(now, zone, quiet) : 0
  return { ways, way: is, years: at, least: least ?? 1, opens: opens > now ? opens : 0 }
}
