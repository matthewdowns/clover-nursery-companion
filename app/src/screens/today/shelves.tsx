// With more than one child: a shelf for each, with every button for them. Whatever somebody taps there is about that
// child, whoever is in the picture, and the shelves never trade places. An older one stands on a line.
import { batch } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import type { Child } from '../../core/index.ts'
import { forThem, numberInView, onLines, shelves, turnTo } from '../../children.ts'
import { hereOf, local, logFor, lookAt, noFeeds, now, off } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { nameFor } from '../../words/children.ts'
import { feedKey, latelyOf, onLine, shelfWords } from '../../words/shelf.ts'
import { diaperToTell, keys, sleepTile, sleepToTell } from '../../words/today.ts'
import { diaper, fallAsleep, wakeUp } from './acts.ts'
import { Over } from './corners.tsx'
import { feedsOf, press, Sign } from './dock.tsx'

export const Unseen = ({ children }: { children: ComponentChildren }) => <span class="unseen">{children}</span>

// The whole of it turns the picture to them. For whoever is there already, each fact opens its entry instead.
function Head({ one, inView }: { one: Child; inView: boolean }) {
  const here = hereOf(one.number)
  const lately = latelyOf(here).filter(({ about }) => !off.value.has(about))
  return (
    <div class="byname">
      <button class="turn" aria-pressed={inView} aria-label={[nameFor(one), ...lately.map(({ full }) => full)].join(', ')} onClick={() => turnTo(one.number)} />
      <h2>{nameFor(one)}</h2>
      <p>
        {lately.map(({ about, words }, i) => (
          <span key={about}><span aria-hidden="true">{words}{i < lately.length - 1 && ','}</span>{inView && <Over of={(about === 'diaper' ? diaperToTell : sleepToTell)(here)} />}{' '}</span>
        ))}
      </p>
      {!inView && <Icon name="later" size={20} />}
    </div>
  )
}

function Shelf({ one }: { one: Child }) {
  const { number } = one
  const name = nameFor(one)
  const here = hereOf(number)
  const feeds = feedsOf(here, number)
  const { main, running } = feeds
  const key = feedKey(name, feeds, here)
  const { asleep } = sleepTile(here)
  return (
    <section class={`shelf ${running ? 'lit' : ''}`} aria-label={name}>
      <Head one={one} inView={number === numberInView.value} />
      <div class="pair">
        {!noFeeds.value && (
          <button class="eat" onClick={forThem(number, () => press(main.act, true))}>
            <span class="disc" aria-hidden="true"><Sign act={main.act} /></span>
            <span class="since"><b><Unseen>{key.before}</Unseen>{key.name}<Unseen>{key.after}</Unseen></b> <small>{key.fed && <i>fed </i>}{key.small}{key.fed && <Unseen> ago</Unseen>}</small></span>
          </button>
        )}
        {!off.value.has('diaper') && (
          <>
            <button aria-label={shelfWords.wet(name)} onClick={forThem(number, () => diaper('wet'))}>{keys.wet}</button>
            <button aria-label={shelfWords.dirty(name)} onClick={forThem(number, () => diaper('dirty'))}>{keys.dirty}</button>
          </>
        )}
        {!off.value.has('sleep') && (asleep
          ? <button class="nod woke" aria-label={shelfWords.wokeUp(name)} onClick={forThem(number, wakeUp)}><Icon name="sun" size={20} /><span>{keys.awake}</span></button>
          : <button class="nod" aria-label={shelfWords.isAsleep(name)} onClick={forThem(number, fallAsleep)}><Icon name="moon" size={20} /><span>{shelfWords.asleep}</span></button>)}
      </div>
    </section>
  )
}

// Everything there is to write down about an older one, or about somebody who isn't there yet, is one tap further.
const Line = ({ one }: { one: Child }) => (
  <button
    class="older" aria-haspopup="dialog"
    onClick={() => {
      if (!one.born) return open(`born/${one.number}`)
      // In one go, because Today without a sheet goes right back to whoever has a shelf.
      batch(() => {
        lookAt(one.number, false)
        open('more')
      })
    }}
  >
    <span><b>{nameFor(one)}</b> {onLine(one, logFor(one.number), now.value, local.value)}</span><Icon name="later" size={20} />
  </button>
)
export const Lines = () => <>{onLines.value.map((one) => <Line key={one.id} one={one} />)}</>

export const Shelves = () => (
  <div class="dock shelves">
    <Lines />
    {shelves.value.map((one) => <Shelf key={one.id} one={one} />)}
  </div>
)
