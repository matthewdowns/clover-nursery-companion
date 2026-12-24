// With more than one child: everyone at once, each under their own name, and every button right under the fact it changes
import { forThem, markOf, nameOfChild, shelves } from '../../children.ts'
import { lastOf } from '../../day/log.ts'
import { children, hereOf, hours, look, night, noFeeds, off, time as light } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { Fit } from '../../ui/fit.tsx'
import { usePicture, type Paint } from '../../ui/picture.ts'
import { open } from '../../ui/route.ts'
import { InView } from '../../ui/whose.tsx'
import { amount } from '../../words/entries.ts'
import { factsOf, helper, type Fact } from '../../words/helper.ts'
import { mainName, type Here } from '../../words/today.ts'
import { diaper, fallAsleep, fix, receipts, wakeUp, wordsFor } from '../today/acts.ts'
import { short } from '../today/blocks.tsx'
import { feedsOf, press } from '../today/dock.tsx'
import { shown } from '../today/slot.tsx'
import { Greeting, Keys, Resting, sayings } from './hero.tsx'
import { others } from './keys.ts'
import { besides, drawRidges } from './ridges.ts'

const Said = ({ lead, pieces, ago, big }: Fact) => (
  <p class="howlong">
    <span>{lead}</span>
    {pieces.length
      ? <span class="figure">{short(pieces).map(({ n, unit }) => <span key={unit}><b>{n}</b>{unit && <small> {unit} </small>}</span>)}</span>
      : <span class="figure none">{big}</span>}
    <span>{ago ? 'ago' : '\u00a0'}</span>
  </p>
)

interface Button {
  id: string
  name: string
  small?: string | undefined
  act: () => unknown
}
function buttonsFor(is: Fact['is'], number: number, here: Here): Button[] {
  const { log, now } = here
  if (is === 'fed' && !noFeeds.value) {
    const { main } = feedsOf(here, number)
    const last = lastOf(log.feeds.filter((one) => one.kind === 'bottle'), now)
    const ml = main.act === 'bottle' && last?.kind === 'bottle' ? last.d.ml : undefined
    return [{ id: 'main', name: main.act === 'stop' ? helper.stop : main.act === 'bottle' ? helper.bottle : main.brief ?? mainName(main), small: ml === undefined ? undefined : amount(ml, here.local), act: () => press(main.act, true) }]
  }
  if (is === 'changed' && !off.value.has('diaper')) return [{ id: 'wet', name: helper.isWet, act: () => diaper('wet') }, { id: 'dirty', name: helper.isDirty, act: () => diaper('dirty') }]
  if (is !== 'slept' || off.value.has('sleep')) return []
  const asleep = log.sleeps.some((one) => one.running)
  return [{ id: 'main', name: asleep ? helper.awake : helper.asleep, act: asleep ? wakeUp : fallAsleep }]
}

function Child({ number }: { number: number }) {
  const here = hereOf(number)
  const name = nameOfChild(number)
  const mark = markOf(number)
  const said = wordsFor(number, true)
  const mine = receipts.value.get(number)
  return (
    <section class="kid" aria-label={name}>
      <header>
        <h2><Fit words={name} />{mark && <small>{mark}</small>}</h2>
        {said && mine && (
          <p class="took" role="group">
            {mine.removed ? <span>{said.title}</span> : <button onClick={() => open(`entry/${mine.id}`)}>{said.title}</button>}
            <button onClick={() => void fix(mine.removed ? 'putBack' : 'undo', number)}>{mine.removed ? helper.putBack : helper.undo}</button>
          </p>
        )}
      </header>
      {factsOf(here, off.value).map((one) => (
        <div key={one.is} class={`col about-${one.is}`}>
          <Said {...one} />
          <div class="buttons">
            {buttonsFor(one.is, number, here).map(({ id, name: words, small, act }) => (
              <button key={id} class={id === 'main' ? 'main' : undefined} aria-label={`${name}: ${[words, small].filter(Boolean).join(', ')}`} onClick={forThem(number, act)}>{words}{small && <small> {small}</small>}</button>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}

// Hills: each of them stands on a hill of their own. There are no lights on it, because nothing here sets one beside the other.
function hills(canvas: HTMLCanvasElement): Paint {
  const hero = canvas.parentElement!
  return (ctx, w, h) => {
    const words = [...hero.querySelectorAll<HTMLElement>('h1 > span, .slot')]
    const [right, bottom] = [Math.max(...words.map((one) => one.offsetLeft + one.offsetWidth)), Math.max(...words.map((one) => one.offsetTop + one.offsetHeight))]
    // The room is a short word, and leaves the sun its place. What else can be said there doesn't.
    const said = hero.querySelectorAll(`h1 > span, ${hero.querySelector('.resting') && !sayings.value.length ? '.resting > span' : '.slot'}`)
    const middle = canvas.getBoundingClientRect().left + w * besides
    const sun = [...said].map((one) => one.getBoundingClientRect()).every((one) => one.right < middle - 34 || one.left > middle + 34)
    drawRidges(ctx, {
      w, h, words: { right, bottom }, full: true, sun, ground: h + 60, hour: hours.value % 24, night: night.value ? 1 : 0, red: choices.value.night === 'red', rise: 1,
      ridges: [...hero.querySelectorAll<HTMLElement>('.kid')].map((one) => ({ y: one.offsetTop, ago: undefined, high: 0.62, breath: 0 })),
    })
    return false
  }
}
function Land() {
  const canvas = usePicture(hills, { watch: () => [light.value, Math.floor(hours.value * 4), shelves.value, sayings.value.length, shown.value?.is], beside: 'h1, .kid' })
  return <canvas ref={canvas} aria-hidden="true" />
}

export function Both() {
  return (
    <section class="hero several">
      {look.value === 'hills' && <Land />}
      <Greeting />
      <Resting apart />
      {(shelves.value.length ? shelves.value : children.value).map(({ number }) => <Child key={number} number={number} />)}
      {others.value.length > 0 && <div class="further"><h2>{helper.also}</h2><InView /><Keys keys={others.value} /></div>}
    </section>
  )
}
