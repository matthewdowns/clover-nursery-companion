// The buttons. Hills and Bloom share all of them, and Blocks has its own.
import { computed } from '@preact/signals'
import { nextSideFor, numberInView, several } from '../../children.ts'
import { during } from '../../day/log.ts'
import { canChange, clover, family, here, may, noFeeds, off } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { diaperTile, diaperToTell, type FeedAct, feedSay, keys, mainName, sleepTile, sleepToTell, type Here } from '../../words/today.ts'
import { asking, diaper, fallAsleep, feed, stopFeed, switchSide, wakeUp } from './acts.ts'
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

export function Sign({ act }: { act: FeedAct }) {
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
        <span class="text"><b>{main.brief ? <><span class="full">{mainName(main)}</span><span class="tiny">{main.brief}</span></> : mainName(main)}</b> {main.small && <small>{main.smaller ? <><span class="full">{main.small}</span><span class="tiny">{main.smaller}</span></> : main.small}</small>}</span>
      </button>
      {beside.map((one) => (
        <button class="side" key={one.act} onClick={() => press(one.act)}>
          {inRing.includes(one.act) ? <span class="letter" aria-hidden="true"><Sign act={one.act} /></span> : <Sign act={one.act} />}{one.name}
        </button>
      ))}
    </div>
  )
}

export function Dock() {
  const change = diaperTile(here.value)
  const nap = sleepTile(here.value)
  return (
    <div class="dock">
      <Lines />
      {!noFeeds.value && <FeedButtons />}
      <div class="tiles">
        {!off.value.has('diaper') && (
          <section class="tile">
            <div class="shows">
              <h2>{change.name} <small>{change.words.replace(/ ago$/, '')}{change.ago && <span class="after"> ago</span>}</small></h2>
              <Over of={diaperToTell(here.value)} />
            </div>
            <div class="pair">
              <button onClick={() => diaper('wet')}>{keys.wet}</button>
              <button onClick={() => diaper('dirty')}>{keys.dirty}</button>
            </div>
          </section>
        )}
        {!off.value.has('sleep') && (
          <section class="tile">
            <div class="shows">
              <h2>{nap.name} <small>{nap.words}</small></h2>
              <Over of={sleepToTell(here.value)} />
            </div>
            <div class="pair">
              {nap.asleep
                ? <button onClick={wakeUp}><Icon name="sun" size={20} />{keys.awake}</button>
                : <button onClick={fallAsleep}><Icon name="moon" size={20} />{keys.asleep}</button>}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
