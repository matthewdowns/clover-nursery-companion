// The phone's own bars take the colour at the top of the page, and `--ground` is the one at the bottom of it.
import { effect } from '@preact/signals'
import { paperEdge } from '../look/bloom.ts'
import { still } from '../look/canvas.ts'
import { fading, hours, night, time } from '../state.ts'
import { place } from './route.ts'

function edges(): readonly [top: string, ground: string] {
  if (place.value.tab !== 'today' && place.value.tab !== 'days') return ['var(--cream)', 'var(--clay)']
  if (night.value) return ['#000', '#000']
  const at = Math.floor(hours.value * 12) / 12 // A new colour every five minutes is enough.
  // Today has a wall above and clay below. Days is all paper, and the tabs are of clay there too.
  return [place.value.tab === 'days' ? paperEdge({ at, dusk: time.value === 'day' ? 0 : 1 }) : 'var(--plaster)', 'var(--clay)']
}

export function colourEdges() {
  const page = document.documentElement
  const meta = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!
  const behind = () => getComputedStyle(document.body).backgroundColor
  let following: ReturnType<typeof setInterval> | undefined
  let hour = time.peek()
  effect(() => {
    void place.value.tab
    const from = behind()
    const [top, ground] = edges()
    page.style.setProperty('--sky', top)
    page.style.setProperty('--ground', ground)
    // From day to night and back, the edges change as slowly as the page does. What comes from it does so by itself.
    const slowly = hour !== time.value && !still()
    hour = time.value
    if (slowly && !top.startsWith('var')) document.body.animate([{ backgroundColor: from }, {}], { duration: fading.peek(), easing: 'ease' })
    const follow = () => {
      const now = behind()
      if (meta.content !== now) meta.content = now
    }
    clearInterval(following)
    follow()
    if (!slowly) return
    const until = performance.now() + fading.peek() + 400
    following = setInterval(() => {
      follow()
      if (performance.now() > until) clearInterval(following)
    }, 100)
  })
}
