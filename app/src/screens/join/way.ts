// The way through the questions. Each one is a step in the phone's history, so its own Back goes to the one before.
import { signal } from '@preact/signals'
import { useLayoutEffect } from 'preact/hooks'

interface Mark {
  step?: string
  nth?: number // How many steps can be taken back
}
const mark = () => (history.state ?? {}) as Mark
const put = (step: string, nth: number, add: boolean) => history[add ? 'pushState' : 'replaceState']({ ...mark(), step, nth }, '')

export const step = signal('')

export function goTo(next: string) {
  put(next, (mark().nth ?? 0) + 1, true)
  step.value = next
}

// `before` is where to go if the page was opened right here.
export function goBack(before: string) {
  if (mark().nth) return history.back()
  put(before, 0, false)
  step.value = before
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
    const move = () => { step.value = mark().step ?? step.value }
    window.addEventListener('popstate', move)
    return () => window.removeEventListener('popstate', move)
  }, [])
}
