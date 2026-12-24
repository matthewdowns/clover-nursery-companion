// What passes between the parents, worked out from the log
import { childrenOf, civil, type Entry, type Zone } from '../core/index.ts'
import { isTheirs } from './log.ts'
import { isCare, isUp } from './news.ts'
import type { Quiet } from './night.ts'

const HOUR = 3600

export type Between =
  | { is: 'turn'; turn: Entry<'turn'>; at: number } // It's yours, and nobody has it yet.
  | { is: 'waits'; turn: Entry<'turn'>; at: number } // You passed it on.
  | { is: 'taken'; turn: Entry<'turn'>; at: number } // Somebody took over, you or another.
  | { is: 'heart'; heart: Entry<'heart'>; at: number }

// The last thing one of you said to the other. `entries` are the newest first. A turn that waits for you always wins.
export function between(entries: readonly Entry[], me: number | undefined, now: number): Between | undefined {
  const turn = entries.find((one) => one.kind === 'turn')
  const heart = entries.find((one) => one.kind === 'heart' && isTheirs(one, me))
  const all: Between[] = []
  if (turn?.kind === 'turn') {
    const { takenAt, text } = turn.d
    const theirs = isTheirs(turn, me)
    const isNew = now - turn.at < 24 * HOUR
    if (isNew && theirs && !takenAt) return { is: 'turn', turn, at: turn.at }
    if (isNew && !takenAt) all.push({ is: 'waits', turn, at: turn.at })
    // What they wrote, such as where the bottle is, is still needed once it's yours.
    if (takenAt && now - takenAt < (text && theirs ? 48 : 6) * HOUR) all.push({ is: 'taken', turn, at: takenAt })
  }
  if (heart?.kind === 'heart' && now - heart.at < 48 * HOUR) all.push({ is: 'heart', heart, at: heart.at })
  return all.sort((a, b) => b.at - a.at)[0]
}

export interface Milk {
  fridge: number // Millilitres. What nobody said where it is counts as being in the fridge.
  freezer: number
}
export interface Ready {
  medicines: Entry<'medicine'>[] // Of the past 24 hours: child by child, the newest first
  milk: Milk
  pinned: Entry<'note'>[]
}

// What whoever takes over needs, beside the last feed, diaper and sleep
export function readyOf(entries: readonly Entry[], now: number): Ready {
  const ready: Ready = { medicines: [], milk: { fridge: 0, freezer: 0 }, pinned: [] }
  for (const one of entries) {
    if (one.at > now) continue
    if (one.kind === 'medicine' && now - one.at < 24 * HOUR) ready.medicines.push(one)
    if (one.kind === 'milk' && one.d.state === 'ready' && one.d.ml && (one.d.until ?? Infinity) > now) ready.milk[one.d.where === 'freezer' ? 'freezer' : 'fridge'] += one.d.ml
    if (one.kind === 'note' && one.d.pinned && one.note) ready.pinned.push(one)
  }
  ready.medicines.sort((a, b) => childrenOf(a)[0]! - childrenOf(b)[0]!)
  return ready
}

interface Then {
  entries: readonly Entry[]
  me: number | undefined
  now: number
  quiet: Quiet
  zone: Zone
}
// What the notes in Today counted, the newest first: a whole night, or what the others did since `from`.
export function sinceThen(from: number, { entries, me, now, quiet: { quietStartMinute, quietEndMinute }, zone }: Then): { night: boolean; entries: Entry[] } {
  const { hour, minute } = civil(from, zone)
  const long = ((quietEndMinute - quietStartMinute + 1440) % 1440) * 60
  const night = long > 0 && hour * 60 + minute === quietStartMinute && now >= from + long
  return { night, entries: entries.filter((one) => one.at >= from && (night ? isUp(one) && one.at < from + long : isCare(one) && isTheirs(one, me) && one.at <= now)) }
}
