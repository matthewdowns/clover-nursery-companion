// The buttons. Hills and Bloom share all of them, and Blocks has its own.
import { computed } from '@preact/signals'
import type { Entry, Kind } from '../../core/index.ts'
import { canChange, clover, family, feeding, here, may, noFeeds, off, tiles } from '../../state.ts'
import { Icon, type IconName } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import {
  diaperTile, diaperToTell, type FeedAct, feedSay, keys, mainName, otherTile, otherToTell, sleepTile, sleepToTell, type Tile,
} from '../../words/today.ts'
import { things } from '../things.ts'
import { asking, diaper, fallAsleep, feed, other, stop, stopFeed, switchSide, wakeUp } from './acts.ts'
import { Over } from './corners.tsx'

export const feeds = computed(() => {
  const can = may.value
  if (!can) return feedSay(here.value, family.value)
  // A helper can stop a feed that someone else started, if they may log its kind. Nothing else about it is theirs to change.
  const { log } = here.value
  const say = feedSay({ ...here.value, log: { ...log, feeds: log.feeds.filter((one) => !one.running || can.has(one.kind)) } }, family.value)
  return { ...say, beside: say.beside.filter(({ act }) => (act === 'bottle' ? can.has('bottle') : act !== 'switch' || canChange(feeding.value!))) }
})

export function press(act: FeedAct, suggested = false) {
  switch (act) {
    case 'left':
    case 'right': return void feed(act, suggested)
    case 'bottle':
    case 'tube': return void feed(act)
    case 'stop': return void stopFeed()
    case 'switch': return void switchSide()
    case 'side': asking.value = { at: clover.now() }; return
    case 'ask': return open('feed')
    case 'amount': return open('amount')
  }
}

function Sign({ act }: { act: FeedAct }) {
  switch (act) {
    case 'left': return <>L</>
    case 'right': return <>R</>
    case 'stop': return <i />
    case 'switch': return <Icon name="switch" />
    case 'bottle': return <Icon name="bottle" />
    case 'tube': return <Icon name="drop" />
    case 'amount': return <>{clover.units.value.volume}</>
    default: return <Icon name="plus" />
  }
}
const inRing: FeedAct[] = ['left', 'right', 'amount']

export function FeedButtons() {
  const { main, beside, running } = feeds.value
  return (
    <div class={`feed ${running ? 'running' : ''}`}>
      <button class="main" onClick={() => press(main.act, true)}>
        <span class="disc" aria-hidden="true"><Sign act={main.act} /></span>
        <span class="text"><b>{main.brief ? <><span class="full">{mainName(main)}</span><span class="tiny">{main.brief}</span></> : mainName(main)}</b> {main.small && <small>{main.small}</small>}</span>
      </button>
      {beside.map((one) => (
        <button class="side" key={one.act} onClick={() => press(one.act)}>
          {inRing.includes(one.act) ? <span class="letter" aria-hidden="true"><Sign act={one.act} /></span> : <Sign act={one.act} />}{one.name}
        </button>
      ))}
    </div>
  )
}

// The two below it, as the family chose: what each says, the entry it's about, and its buttons
interface Below {
  kind: string
  tile: Tile
  of: Entry | undefined
  buttons: { name: string; label?: string; icon?: IconName; press: () => void }[]
}
export const below = computed((): Below[] => tiles.value.flatMap((kind): Below[] => {
  if (off.value.has(kind as Kind)) return []
  if (kind === 'diaper') {
    const buttons = [{ name: keys.wet, press: () => void diaper('wet') }, { name: keys.dirty, press: () => void diaper('dirty') }]
    return [{ kind, tile: diaperTile(here.value), of: diaperToTell(here.value), buttons }]
  }
  if (kind === 'sleep') {
    const tile = sleepTile(here.value)
    const button = tile.asleep ? { name: keys.awake, icon: 'sun' as const, press: () => void wakeUp() } : { name: keys.asleep, icon: 'moon' as const, press: () => void fallAsleep() }
    return [{ kind, tile, of: sleepToTell(here.value), buttons: [button] }]
  }
  const thing = things.find((one) => one.kind === kind)
  if (!thing) return []
  const { icon, sheet, entry } = thing
  const [tile, of] = [otherTile(thing.kind, here.value), otherToTell(thing.kind, here.value)]
  const name = of?.running ? keys.stop : entry?.running ? keys.start : keys.add
  const press = () => void (of?.running ? stop(of) : sheet ? open(sheet) : other(entry!))
  return [{ kind, tile, of, buttons: [{ name, label: `${name} ${tile.name.toLowerCase()}`, icon, press }] }]
}))

export const Dock = () => (
  <div class="dock">
    {!noFeeds.value && <FeedButtons />}
    <div class="tiles">
      {below.value.map(({ kind, tile, of, buttons }) => (
        <section class="tile" key={kind}>
          <div class="shows">
            <h2>{tile.name} <small>{tile.words.replace(/ ago$/, '')}{tile.ago && <span class="after"> ago</span>}</small></h2>
            <Over of={of} />
          </div>
          <div class="pair">
            {buttons.map(({ name, label, icon, press }) => <button key={name} aria-label={label} onClick={press}>{icon && <Icon name={icon} size={20} />}{name}</button>)}
          </div>
        </section>
      ))}
    </div>
  </div>
)
