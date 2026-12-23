// Changing the look: the new one grows in a circle from the finger until it fills the screen.
import { options } from 'preact'
import { still } from '../look/canvas.ts'
import { choices, choose, type LookName } from './choices.ts'

export function pickLook(look: LookName, from?: { x: number; y: number }) {
  if (choices.value.look === look) return
  const page = document.documentElement
  // Everything is drawn before this returns, so the picture of the new look is whole.
  const change = () => {
    const usual = options.debounceRendering
    options.debounceRendering = (run) => run()
    page.classList.add('turning')
    choose({ look })
    if (usual) options.debounceRendering = usual
    else delete options.debounceRendering
  }
  const done = () => page.classList.remove('turning')
  if (!document.startViewTransition || still()) {
    change()
    return void requestAnimationFrame(() => requestAnimationFrame(done))
  }
  const { x, y } = from ?? { x: innerWidth / 2, y: innerHeight / 2 }
  page.style.setProperty('--x', `${x}px`)
  page.style.setProperty('--y', `${y}px`)
  page.style.setProperty('--far', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`)
  const turn = document.startViewTransition(change)
  turn.ready.catch(() => undefined) // Another look was picked before this one had begun.
  void turn.finished.finally(done)
}
