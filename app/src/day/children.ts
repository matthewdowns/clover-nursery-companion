// More than one child: whom a phone looks at first, and whose buttons stand on Today
import type { Child, Side } from '../core/index.ts'
import { bothSides, endOf, otherSide, sideOf, type Log } from './log.ts'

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
