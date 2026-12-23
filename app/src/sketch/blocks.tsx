// SKETCH: Blocks with two children
import { useRef } from 'preact/hooks'
import { atHours, drawing, furthest, hours as today, lookAt, say } from '../state.ts'
import { behind } from '../visit.ts'
import { Strip } from '../ui/strip.tsx'
import { diaper, fallAsleep, wakeUp } from '../screens/today/acts.ts'
import { Digits, short, Words } from '../screens/today/blocks.tsx'
import { Room } from '../screens/today/corners.tsx'
import { press } from '../screens/today/dock.tsx'
import { LookBack } from '../screens/today/picture.tsx'
import { Slot } from '../screens/today/slot.tsx'
import type { Piece } from '../words/time.ts'
import { keys, mainName } from '../words/today.ts'
import { Fit } from './docks.tsx'
import { by, idea, lead, mine, ones, others, type One } from './ones.ts'

const pieces = (brief: string): Piece[] => [...brief.matchAll(/(\d+)(?: (h|min))?/g)].map(([, n, unit]) => ({ n: n!, unit: unit ?? '' }))

// Whoever isn't in view: one block in the colour of what they're doing
const Other = ({ one: { number, name, news, sleep } }: { one: One }) => {
  const asleep = news.asleep && !news.running
  return (
    <button class={`block another ${asleep ? 'nap' : 'fed'} ${news.running ? 'lit' : ''}`} onClick={() => lookAt(number)}>
      <span class="whose"><Fit words={`${name} is feeding`}><b>{name}</b> {asleep ? 'is asleep' : news.does}</Fit><small>{asleep ? `fed ${news.time}` : news.how}</small></span>
      <Digits pieces={asleep ? short(sleep.pieces) : pieces(news.brief)} ago={!news.running && !asleep} />
    </button>
  )
}

function FedInView({ children }: { children?: preact.ComponentChildren }) {
  const s = say.value
  const { main, beside } = mine.value.feeds
  const strip = useRef<HTMLDivElement>(null)
  const shown = today.value - behind.value
  const wide = () => strip.current!.offsetWidth
  const near = (x: number) => today.value - Math.min(1, Math.max(0, 1 - (x - strip.current!.offsetLeft) / wide())) * furthest
  return (
    <section class="block fed mine">
      <h1><Fit words={`${lead.value.name}${lead.value.rest}`}><b>{lead.value.name}</b>{lead.value.rest}</Fit></h1>
      {s.pieces.length > 0 && <p class="detail">{s.more}</p>}
      {children}
      <LookBack hours={(dx) => (-dx / wide()) * furthest} near={near}>
        {s.pieces.length ? <Digits pieces={short(s.pieces)} ago={s.ago} /> : <Words words={s.big} />}
        <div class="ago" ref={strip}><Strip day={drawing.value} from={shown - furthest} to={shown} until={shown} mark={atHours.value - behind.value} /></div>
      </LookBack>
      <div class="buttons">
        <button class="main" onClick={by(mine.value, () => press(main.act, true))}>{main.short ?? mainName(main)}</button>
        {beside.map((one) => <button key={one.act} onClick={by(mine.value, () => press(one.act))}>{one.short ?? one.name}</button>)}
      </div>
    </section>
  )
}

// The other half of the orange block: narrow until somebody turns to it
const Narrow = ({ one }: { one: One }) => (
  <section class={`block fed narrow ${one.news.running ? 'lit' : ''}`}>
    <button class="two-whole" onClick={() => lookAt(one.number)}>
      <Fit words={one.name}><b>{one.name}</b></Fit>
      <small>{one.news.running ? 'feeding' : one.news.does}</small>
      <span class="tall">{pieces(one.news.brief).map((two) => <span key={two.unit}><b>{two.n}</b>{two.unit}</span>)}{!one.news.running && <span>ago</span>}</span>
    </button>
    <div class="buttons"><button class="main" onClick={by(one, () => press(one.feeds.main.act, true))}>{one.feeds.main.act === 'left' ? 'Left' : one.feeds.main.act === 'right' ? 'Right' : one.feeds.main.short ?? mainName(one.feeds.main)}</button></div>
  </section>
)

// A heading with its number beside it
const Beside = ({ name, brief }: { name: string; brief: string }) => (
  <h2 class="beside"><span>{name}</span><b>{pieces(brief).map((two) => <span key={two.unit}>{two.n}{two.unit && <small>{two.unit}</small>}</span>)}</b></h2>
)
const tight = (words: string) => words.replace(/ ago$/, '').replace(/( h \d+) min$/, '$1')

const Nap = ({ one, name = true }: { one: One; name?: boolean }) => (
  <section class="block nap">
    {name ? <><h2><Fit words={`${one.name} ${one.sleep.name}`}><b>{one.name}</b> {one.sleep.name.toLowerCase()}</Fit></h2><Digits pieces={short(one.sleep.pieces)} /></> : <Beside name={one.sleep.name} brief={tight(one.sleep.words)} />}
    <div class="buttons"><button class="main" onClick={by(one, one.sleep.asleep ? wakeUp : fallAsleep)}>{one.sleep.asleep ? keys.awake : keys.asleep}</button></div>
  </section>
)
const Change = ({ one, name = true }: { one: One; name?: boolean }) => (
  <section class="block diaper">
    {name ? <><h2><Fit words={`${one.name}’s diaper`}><b>{one.name}</b>’s diaper</Fit></h2><Digits pieces={short(one.diaper.pieces)} ago={one.diaper.ago} /></> : <Beside name="Diaper" brief={tight(one.diaper.words)} />}
    <div class="buttons"><button onClick={by(one, () => diaper('wet'))}>{keys.wet}</button><button onClick={by(one, () => diaper('dirty'))}>{keys.dirty}</button></div>
  </section>
)

// Everything for one child, as blocks under their name
const Band = ({ one }: { one: One }) => {
  const { main } = one.feeds
  return (
    <section class="band">
      <h1><Fit words={one.name}>{one.name}</Fit></h1>
      <section class={`block fed ${one.news.running ? 'lit' : ''}`}>
        <h2>{one.news.running ? 'Feeding' : 'Fed'}</h2>
        <Digits pieces={pieces(one.news.brief)} ago={!one.news.running} />
        <p class="detail">{one.news.how.replace(/^./, (first) => first.toUpperCase())}</p>
        <div class="buttons"><button class="main" onClick={by(one, () => press(main.act, true))}>{main.act === 'stop' ? 'Stop' : main.short ?? mainName(main)}</button></div>
      </section>
      <Nap one={one} name={false} />
      <Change one={one} name={false} />
    </section>
  )
}

export function BlocksTwo() {
  const one = mine.value
  return (
    <section class="page today two" data-idea={idea}>
      {idea === 3 ? ones.value.map((two) => <Band key={two.number} one={two} />) : (
        <>
          {idea === 2 ? <div class="halves">{ones.value.map((two) => (two.inView ? <FedInView key="mine" /> : <Narrow key={two.number} one={two} />))}</div> : <><FedInView />{others.value.map((two) => <Other key={two.number} one={two} />)}</>}
          <Nap one={one} />
          <Change one={one} />
        </>
      )}
      <Slot><Room /></Slot>
    </section>
  )
}
