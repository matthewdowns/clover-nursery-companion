// A timer is an entry with a start and no end. Clover keeps it, and phones only draw it.
import { isFeed } from './kinds.ts'
import { sidesOf } from './model.ts'
import type { Entry, SideSpell } from './types.ts'

// Whole minutes. Never below zero, as when another phone's clock is ahead.
export const minutesBetween = (from: number, to: number) => Math.max(0, Math.floor((to - from) / 60))

// Once it's over it counts from minute to minute, so that "11:23 to 12:43" is never 1 h 19 min.
export const minutesFrom = (at: number, end: number) => Math.floor(end / 60) - Math.floor(at / 60)

export const elapsedMinutes = ({ at, end }: { at: number; end?: number | undefined }, now: number) => (end === undefined ? minutesBetween(at, now) : minutesFrom(at, end))

// Seconds on each side. The open side counts up to `now`.
export function sideSeconds(entry: Entry, now: number): { left: number; right: number } {
  const out = { left: 0, right: 0 }
  for (const one of sidesOf(entry)) out[one.side] += Math.max(0, (one.end ?? entry.end ?? now) - one.at)
  return out
}

// How long until it's worth asking "Still feeding?". It's only ever a question: nothing ends by itself.
const askAfter = (entry: Entry) => (entry.kind === 'sleep' ? 14 : isFeed(entry.kind) || entry.kind === 'pump' ? 1 : Infinity)

export const maybeForgotten = (entry: Entry, now: number) =>
  entry.running === true && now - entry.at >= askAfter(entry) * 3600

// The sides of a feed whose start or end was moved, so that they still fill it.
export function sidesWithin(sides: SideSpell[], at: number, end: number | undefined): SideSpell[] {
  const kept = sides.filter((one) => (one.end === undefined || one.end > at) && (end === undefined || one.at < end))
  if (!kept.length) {
    // The feed was moved clear of all of them. Keep the side it started on.
    const first = sides[0]
    return first ? [{ side: first.side, at, ...(end === undefined ? {} : { end }) }] : []
  }
  return kept.map((one, i) => {
    const from = i === 0 ? at : one.at
    const to = i < kept.length - 1 ? one.end : end
    return { side: one.side, at: from, ...(to === undefined ? {} : { end: to }) }
  })
}
