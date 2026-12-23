// The one line that may stand in the slot when nothing else does
import { computed, signal } from '@preact/signals'
import type { Entry } from '../../core/index.ts'
import { child, clover, local, me, nameOf, night } from '../../state.ts'
import { meanwhile } from '../../words/slot.ts'

export interface Note {
  words: string
  open?: string // The sheet it opens
}

// When this phone last showed the app, before now
const place = 'clover.seen'
function readSeen(): number {
  try {
    return Number(localStorage.getItem(place)) || 0
  } catch {
    return 0
  }
}
export const lastSeen = signal(readSeen())

export function keepSeen() {
  const write = () => {
    try {
      localStorage.setItem(place, String(clover.now()))
    } catch {
      // Then every visit is the first.
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') write()
    else lastSeen.value = readSeen()
  })
  window.addEventListener('pagehide', write)
}

const told: readonly Entry['kind'][] = ['breast', 'bottle', 'tube', 'diaper', 'sleep']

export const note = computed((): Note | undefined => {
  if (!night.value || !lastSeen.value) return undefined
  const entries = [...clover.entries.value.values()].map((one) => one.entry)
  const theirs = entries.find((one) => told.includes(one.kind) && one.by !== undefined && one.by !== me.value && one.at > lastSeen.value)
  const name = theirs && nameOf(theirs.by)
  return theirs && name ? { words: meanwhile(theirs, name, child.value?.name || 'the baby', local.value), open: `entry/${theirs.id}` } : undefined
})
