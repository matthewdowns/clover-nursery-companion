// The way through the questions. Each one is a step in the phone's history, so its own Back goes to the one before.
import { signal } from '@preact/signals'
import { useLayoutEffect } from 'preact/hooks'
import { back } from '../../ui/route.ts'

interface Mark {
  step?: string
  nth?: number // How many steps can be taken back
}
const mark = () => (history.state ?? {}) as Mark
const put = (step: string, nth: number, add: boolean) => history[add ? 'pushState' : 'replaceState']({ ...mark(), step, nth }, '')

export const step = signal('')
let since = 0 // When it last changed

function show(next: string) {
  if (step.value) since = performance.now()
  step.value = next
}
export function goTo(next: string) {
  put(next, (mark().nth ?? 0) + 1, true)
  show(next)
}
// The next question's buttons lie in the same place, so the second of two quick taps would answer that one too.
export const justCame = () => performance.now() - since < 350

// `before` is where to go if the page was opened right here.
export function goBack(before: string) {
  if (mark().nth) return back()
  put(before, 0, false)
  show(before)
}

// Leaves nothing of the way behind, so Back in Today leaves the app.
export function arrive() {
  const { nth = 0 } = mark()
  if (nth) history.go(-nth)
}

export function useWay(first: string) {
  useLayoutEffect(() => {
    if (mark().step !== first) put(first, mark().nth ?? 0, false)
    step.value = first
    const move = () => show(mark().step ?? step.value)
    window.addEventListener('popstate', move)
    return () => window.removeEventListener('popstate', move)
  }, [])
}
