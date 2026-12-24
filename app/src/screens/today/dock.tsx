// The buttons. Hills and Bloom share all of them, and Blocks has its own.
import { computed } from '@preact/signals'
import { forThem, nextSideFor, numberInView, several } from '../../children.ts'
import type { Entry, Kind } from '../../core/index.ts'
import { during } from '../../day/log.ts'
import { canChange, clover, family, here, may, noFeeds, off, tiles } from '../../state.ts'
import { Icon, type IconName } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { lower } from '../../words/entries.ts'
import { feedThem } from '../../words/shelf.ts'
import {
  type BelowAct, diaperTile, diaperToTell, type FeedAct, type FeedButton, type FeedSay, feedSay, type Here, inFull, keys, otherTile, otherToTell, sleepTile, sleepToTell, type Tile,
} from '../../words/today.ts'
import { things } from '../things.ts'
import { asking, diaper, fallAsleep, feed, other, stop, stopFeed, switchSide, wakeUp } from './acts.ts'
import { Over } from './corners.tsx'
import { Lines } from './shelves.tsx'

export function feedsOf(here: Here, number: number) {
  const can = may.value
  const next = several.value ? nextSideFor(number) : undefined
  if (!can) return feedSay(here, family.value, next)
  // A helper can stop a feed that someone else started, if they may log its kind. Nothing else about it is theirs to change.
  const { log, now } = here
  const say = feedSay({ ...here, log: { ...log, feeds: log.feeds.filter((one) => !one.running || can.has(one.kind)) } }, family.value, next)
  return { ...say, beside: say.beside.filter(({ act }) => (act === 'bottle' ? can.has('bottle') : act !== 'switch' || canChange(during(log.feeds, now)!))) }
}
export const feeds = computed(() => feedsOf(here.value, numberInView.value))

export function press(act: FeedAct, suggested = false) {
  switch (act) {
    case 'left':
    case 'right': return void feed(act, suggested)
    case 'bottle':
    case 'tube': return void feed(act)
    case 'stop': return void stopFeed()
    case 'switch': return void switchSide()
    case 'side': asking.value = { at: clover.now(), of: numberInView.value }; return
    case 'ask': return open('feed')
    case 'amount': return open('amount')
  }
}

// The letters are drawn by the styles, as the words beside them say it already.
export function Sign({ act }: { act: FeedAct }) {
  switch (act) {
    case 'left': return <span data-side="L" />
    case 'right': return <span data-side="R" />
    case 'stop': return <i />
    case 'switch': return <Icon name="switch" />
    case 'bottle': return <Icon name="bottle" />
    case 'tube': return <Icon name="drop" />
    default: return <Icon name="plus" />
  }
}
const inRing: FeedAct[] = ['left', 'right']
const logs = keys.bottle.split(' ') // "Log 3 oz" and below it "bottle"

export interface FeedProps {
  of?: FeedSay
  whose?: { number: number; name: string } // Where each child has their own buttons
}
// Whatever somebody taps beside a name is about the child who has it.
export const aboutThem = (whose: FeedProps['whose']) => ({
  on: (act: () => void) => (whose ? forThem(whose.number, act) : act),
  before: whose ? feedThem(whose.name) : '',
})
export function FeedButtons({ of: { main, beside, running } = feeds.value, whose }: FeedProps) {
  const { on, before } = aboutThem(whose)
  const label = (one: FeedButton) => before + inFull(one)
  return (
    <div class={`feed ${running ? 'running' : ''}`}>
      <button class="main" aria-label={label(main)} onClick={on(() => press(main.act, true))}>
        <span class="disc" aria-hidden="true"><Sign act={main.act} /></span>
        <span class="text"><b>{main.name}</b> {main.small && <small>{main.small}{main.why && <span class="full">, <span>{main.why}</span></span>}</small>}</span>
      </button>
      {beside.map((one) => (
        <button class="side" key={one.act} aria-label={label(one)} onClick={on(() => press(one.act))}>
          {one.small ? <><span class="much">{logs[0]} {one.small}</span> </> : inRing.includes(one.act) ? <span class="letter"><Sign act={one.act} /></span> : one.act !== 'amount' && <Sign act={one.act} />}
          <span>{one.small ? logs[1] : one.name}</span>
        </button>
      ))}
    </div>
  )
}

// Also there while it has nothing to say, so that the tiles above stay as high with the first entry.
export const Second = ({ what, at }: Tile) => <p class="beneath">{what}{at && <span>{what && ', '}{at}</span>}</p>

// The two below it, as the family chose: what each says, the entry it's about, and its buttons
export interface Below {
  kind: string
  tile: Tile
  of: Entry | undefined
  buttons: { act: BelowAct; label?: string; icon?: IconName; press: () => void }[]
}
export const belowOf = (here: Here): Below[] => tiles.value.flatMap((kind): Below[] => {
  if (off.value.has(kind as Kind)) return []
  if (kind === 'diaper') {
    return [{ kind, tile: diaperTile(here), of: diaperToTell(here), buttons: [{ act: 'wet', press: () => void diaper('wet') }, { act: 'dirty', press: () => void diaper('dirty') }] }]
  }
  if (kind === 'sleep') {
    const tile = sleepTile(here)
    return [{ kind, tile, of: sleepToTell(here), buttons: [tile.asleep ? { act: 'awake', icon: 'sun', press: () => void wakeUp() } : { act: 'asleep', icon: 'moon', press: () => void fallAsleep() }] }]
  }
  const thing = things.find((one) => one.kind === kind)
  if (!thing) return []
  const { icon, sheet, entry } = thing
  const [tile, of] = [otherTile(thing.kind, here), otherToTell(thing.kind, here)]
  const act = of?.running ? 'stop' : entry?.running ? 'start' : 'add'
  const press = () => void (of?.running ? stop(of) : sheet ? open(sheet) : other(entry!))
  return [{ kind, tile, of, buttons: [{ act, label: `${keys[act]} ${kind === 'pump' ? 'pumping' : lower(tile.name)}`, icon, press }] }]
})
export const below = computed(() => belowOf(here.value))

// All on one line, however long it was. What there's no room for goes last: "ago", or the hour of what was days ago.
function Heading({ name, words, ago }: Tile) {
  const [, first = '', rest = ''] = /^(.+?)(,? \d+:\d\d.*)?$/.exec(words.replace(/ ago$/, '').replace(/^Just/, 'just')) ?? []
  return (
    <h2 class={name.length > 7 ? 'apart' : undefined} style={{ '--letters': name.length + 1 + first.length }}>
      <span>{name} <small>{first}</small></span>{rest && <small>{rest}</small>}{ago && <small class="after"> ago</small>}
    </h2>
  )
}

export const Dock = () => (
  <div class="dock">
    <Lines />
    {!noFeeds.value && <FeedButtons />}
    <div class="tiles">
      {below.value.map(({ kind, tile, of, buttons }) => (
        <section class="tile" key={kind}>
          <div class="shows">
            <Heading {...tile} />
            <Second {...tile} />
            <Over of={of} />
          </div>
          <div class="pair">
            {buttons.map(({ act, label, icon, press }) => <button key={act} aria-label={label} onClick={press}>{icon && <Icon name={icon} size={20} />}{keys[act]}</button>)}
          </div>
        </section>
      ))}
    </div>
  </div>
)
