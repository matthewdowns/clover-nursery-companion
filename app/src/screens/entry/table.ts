// The hours of a day to fill in, each in four quarters
import type { Entry, NewEntry, Side, Zone } from '../../core/index.ts'
import { lastMilk, type Log } from '../../day/log.ts'

export const quarter = 900
const hour = 3600
const least = 4 // Hours to show, even if somebody logged a moment ago
export const most = 24

const hourOf = (utc: number, zone: Zone) => utc - (((utc + zone.offsetAt(utc)) % hour) + hour) % hour

// The first moment of each hour, from the last thing that was logged until now, and some more hours if asked
export function hoursSince(entries: readonly Entry[], now: number, zone: Zone, more = 0): number[] {
  const last = entries.reduce((late, one) => Math.max(late, one.end ?? one.at), 0)
  const from = Math.max(Math.min(last, now - (least - 1) * hour) - more * hour, now - (most - 1) * hour)
  const all: number[] = []
  for (let at = hourOf(from, zone); at <= now; at += hour) all.push(at)
  return all
}

// All the hours of a day, as far as it has come
export function hoursOf({ from, to }: { from: number; to: number }, now: number, zone: Zone): number[] {
  const all: number[] = []
  for (let at = hourOf(from, zone); at < Math.min(to, now + 1); at += hour) all.push(at)
  return all
}

// What began in this quarter, and whether they slept in it
export const startedIn = <E extends Entry>(entries: readonly E[], at: number) => entries.filter((one) => one.at >= at && one.at < at + quarter)
export const sleptIn = (sleeps: readonly Entry<'sleep'>[], at: number, now: number) => sleeps.some((one) => one.at < at + quarter && (one.running ? now : one.end ?? one.at) > at)

// A bottle holds what the last one did, until someone says what was in it.
export function likeLast(log: Log, kind: 'bottle' | 'tube', at: number) {
  const { ml, contents } = lastMilk(log, kind, at)
  const d = { ...(ml === undefined ? {} : { ml }), ...(contents ? { contents } : {}) }
  const assumed = Object.keys(d)
  return { d, ...(assumed.length ? { assumed } : {}) }
}

export type Put = Side | 'bottle' | 'tube' | 'sleep' | 'wet' | 'dirty' | 'both'
export function putAt(what: Put, at: number, end?: number): NewEntry {
  switch (what) {
    case 'left':
    case 'right': return { kind: 'breast', at, d: { sides: [{ side: what, at, end: at }] } } // Nobody said how long.
    case 'bottle':
    case 'tube': return { kind: what, at, d: {} }
    case 'sleep': return { kind: 'sleep', at, ...(end === undefined ? { running: true } : { end }), d: {} }
    default: return { kind: 'diaper', at, d: { what } }
  }
}
