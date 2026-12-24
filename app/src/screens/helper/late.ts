// When a helper's time is over, their phone clears its copy. The parents may be late, though, and the helper still has the
// baby. So what they need for that stays on it for a day: the numbers to call, the family's notes, and when to call the doctor.
import { computed } from '@preact/signals'
import type { Card, Child, WayToFeed } from '../../core/index.ts'
import { clover, keep, now, recall } from '../../state.ts'
import type { Country } from '../../words/health.ts'

export interface Call {
  words: string
  phone: string
  chief?: boolean // A parent
}
export interface Late {
  ends: number | null
  off?: number // How far this phone's clock was ahead of Clover's, for when Clover can't be asked
  name: string // The helper's own
  parents: readonly string[]
  calls: readonly Call[]
  cards: readonly Card[]
  // What the signs go by
  country: Country
  children: readonly Pick<Child, 'number' | 'name' | 'born' | 'due'>[]
  feeds: WayToFeed
  scale: 'C' | 'F'
}

const [place, long] = ['clover.calls', 86400]

export function dropCalls(): undefined {
  keep(place, null)
}
// The copy is cleared while the page is still open. Then `told` is false, as there are no children, and what was kept stays.
export function keepCalls(late: Late, told: boolean) {
  if (told) keep(place, { ...late, off: clover.phoneClockOff })
}
// `ends` is what Clover said last. A parent may have moved it while this phone slept.
export function lateCalls(now: number, ends = recall<Late>(place)?.ends): Late | undefined {
  const late = recall<Late>(place)
  if (!late || now - (ends ?? now) < long) return late
  dropCalls()
  return undefined
}
export const late = computed(() => {
  const { access, you } = clover.state.value
  void now.value
  if (access !== 'ended') return
  // Until Clover answers, only the phone's own clock can say how long it's been.
  const time = clover.now()
  return lateCalls(Math.min(time, time + clover.phoneClockOff - (recall<Late>(place)?.off ?? clover.phoneClockOff)), you?.ends)
})
