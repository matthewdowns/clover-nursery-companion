// What someone sees first: the greeting, the three facts and the buttons
import { computed } from '@preact/signals'
import { baby, clover, here, local, look, me, nameOf, noFeeds, now, off, roomNow, said } from '../../state.ts'
import { closing, factsOf, greeting, hint, type Fact } from '../../words/helper.ts'
import type { Corner } from '../../words/today.ts'
import { FeedButtons } from '../today/dock.tsx'
import { Slot } from '../today/slot.tsx'
import { changes, naps, others, type Key } from './keys.ts'
import { mine } from './mine.ts'
import { clover as leaves, ridges, useFacts } from './pictures.ts'

export const facts = said(() => factsOf(here.value, off.value))
export const name = computed(() => nameOf(me.value))

// A long name gets smaller letters, so that everything under it stays where it is.
export function Greeting() {
  const words = greeting(name.value)
  return <h1 style={{ '--letters': words.length }}><span>{words}</span></h1>
}

const Side = ({ bold, rest }: Corner) => <span>{bold && <b>{bold}</b>} {rest}</span>

// While there's nothing else to say: at first what to do, and then who the baby is, and the room. In the last half
// hour, when this page closes
export function Resting({ apart = false }: { apart?: boolean }) {
  const ends = closing(clover.state.value.you?.ends, now.value, clover.waiting.value, local.value)
  const first = !mine.value.length && (!noFeeds.value || changes.value.length || naps.value.length || others.value.length)
  const say = ends.length ? ends : first ? hint : []
  return (
    <Slot apart={apart}>
      <p class="line resting">
        {say.map((one) => <span key={one} class="saying">{one} </span>)}
        {!say.length && <>{!apart && <Side {...baby.value} />}{roomNow.value && <Side {...roomNow.value} />}</>}
      </p>
    </Slot>
  )
}

export const Keys = ({ keys }: { keys: readonly Key[] }) => keys.length > 0 && (
  <div class={`helps ${keys.length > 4 ? 'lots' : ''}`}>
    {keys.map(({ id, name: words, press }) => <button key={id} onClick={press}>{words}</button>)}
  </div>
)

function Number({ pieces, ago, big }: Fact) {
  if (!pieces.length) return <span class="big unwritten">{big}</span>
  return (
    <span class={`big ${pieces.length > 1 ? 'two' : ''}`}>
      {pieces.map(({ n, unit }) => <span key={unit}><b>{n}</b> {unit} </span>)}
      {ago && <small>ago</small>}
    </span>
  )
}

// Hills and Bloom draw the facts. Blocks has its own way: see stripes.tsx.
export function Hero() {
  const canvas = useFacts(look.value === 'bloom' ? leaves : ridges)
  return (
    <section class="hero">
      <canvas ref={canvas} aria-hidden="true" />
      <Greeting />
      <ul class="glance">
        {facts.value.map((one) => (
          <li key={one.is} class={one.is}>
            <p class="lead"><b>{one.lead}</b> <span class={look.value === 'bloom' ? 'unseen' : undefined}>{[one.at, one.more].filter(Boolean).join(', ')}</span></p>
            <p><Number {...one} /></p>
          </li>
        ))}
      </ul>
      <Resting />
      <div class="dock">
        {!noFeeds.value && <FeedButtons />}
        <Keys keys={[...changes.value, ...naps.value, ...others.value]} />
      </div>
    </section>
  )
}
