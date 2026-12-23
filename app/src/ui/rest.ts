// Every screen but Today comes in a second file, once Today is drawn. Then a first visit doesn't wait for all of it.
import { effect, signal, untracked } from '@preact/signals'
import { clover } from '../state.ts'
import { startAgain } from './fresh.ts'
import { place } from './route.ts'

export const rest = signal<typeof import('../screens/rest.ts') | undefined>(undefined)
export const missing = signal(false) // It didn't come. It's asked for again when Clover is back.

let asking = false
async function fetchRest() {
  if (rest.value || asking) return
  asking = true
  try {
    rest.value = await import('../screens/rest.ts')
    missing.value = false
  } catch {
    missing.value = true
    // A file that Clover no longer has means Clover was updated, and this page is the old one.
    if (clover.state.value.link === 'live' && !place.value.over.length) startAgain()
  }
  asking = false
}

// Once what's on the screen is drawn. Safari has no way to ask, so there it's a moment later.
export function whenIdle(then: () => void) {
  const idle = window.requestIdleCallback ?? ((it: () => void) => setTimeout(it, 200))
  requestAnimationFrame(() => idle(() => then()))
}

export function followRest() {
  whenIdle(() => void fetchRest())
  effect(() => {
    if (missing.value && clover.state.value.link === 'live') untracked(() => void fetchRest())
  })
}
