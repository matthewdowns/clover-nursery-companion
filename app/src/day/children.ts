// More than one child: whom a phone looks at first, and whose buttons stand on Today
import { isFeed, type Child, type Entry, type Side } from '../core/index.ts'
import { bothSides, during, endOf, otherSide, sideOf, type Log } from './log.ts'

const DAY = 86400
const midnight = (day: string) => Date.parse(day) / 1000

// The youngest who is there. Of two born on the same day, the one who came later.
export const youngest = (all: readonly Child[]): Child | undefined =>
  all.filter((one) => one.born).sort((a, b) => midnight(b.born!) - midnight(a.born!) || (b.bornAt ?? 0) - (a.bornAt ?? 0) || b.number - a.number)[0]

// Whom a phone looks at until somebody turns to another one. While a family waits for the next baby and the others are over
// a year old, that's the one they wait for. Clover has to know them first.
export function firstInView(all: readonly Child[], now: number): Child | undefined {
  const known = all.some((one) => one.number) ? all.filter((one) => one.number) : all
  const small = youngest(known)
  const next = known.find((one) => !one.born)
  return next && (!small || now - midnight(small.born!) > 366 * DAY) ? next : small
}

// Whether what they need is still written down: in their first year, and for as long as somebody does.
export const isOpen = ({ born }: Child, { feeds, sleeps, diapers }: Log, now: number) =>
  !!born && (now - midnight(born) < 366 * DAY || [feeds, sleeps, diapers].some((all) => all.length > 0 && endOf(all.at(-1)!) > now - 3 * DAY))

// Born so close together that somebody could take one for the other
export const closeTo = (one: string | null, other: string | null) => !!one && !!other && Math.abs(midnight(one) - midnight(other)) <= 31 * DAY
export const alike = ({ born, id }: Child, all: readonly Child[]) => all.some((one) => one.id !== id && closeTo(one.born, born))

// The breasts are one person's. While one child has the left, and for an hour after, the next one gets the right.
export function sideBeside(others: readonly Log[], now: number): Side | undefined {
  const lately = others.flatMap(({ feeds }) => feeds.filter((one) => one.kind === 'breast' && one.at <= now && endOf(one) > now - 3600))
  const running = lately.filter((one) => one.running)
  // With one on each side, a third has to wait anyway.
  if (new Set(running.map(sideOf)).size > 1) return undefined
  const had = running[0] ?? lately.filter((one) => !bothSides(one)).sort((a, b) => endOf(b) - endOf(a))[0]
  const side = had && sideOf(had)
  return side && otherSide(side)
}

// What two children do together, or what's true for both. A dose or a measure is one child's own.
const together = (one: Entry) => ['bath', 'tummy', 'note'].includes(one.kind) || (one.kind === 'custom' && one.d.value === undefined)
export const alikeOf = (entry: Entry, others: readonly Entry[]) => others.filter((one) =>
  one.kind === entry.kind && (one.kind !== 'custom' || entry.kind !== 'custom' || one.d.what === entry.d.what) && (one.kind !== 'note' || one.note === entry.note))

// Whether somebody can say "the other one too" about what was just written down: it has to be possible, and not on their
// log already.
export function canJoin(did: string, entry: Entry, { feeds, sleeps, diapers, others }: Log, now: number): boolean {
  const none = (all: readonly Entry[], minutes: number) => !all.some((one) => Math.abs(one.at - entry.at) < minutes * 60)
  switch (did) {
    case 'started':
    case 'bottle': return !during(feeds, now) && none(feeds, 30)
    case 'stopped': return isFeed(entry.kind) ? !!during(feeds, now) : together(entry) && alikeOf(entry, others).some((one) => one.running)
    case 'diaper': return none(diapers, 15)
    case 'asleep': return !during(sleeps, now)
    case 'woke': return !!during(sleeps, now)
    // Written down later, with its end
    case 'other':
      if (together(entry)) return !alikeOf(entry, others).some((one) => one.running) && none(alikeOf(entry, others), 30)
      if (entry.running) return false
      if (entry.kind === 'sleep') return !sleeps.some((one) => one.at < endOf(entry) && endOf(one) > entry.at)
      return isFeed(entry.kind) ? none(feeds, 30) : entry.kind === 'diaper' && none(diapers, 15)
    default: return false
  }
}
