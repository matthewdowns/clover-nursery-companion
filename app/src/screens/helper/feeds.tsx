// The buttons for a feed, as a helper has them: the first one says what's next, and the others stand beside it.
import { computed } from '@preact/signals'
import { nextSideFor, numberInView, several } from '../../children.ts'
import { during } from '../../day/log.ts'
import { canChange, clover, family, here, may } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { type FeedAct, feedSay, type Here, inFull, keys } from '../../words/today.ts'
import { asking, feed, stopFeed, switchSide } from '../today/acts.ts'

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
function Sign({ act }: { act: FeedAct }) {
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

export function FeedButtons() {
  const { main, beside, running } = feeds.value
  return (
    <div class={`feed ${running ? 'running' : ''}`}>
      <button class="main" aria-label={inFull(main)} onClick={() => press(main.act, true)}>
        <span class="disc" aria-hidden="true"><Sign act={main.act} /></span>
        <span class="text"><b>{main.name}</b> {main.small && <small>{main.small}{main.why && <span class="full">, <span>{main.why}</span></span>}</small>}</span>
      </button>
      {beside.map((one) => (
        <button class="side" key={one.act} aria-label={inFull(one)} onClick={() => press(one.act)}>
          {one.small ? <><span class="much">{logs[0]} {one.small}</span> </> : inRing.includes(one.act) ? <span class="letter"><Sign act={one.act} /></span> : one.act !== 'amount' && <Sign act={one.act} />}
          <span>{one.small ? logs[1] : one.name}</span>
        </button>
      ))}
    </div>
  )
}
