// Another look, and night by hand: what's new grows in a circle from the finger until it fills the screen. Colours that
// change into each other would meet halfway, where nothing can be read.
import { options } from 'preact'
import { still } from '../look/canvas.ts'
import { setNight } from '../state.ts'
import { choices, choose, type LookName } from './choices.ts'
import { lastFinger } from './press.ts'

let latest: ViewTransition | undefined

function reveal(turn: () => void, { x, y } = lastFinger()) {
  const page = document.documentElement
  // Everything is drawn before this returns, so the picture of what's new is whole.
  const change = () => {
    const usual = options.debounceRendering
    options.debounceRendering = (run) => run()
    page.classList.add('turning')
    turn()
    if (usual) options.debounceRendering = usual
    else delete options.debounceRendering
  }
  const done = () => page.classList.remove('turning')
  if (!document.startViewTransition || still()) {
    change()
    return void requestAnimationFrame(() => requestAnimationFrame(done))
  }
  const circle = { '--x': `${x}px`, '--y': `${y}px`, '--whole': `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px` }
  for (const [name, value] of Object.entries(circle)) page.style.setProperty(name, value)
  const shown = (latest = document.startViewTransition(change))
  shown.ready.catch(() => undefined) // Another one began before this one had.
  addEventListener('pointerdown', () => shown.skipTransition(), { once: true, capture: true })
  void shown.finished.finally(() => {
    if (shown !== latest) return // The next one has begun, with a circle of its own.
    done()
    for (const name of Object.keys(circle)) page.style.removeProperty(name)
  })
}

export function pickLook(look: LookName, from?: { x: number; y: number }) {
  if (choices.value.look !== look) reveal(() => choose({ look }), from)
}

// `also` is what goes at the same time, like the sheet that had the button.
export const turnNight = (on: boolean, also?: () => void) => reveal(() => {
  setNight(on, 1)
  also?.()
})
