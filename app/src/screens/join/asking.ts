// Who is asking to join. Today offers the sheet `join` while someone waits, so this is small enough to come with it.
import { computed, effect, signal } from '@preact/signals'
import { ApiError, type AccessList, type PhoneInList } from '../../core/index.ts'
import { answering, clover, keep, recall } from '../../state.ts'

export const access = signal<AccessList | undefined>(undefined)
export const asking = computed(() => access.value?.requests ?? []) // The one that has waited longest comes first.

// ---- A parent's phone that somebody else let in ----
// Whoever holds Clover's button can let one in as well, so this phone's owner is told. A phone's number is never used again.
const known = signal(recall<{ phone: number; upTo: number; until?: number }>('clover.known')) // `phone` is this one.
const mine = () => clover.state.value.you?.phone
// What comes `until` then was let in here. It gets on the list once it has heard the answer, for which it has ten minutes.
export function know(phones: readonly PhoneInList[], until = 0) {
  known.value = { phone: mine() ?? 0, upTo: Math.max(0, ...phones.map((one) => one.phone)), until }
  keep('clover.known', known.value)
}
export const newPhone = computed(() => {
  const { phone, upTo = 0 } = known.value ?? {}
  return phone === mine() ? access.value?.phones.findLast((one) => one.role === 'parent' && one.phone > upTo && one.phone !== phone) : undefined
})

let again: ReturnType<typeof setTimeout> | undefined
let looks = 0
export async function lookWhoAsks() {
  clearTimeout(again)
  const look = ++looks
  try {
    const all = await clover.api.access()
    if (look !== looks) return // An answer that comes after a newer question would bring back who has gone, or hide who asks.
    const { phone, until = 0 } = known.peek() ?? {}
    if (phone !== mine() || Date.now() < until) know(all.phones, until)
    access.value = all
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
  }
  // A request runs out after ten minutes, and nothing tells so.
  if (asking.value.length) again = setTimeout(lookWhoAsks, 30_000)
}

// Call this once. It looks when Clover says that something changed, and whenever this phone has been away.
export function followAsking() {
  const parent = computed(() => answering.value && clover.state.value.access === 'joined' && clover.state.value.you?.role === 'parent')
  const forget = clover.onEvent((event) => { if (event === 'access' && parent.value) void lookWhoAsks() }) // A helper hears of their own access.
  const stop = effect(() => { if (parent.value) void lookWhoAsks() })
  return () => {
    forget()
    stop()
  }
}
