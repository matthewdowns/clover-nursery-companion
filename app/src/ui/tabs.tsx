// Three places, and a sheet with everything else
import { controls } from '../words/controls.ts'
import { Icon } from './icons.tsx'
import { bookInShort, places } from '../words/frame.ts'
import { columns } from './columns.ts'
import { go, open, place } from './route.ts'

const names = ['today', 'days', 'book'] as const

// Where Today is always in sight it needs no tab, and Days stands beside it unless someone picks the Book.
export function Tabs() {
  const { tab } = place.value
  const alone = columns.value === 1
  const chosen = alone || tab === 'book' ? tab : 'days'
  return (
    <nav class="tabs" aria-label={controls.places}>
      {names.map((name) => (alone || name !== 'today') && (
        <button key={name} aria-current={chosen === name ? 'page' : undefined} onClick={() => go(name)}><Icon name={name} />{name === 'book' ? <><span class="fully">{places.book}</span><span class="shortly">{bookInShort}</span></> : places[name]}</button>
      ))}
      <button aria-haspopup="dialog" onClick={() => open('more')}><Icon name="more" />{places.more}</button>
    </nav>
  )
}
