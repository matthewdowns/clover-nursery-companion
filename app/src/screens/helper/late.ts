// When a helper's time is over, their phone clears its copy. The parents may be late, though, so the numbers it was given to
// call stay on it for a day.
import { keep, recall } from '../../state.ts'

export interface Call {
  words: string
  phone: string
  chief?: boolean // A parent
}
export interface Late {
  ends: number
  on: string // "December 22"
  at: string // "6:00 pm". The phone doesn't keep Clover's time zone either.
  name: string // The helper's own
  parents: readonly string[]
  calls: readonly Call[]
}

const [place, long] = ['clover.calls', 86400]

export function dropCalls(): undefined {
  keep(place, null)
}
// The copy is cleared while the page is still open. Then `told` is false, as there are no contacts, and what was kept stays.
export function keepCalls(late: Late, told: boolean) {
  if (told || recall<Late>(place)?.ends !== late.ends) keep(place, late)
}
export function lateCalls(now: number): Late | undefined {
  const late = recall<Late>(place)
  if (!late || now - late.ends < long) return late
  dropCalls()
  return undefined
}
