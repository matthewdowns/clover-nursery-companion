// What someone sees first: the three facts and the buttons
import { computed } from '@preact/signals'
import { howToOf } from '../../core/index.ts'
import { baby, clover, here, local, look, noFeeds, now, off, roomNow, said } from '../../state.ts'
import { closing, factsOf, helper, type Fact } from '../../words/helper.ts'
import type { Corner } from '../../words/today.ts'
import { FeedButtons } from '../today/dock.tsx'
import { Slot } from '../today/slot.tsx'
import { changes, naps, others, type Key } from './keys.ts'
import { clover as leaves, ridges, useFacts } from './pictures.ts'

export const facts = said(() => factsOf(here.value, off.value))

export const Title = () => <h1><span>{helper.title}</span></h1>

const Side = ({ before, bold, rest }: Corner) => <span>{before} {bold && <b>{bold}</b>} {rest}</span>

// While there's nothing else to say: who the baby is, and the room. In the last half hour, when this page closes
export const sayings = computed(() => closing(clover.state.value.you?.ends, now.value, local.value, howToOf(clover.single('howTo')).length > 0))
export function Resting({ apart = false }: { apart?: boolean }) {
  const say = sayings.value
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
      <Title />
      <ul class="glance">
        {facts.value.map((one) => (
          <li key={one.is} class={one.is}>
            <p class="lead"><b>{one.lead}</b> {one.at && <span>{one.at}</span>}{one.more && <span class={look.value === 'bloom' ? 'unseen' : undefined}>{one.at && ', '}{one.more}</span>}</p>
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
