// What's under a finger answers the moment the finger lands. A phone's own `:active` comes later, once it's sure that this
// won't be a scroll, and for a quick tap that's after the finger has left.
import { effect } from '@preact/signals'
import { place } from './route.ts'

const what = 'button:not(:disabled), a[href], summary, label:has(> [type=radio], > [type=checkbox])'
const [atLeast, inLists] = [80, 50] // Milliseconds. In a list, a finger that lands may be about to scroll.

let landed: { x: number; y: number; time: number } | undefined
export const lastFinger = () => landed ?? { x: innerWidth / 2, y: innerHeight / 2 } // Where the last one landed

export const press = (one: Element) => one.setAttribute('data-pressed', '')
export const release = (one: Element, tapped = false) => void setTimeout(() => one.removeAttribute('data-pressed'), tapped ? atLeast : 0)

export function followFingers() {
  const held = new Map<number, { one: Element; soon?: ReturnType<typeof setTimeout> }>() // By finger
  // The second of two quick taps is for what the first one met. A sheet that has opened or shut since then puts something else
  // there. `back` in route.ts keeps the second one from closing two.
  let [moved, second] = [-Infinity, false]
  effect(() => { void place.value; moved = performance.now() })
  addEventListener('pointerdown', (e) => {
    const { target, clientX: x, clientY: y, pointerId, button } = e
    if (button) return
    const time = performance.now()
    second = !!landed && moved > landed.time && time - moved < 400 && Math.hypot(x - landed.x, y - landed.y) < 30
    if (second) return e.stopImmediatePropagation()
    landed = { x, y, time }
    const one = (target as Element).closest?.(what)
    if (!one) return
    if (one.closest('.log, .row')) held.set(pointerId, { one, soon: setTimeout(press, inLists, one) })
    else {
      held.set(pointerId, { one })
      press(one)
    }
  }, { capture: true, passive: true })
  addEventListener('click', (e) => {
    if (!second || !e.detail) return // Enter on a button is a click too, and has no place.
    e.stopImmediatePropagation()
    e.preventDefault()
  }, { capture: true })
  const lets = (tapped: boolean) => ({ pointerId }: PointerEvent) => {
    const was = held.get(pointerId)
    if (!was) return
    held.delete(pointerId)
    clearTimeout(was.soon)
    if (tapped) press(was.one)
    setTimeout(() => { if (![...held.values()].some(({ one }) => one === was.one)) was.one.removeAttribute('data-pressed') }, tapped ? atLeast : 0)
  }
  addEventListener('pointerup', lets(true), { capture: true, passive: true })
  addEventListener('pointercancel', lets(false), { capture: true, passive: true })
}

// After a tap that turns a button into its opposite, or moves the page. The second of two quick ones would undo it, or do
// something else.
export const rest = (one: Element) => void one.closest('.body, .foot')?.animate({ pointerEvents: ['none', 'none'] }, 400)
