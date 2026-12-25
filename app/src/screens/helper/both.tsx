// With more than one child: everyone at once, each under their own name, and every fact beside the buttons that change it
import { forThem, markOf, nameOfChild, shelves } from '../../children.ts'
import { childrenOf, type Entry } from '../../core/index.ts'
import { isFamilys } from '../../day/log.ts'
import { canChange, children, hereOf, noFeeds, off } from '../../state.ts'
import { Fit } from '../../ui/fit.tsx'
import { Icon } from '../../ui/icons.tsx'
import { Unseen } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { InView } from '../../ui/whose.tsx'
import { factsOf, forAll, helper, savedOf, type Fact } from '../../words/helper.ts'
import type { Piece } from '../../words/time.ts'
import type { Here } from '../../words/today.ts'
import { diaper, fallAsleep, fix, receipts, wakeUp, wordsFor } from '../today/acts.ts'
import { feedsOf, press } from './feeds.tsx'
import { entryOf } from '../today/receipts.ts'
import { Keys, Resting, Title } from './hero.tsx'
import { others } from './keys.ts'

// "1 h 02 min", so that the digits don't move from one minute to the next
const short = ([first, then]: Piece[]) => (!first ? [] : then ? [first, { ...then, n: then.n.padStart(2, '0') }] : [first])

// "Fed 12:55 pm, 3½ oz bottle", and below it how long ago that was
const Said = ({ lead, pieces, ago, big, at, more }: Fact) => (
  <p class="howlong">
    <span class="whenat"><span>{lead}</span>{at && <span>{at}</span>}{more && <span class={at && 'more'}>{at && ', '}{more}</span>}</span>
    {pieces.length
      ? <span class="figure">{short(pieces).map(({ n, unit }) => <span key={unit}><b>{n}</b>{unit && <small> {unit} </small>}</span>)}{ago && <small>ago</small>}</span>
      : <span class="figure none">{big}</span>}
  </p>
)

interface Button {
  id: string
  name: string
  small?: string | undefined
  act: () => unknown
}
function buttonsFor(is: Fact['is'], number: number, here: Here): Button[] {
  const { log } = here
  if (is === 'fed' && !noFeeds.value) {
    const { main, beside } = feedsOf(here, number)
    const other = beside.filter(({ act }) => act === 'amount' || act === 'bottle')
    return [{ id: 'main', name: main.name, small: main.small, act: () => press(main.act, true) }, ...other.map(({ act, name, small }) => ({ id: act, name, small, act: () => press(act) }))]
  }
  if (is === 'changed' && !off.value.has('diaper')) return [{ id: 'wet', name: helper.isWet, act: () => diaper('wet') }, { id: 'dirty', name: helper.isDirty, act: () => diaper('dirty') }]
  if (is !== 'slept' || off.value.has('sleep')) return []
  const asleep = log.sleeps.some((one) => one.running)
  return [{ id: 'main', name: asleep ? helper.awake : helper.asleep, act: asleep ? wakeUp : fallAsleep }]
}

// What was just logged, with two ways to put it right. An entry for both of them stands in the box of each.
function Notice({ number }: { number: number }) {
  const ofBoth = (one: Entry | undefined) => !!one && childrenOf(one).length > 1 && childrenOf(one).includes(number)
  const [of, mine] = [...receipts.value].filter(([of, one]) => of === number || ofBoth(entryOf(one))).sort(([, a], [, b]) => b.made - a.made)[0] ?? []
  const [said, entry] = [of === undefined ? undefined : wordsFor(of, true), entryOf(mine)]
  if (of === undefined || !mine || !said || !entry) return null
  const all = isFamilys(entry) ? '' : forAll(childrenOf(entry).map(nameOfChild), children.value.length)
  const signs = said.fixes.some(({ act }) => act === 'signs')
  const last = said.fixes.filter(({ act }) => act !== 'stop').at(-1) // It takes back the last tap.
  return (
    <div class="took" role="group" aria-label={said.title}>
      {mine.removed || !canChange(entry)
        ? <span><b>{said.title}</b>{all && <small>{all}</small>}</span>
        : (
          <button aria-haspopup="dialog" onClick={() => open(signs ? 'signs' : `entry/${mine.id}`)}>
            <b>{said.is === 'saved' && <Icon name="check" size={15} />}{said.title}</b>
            <small>{said.is === 'saved' ? <Unseen>{savedOf.saved}, </Unseen> : said.is && `${savedOf[said.is]} · `}{all && `${all} · `}{signs ? helper.signs : helper.edit}</small>
          </button>
        )}
      {last && <button onClick={() => void fix(last.act, of)}>{last.name}</button>}
    </div>
  )
}

function Child({ number }: { number: number }) {
  const here = hereOf(number)
  const name = nameOfChild(number)
  const mark = markOf(number)
  return (
    <section class="kid" aria-label={name}>
      <header>
        <h2><Fit words={name} />{mark && <small>{mark}</small>}</h2>
        <Notice number={number} />
      </header>
      {factsOf(here, off.value).map((one) => (
        <div key={one.is} class={`deed about-${one.is} ${one.is === 'slept' && !here.log.sleeps.some((nap) => nap.running) ? 'awake' : ''}`}>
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

export function Both() {
  return (
    <section class="hero several">
      <Title />
      <Resting apart />
      {(shelves.value.length ? shelves.value : children.value).map(({ number }) => <Child key={number} number={number} />)}
      {others.value.length > 0 && <div class="further"><h2 class={others.value.length > 1 ? undefined : 'unseen'}>{helper.also}</h2><InView /><Keys keys={others.value} /></div>}
    </section>
  )
}
