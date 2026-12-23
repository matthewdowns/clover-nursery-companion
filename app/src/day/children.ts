// More than one child: whom a phone looks at first, and whose buttons stand on Today
import { isFeed, type Child, type Entry, type Side } from '../core/index.ts'
import { bothSides, during, endOf, otherSide, sideOf, type Log } from './log.ts'

const DAY = 86400
const midnight = (day: string) => Date.parse(day) / 1000

// The youngest who is there. Of two born on the same day, the one who came later.
export const youngest = (all: readonly Child[]): Child | undefined =>
  all.filter((one) => one.born).sort((a, b) => midnight(b.born!) - midnight(a.born!) || (b.bornAt ?? 0) - (a.bornAt ?? 0) || b.number - a.number)[0]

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

// Whether somebody can say "the other one too" about what was just written down: it has to be possible, and not on their
// log already.
export function canJoin(did: string, entry: Entry, { feeds, sleeps, diapers }: Log, now: number): boolean {
  const none = (all: readonly Entry[], minutes: number) => !all.some((one) => Math.abs(one.at - entry.at) < minutes * 60)
  switch (did) {
    case 'started':
    case 'bottle': return !during(feeds, now) && none(feeds, 30)
    case 'stopped': return isFeed(entry.kind) && !!during(feeds, now)
    case 'diaper': return none(diapers, 15)
    case 'asleep': return !during(sleeps, now)
    case 'woke': return !!during(sleeps, now)
    default: return false
  }
}
