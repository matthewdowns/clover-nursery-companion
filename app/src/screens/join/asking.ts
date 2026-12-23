// Who is asking to join. Today offers the sheet `join` while someone waits, so this is small enough to come with it.
import { computed, effect, signal } from '@preact/signals'
import { ApiError, type AccessList } from '../../core/index.ts'
import { clover } from '../../state.ts'

export const access = signal<AccessList | undefined>(undefined)
export const asking = computed(() => access.value?.requests ?? []) // The one that has waited longest comes first.

let again: ReturnType<typeof setTimeout> | undefined
export async function lookWhoAsks() {
  clearTimeout(again)
  try {
    access.value = await clover.api.access()
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
  }
  // A request runs out after ten minutes, and nothing tells so.
  if (asking.value.length) again = setTimeout(lookWhoAsks, 30_000)
}

// Call this once. It looks when Clover says that something changed, and whenever this phone has been away.
export function followAsking() {
  const parent = computed(() => clover.state.value.link === 'live' && clover.state.value.access === 'joined' && clover.state.value.you?.role === 'parent')
  const forget = clover.onEvent((event) => { if (event === 'access') void lookWhoAsks() })
  const stop = effect(() => { if (parent.value) void lookWhoAsks() })
  return () => {
    forget()
    stop()
  }
}
