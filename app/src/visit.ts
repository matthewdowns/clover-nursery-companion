// This visit, and the one before it. Someone who only looks away for a moment is still on the same one.
import { effect, signal, untracked } from '@preact/signals'
import type { Visit } from './day/news.ts'
import { ease, still } from './look/canvas.ts'
import { clamp } from './look/day.ts'
import { back, clover, keep, night, recall, untouched, wanted } from './state.ts'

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

// ---- Catching up ----

// How many hours the pictures are behind. They open on what this phone last saw and play up to now, while the words
// and the buttons are there at once.
export const behind = signal(0)
const furthest = 12

let playing = 0
function play({ from, at }: Visit) {
  cancelAnimationFrame(playing)
  const hours = from ? Math.min((at - from) / 3600, furthest) : 0
  if (hours < 0.1 || clover.now() - at > 60 || wanted.peek() === 'night' || still()) return void (behind.value = 0)
  const long = hours > 5 ? 1600 : 1200
  const start = performance.now()
  behind.value = hours
  const step = (time: number) => {
    const k = back.peek() || untouched() < time - start ? 1 : clamp((time - start) / long)
    behind.value = hours * (1 - ease.both(k))
    if (k < 1) playing = requestAnimationFrame(step)
  }
  playing = requestAnimationFrame(step)
}

export function followVisits() {
  const leave = () => keep(place, { ...visit.value, last: clover.now(), dark: night.value } satisfies Kept)
  begins()
  leave()
  document.addEventListener('visibilitychange', () => (document.visibilityState === 'hidden' ? leave() : begins()))
  window.addEventListener('pagehide', leave)
  effect(() => {
    const one = visit.value
    untracked(() => play(one))
  })
}
