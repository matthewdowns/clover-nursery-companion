// The phone's own bars take the colour at the top of the page, and `--ground` is the one at the bottom of it.
import { effect } from '@preact/signals'
import { edgesAt } from '../look/bloom.ts'
import { paints } from '../look/hills.ts'
import { hours, look, night, time } from '../state.ts'
import { place } from './route.ts'

function edges(): readonly [top: string, ground: string] {
  if (place.value.tab === 'book') return ['var(--sheet)', 'var(--sheet)']
  if (look.value === 'blocks') return ['var(--page)', 'var(--page)']
  if (night.value) return ['#000', '#000']
  const at = Math.floor(hours.value * 12) / 12 // A new colour every five minutes is enough.
  if (look.value === 'bloom') return edgesAt({ at, dusk: time.value === 'day' ? 0 : 1 })
  const { sky, ground } = paints(at)
  return [sky[0]!, ground]
}

export function colourEdges() {
  const page = document.documentElement
  const meta = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!
  let later: ReturnType<typeof setTimeout> | undefined
  effect(() => {
    void [look.value, time.value, place.value.tab]
    const set = () => {
      const [top, ground] = edges()
      page.style.setProperty('--sky', top)
      page.style.setProperty('--ground', ground)
      const plain = top.startsWith('var') ? getComputedStyle(page).getPropertyValue(top.slice(4, -1)) : top
      if (meta.content !== plain) meta.content = plain
    }
    set()
    // The page's own colours take 0.9 s to change.
    clearTimeout(later)
    later = setTimeout(set, 1000)
  })
}
