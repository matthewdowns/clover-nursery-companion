// SKETCH: the helper's page with two children. Both are there at once, and each fact stands right above its own button.
import { hours, look, night, time as light } from '../state.ts'
import { usePicture, type Paint } from '../ui/picture.ts'
import { choices } from '../ui/choices.ts'
import { factsOf, helper, hint as hints, type Fact } from '../words/helper.ts'
import { short } from '../screens/today/blocks.tsx'
import { diaper, fallAsleep, fix, receipt, receiptEntry, receiptWords, wakeUp } from '../screens/today/acts.ts'
import { press } from '../screens/today/dock.tsx'
import { drawRidges } from '../screens/helper/ridges.ts'
import { Greeting } from '../screens/helper/hero.tsx'
import { off } from '../state.ts'
import { lastOf } from '../day/log.ts'
import { amount } from '../words/entries.ts'
import { Fit } from './docks.tsx'
import { by, ones, type One } from './ones.ts'

// What the parents wrote down to tell them apart
const marks = ['Green hat', 'Yellow hat']
const last = ({ here: { log, now, local } }: One) => {
  const bottle = lastOf(log.feeds.filter((one) => one.kind === 'bottle'), now)
  return bottle?.kind === 'bottle' && bottle.d.ml ? amount(bottle.d.ml, local) : ''
}

const Said = ({ one }: { one: Fact }) => (
  <p class="tells">
    <span>{one.lead}</span>
    <span class="figure">{one.pieces.length ? short(one.pieces).map(({ n, unit }) => <span key={unit}><b>{n}</b>{unit && <small>{unit}</small>}</span>) : <b>–</b>}</span>
    <span>{one.ago ? 'ago' : '\u00a0'}</span>
  </p>
)

function Child({ one, mark }: { one: One; mark: string }) {
  const [fed, changed, slept] = factsOf(one.here, off.value) as [Fact, Fact, Fact]
  const { main } = one.feeds
  const said = receipt.value && (receiptEntry.value?.child?.[0] ?? 1) === one.number ? receiptWords.value : undefined
  return (
    <section class="kid" aria-label={one.name}>
      <header>
        <h2><Fit words={one.name}>{one.name}</Fit><small>{mark}</small></h2>
        {said && <p class="two-said"><b>{said.title}</b><button onClick={() => void fix('undo')}>Undo</button></p>}
      </header>
      <div class="col fed"><Said one={fed} /><div class="buttons"><button class="main" onClick={by(one, () => press(main.act, true))}>{main.act === 'stop' ? 'Stop' : <>Bottle {last(one) && <small>{last(one)}</small>}</>}</button></div></div>
      <div class="col diaper"><Said one={changed} /><div class="buttons"><button onClick={by(one, () => diaper('wet'))}>Wet</button><button onClick={by(one, () => diaper('dirty'))}>Dirty</button></div></div>
      <div class="col nap"><Said one={slept} /><div class="buttons"><button class="main" onClick={by(one, one.sleep.asleep ? wakeUp : fallAsleep)}>{one.sleep.asleep ? helper.awake : helper.asleep}</button></div></div>
    </section>
  )
}

// Hills: each child stands on a hill of their own. No lights, so that nothing compares the two.
const ground = (canvas: HTMLCanvasElement): Paint => {
  const hero = canvas.parentElement!
  return (ctx, w, h) => {
    const hint = hero.querySelector<HTMLElement>('.hint')!
    const right = 16 + Math.max(...[...hero.querySelectorAll<HTMLElement>('h1 > span, .hint > span')].map((one) => one.offsetLeft + one.offsetWidth))
    const kids = [...hero.querySelectorAll<HTMLElement>('.kid')]
    drawRidges(ctx, {
      w, h, words: { right, bottom: w < 360 ? -80 : hint.offsetTop + hint.offsetHeight }, ground: h + 60, hour: hours.value % 24,
      night: night.value ? 1 : 0, red: choices.value.night === 'red', rise: 1, ridges: kids.map((one) => ({ y: one.offsetTop + 6, ago: undefined, high: 0.62, breath: 0 })),
    })
    return false
  }
}
function Land() {
  const canvas = usePicture(ground, { watch: () => [light.value, ones.value], beside: 'h1, .kid' })
  return <canvas ref={canvas} aria-hidden="true" />
}

export const HeroTwo = () => (
  <section class="hero two-both">
    {look.value === 'hills' && <Land />}
    <Greeting />
    <p class="hint"><span>{hints[0]}</span></p>
    {ones.value.map((one, i) => <Child key={one.number} one={one} mark={marks[i] ?? ''} />)}
  </section>
)
