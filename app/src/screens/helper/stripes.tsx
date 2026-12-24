// Blocks: a stripe for each fact, all the way across, with its number as large as it goes and its buttons beside it
import { asleep, noFeeds } from '../../state.ts'
import { Unseen } from '../../ui/kit.tsx'
import { tied } from '../../words/days.ts'
import type { Fact } from '../../words/helper.ts'
import { Digits, short, Words } from '../today/blocks.tsx'
import { feeds, press } from '../today/dock.tsx'
import { facts, Keys, Resting, Title } from './hero.tsx'
import { changes, naps, others, type Key } from './keys.ts'

const colours: Record<Fact['is'], string> = { fed: 'fed', changed: 'diaper', slept: 'nap' }

function feedKeys(): Key[] {
  if (noFeeds.value) return []
  const { main, beside } = feeds.value
  return [main, ...beside].map((one, i) => ({ id: i ? one.act : 'main', name: tied(one.line ?? one.name), press: () => press(one.act, !i) }))
}

export function Stripes() {
  // The last stripe has room for one more.
  const joins = naps.value.length === 1 && others.value.length === 1
  const keys: Record<Fact['is'], readonly Key[]> = { fed: feedKeys(), changed: changes.value, slept: joins ? [...naps.value, ...others.value] : naps.value }
  const alike = facts.value.map((one) => short(one.pieces))
  return (
    <section class="hero">
      <Title />
      <ul class="glance">
        {facts.value.map((one) => (
          <li key={one.is} class={`block ${colours[one.is]} ${one.is === 'slept' && !asleep.value ? 'awake' : ''}`}>
            <p class="lead"><b>{one.lead}</b> <span class="unseen">{[one.big, one.more].filter(Boolean).join(', ')}</span> <span>{one.at}</span></p>
            {one.pieces.length ? <Digits pieces={short(one.pieces)} ago={one.ago} like={alike} /> : <Words words={one.big} />}
            {keys[one.is].length > 0 && (
              <div class="buttons">
                {keys[one.is].map(({ id, name, before, press: go }) => <button key={id} class={id === 'main' || id === 'asleep' || id === 'awake' ? 'main' : undefined} onClick={go}>{before && <Unseen>{before}, </Unseen>}{name}</button>)}
              </div>
            )}
          </li>
        ))}
      </ul>
      <Resting />
      {!joins && <Keys keys={others.value} />}
    </section>
  )
}
