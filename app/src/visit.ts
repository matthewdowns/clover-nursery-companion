// This visit, and the one before it. Someone who only looks away for a moment is still on the same one.
import { signal } from '@preact/signals'
import type { Visit } from './day/news.ts'
import { clover, keep, night, recall } from './state.ts'

const place = 'clover.visit' // `first.ts` reads it too.
const sameVisit = 600 // Seconds out of sight

interface Kept extends Visit {
  last: number
  dark: boolean // It was night on this phone.
}

export const visit = signal<Visit>({ from: 0, at: 0 })

function begins() {
  const before = recall<Kept>(place)
  const at = clover.now()
  const { from, at: began } = visit.peek()
  if (!before || at - before.last >= sameVisit) visit.value = { from: before?.last ?? 0, at }
  else if (began !== before.at || from !== before.from) visit.value = { from: before.from, at: before.at }
}

export function followVisits() {
  const leave = () => keep(place, { ...visit.value, last: clover.now(), dark: night.value } satisfies Kept)
  begins()
  leave()
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? leave() : begins()))
  window.addEventListener('pagehide', leave)
}
