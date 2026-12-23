// More than one child: whom a phone looks at first, and whose buttons stand on Today
import type { Child } from '../core/index.ts'
import { endOf, type Log } from './log.ts'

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
