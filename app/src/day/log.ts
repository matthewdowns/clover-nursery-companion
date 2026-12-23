// The entries by what they're about, and the questions Today asks of them. Times are UTC seconds.
import { childrenOf, isFeed, type Entry, type Kind, type Side, type SideSpell } from '../core/index.ts'

export type Feed = Entry<'breast' | 'bottle' | 'tube'>
export type Sleep = Entry<'sleep'>
export type Diaper = Entry<'diaper'>

// Everything here is oldest first, and about one child.
export interface Log {
  feeds: Feed[]
  sleeps: Sleep[]
  diapers: Diaper[]
  others: Entry[]
}
export const nothing: Log = { feeds: [], sleeps: [], diapers: [], others: [] }

// What belongs to a day. The rest lives in the Book, or says how the family is set up.
const daily = new Set<Kind>([
  'breast', 'bottle', 'tube', 'solids', 'pump', 'diaper', 'sleep', 'medicine', 'temperature', 'bath', 'tummy', 'note', 'custom', 'growth', 'first', 'visit',
])

// Milk for later is everybody's, and so is a note or an item that names no child. With more than one child, the app always
// names whose it is.
export const isFamilys = (one: Entry) => one.kind === 'pump' || (!one.child && (one.kind === 'note' || one.kind === 'custom'))

export const isOfDays = (one: Entry) => !one.removed && daily.has(one.kind)
export const isDaily = (one: Entry, child: number) => isOfDays(one) && (isFamilys(one) || childrenOf(one).includes(child))

export function logOf(entries: Iterable<Entry>, child: number): Log {
  const log: Log = { feeds: [], sleeps: [], diapers: [], others: [] }
  for (const one of entries) {
    if (!isDaily(one, child)) continue
    if (isFeed(one.kind)) log.feeds.push(one as Feed)
    else if (one.kind === 'sleep') log.sleeps.push(one)
    else if (one.kind === 'diaper') log.diapers.push(one)
    else log.others.push(one)
  }
  for (const list of Object.values(log) as Entry[][]) list.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
  return log
}

// A running entry has no end yet, and a moment ends as it starts.
export const endOf = (one: Entry) => (one.running ? Infinity : (one.end ?? one.at))

export const lastOf = <E extends Entry>(list: readonly E[], at: number) => list.findLast((one) => one.at <= at)
export const during = <E extends Entry>(list: readonly E[], at: number) => list.findLast((one) => one.at <= at && endOf(one) > at)

// When the last sleep ended, if they're awake. Nobody may have written that down.
export function awakeSince(log: Log, at: number): number | undefined {
  if (during(log.sleeps, at)) return undefined
  return log.sleeps.filter((one) => one.at <= at).sort((a, b) => endOf(a) - endOf(b)).at(-1)?.end
}

const spells = (feed: Feed): SideSpell[] => (feed.kind === 'breast' && feed.d.sides) || []

// The side a feed was on at a moment. After it, the one it ended on.
export function sideOf(feed: Feed, at = Infinity): Side | undefined {
  const all = spells(feed)
  return (all.findLast((one) => one.at <= at) ?? all[0])?.side
}
export const bothSides = (feed: Feed) => new Set(spells(feed).map((one) => one.side)).size > 1
export const otherSide = (side: Side): Side => (side === 'left' ? 'right' : 'left')

// The side that didn't end the last breast feed. After 12 hours nobody can say, so it's for the parent to pick.
export function nextSide(log: Log, at: number): Side | undefined {
  const last = lastOf(log.feeds.filter((one) => one.kind === 'breast'), at)
  const side = last && at - last.at < 12 * 3600 ? sideOf(last, at) : undefined
  return side && otherSide(side)
}

// What went into the last bottle or tube, for the next one to start from
export function lastMilk(log: Log, kind: 'bottle' | 'tube', at: number): { ml?: number; contents?: string } {
  const last = log.feeds.findLast((one) => one.kind === kind && one.at <= at && one.d.ml !== undefined)
  return last && last.kind !== 'breast' ? { ml: last.d.ml, contents: last.d.contents } : {}
}
