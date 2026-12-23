// Three places, and a sheet with everything else
import { Icon } from './icons.tsx'
import { go, open, place } from './route.ts'

const places = [['today', 'Today'], ['days', 'Days'], ['book', 'Book']] as const

export const Tabs = () => (
  <nav class="tabs" aria-label="Places">
    {places.map(([name, words]) => (
      <button key={name} aria-current={place.value.tab === name ? 'page' : undefined} onClick={() => go(name)}><Icon name={name} />{words}</button>
    ))}
    <button aria-haspopup="dialog" onClick={() => open('more')}><Icon name="plus" />More</button>
  </nav>
)
