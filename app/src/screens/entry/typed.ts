// Which moment someone means by the digits they typed
import { typedTime, type Zone } from '../../core/index.ts'

const hour = 3600

// When it began: the time nearest to the one that was there, and never one that's still to come
export const startTyped = (digits: string, near: number, now: number, zone: Zone) => typedTime(digits, Math.min(now, near + 6 * hour), zone)

// When it ended: the first such time after it began. That one may still be to come.
export function endTyped(digits: string, at: number, zone: Zone): number | null {
  const soon = typedTime(digits, at + 12 * hour, zone)
  return soon !== null && soon > at ? soon : typedTime(digits, at + 24 * hour, zone)
}

// How long it took, as on a kitchen timer: "20" is 20 minutes and "130" is an hour and a half.
export function minutesTyped(digits: string): number | null {
  const n = Number(digits)
  return digits && n ? Math.floor(n / 100) * 60 + (n % 100) : null
}

export interface Ends {
  at: number
  end?: number | undefined
}
// Another start. The end stays, or follows if it would come first.
export function startAt({ at, end }: Ends, to: number, now: number): Ends {
  return { at: to, end: end === undefined || end > to + 30 ? end : Math.min(now, to + end - at) }
}

export type Which = 'at' | 'end' | 'long'
// What the digits make of it. Nothing, if there's no such time.
export function typedEnds(was: Ends, which: Which, digits: string, now: number, zone: Zone): Ends | null {
  if (which === 'at') {
    const at = startTyped(digits, was.at, now, zone)
    return at === null ? null : startAt(was, at, now)
  }
  const long = minutesTyped(digits)
  const end = which === 'end' ? endTyped(digits, was.at, zone) : long && was.at + long * 60
  return end === null ? null : { at: was.at, end }
}
