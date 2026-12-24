// Every screen but Today comes in a second file, once Today is drawn. Then a first visit doesn't wait for all of it.
import { effect, signal, untracked } from '@preact/signals'
import { answering } from '../state.ts'
import { startAgain } from './fresh.ts'

export const rest = signal<typeof import('../screens/rest.ts') | undefined>(undefined)
export const missing = signal(false) // It didn't come. It's asked for again when Clover is back.

// The style of those screens. The page has a place for it, but nothing to load until now. The demo has it already.
async function fetchStyle() {
  const link = document.querySelector<HTMLLinkElement>('link[data-href]')
  if (!link) return
  link.removeAttribute('href') // Chrome doesn't always ask again for a style that got lost, if its address stays the same.
  await new Promise((done, fail) => {
    Object.assign(link, { onload: done, onerror: fail })
    link.href = link.dataset.href!
  })
  delete link.dataset.href
}

let asking = false
async function fetchRest() {
  if (rest.value || asking) return
  asking = true
  try {
    const [screens] = await Promise.all([import('../screens/rest.ts'), fetchStyle()])
    rest.value = screens
    missing.value = false
  } catch {
    missing.value = true
    // It got lost on the way, and Chrome never asks for a file again on the same page. Or Clover was updated and no longer
    // has it. A new page helps with both, and an open sheet has nothing in it yet that could be lost.
    // Safari also drops it when somebody leaves this page. By then they have, and nothing brings them back.
    setTimeout(() => void startAgain(), 1000)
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
  const again = () => { if (missing.value && answering.value) untracked(() => void fetchRest()) }
  effect(again)
  setInterval(again, 10_000)
}
