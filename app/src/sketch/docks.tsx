// SKETCH: three ways for the dock to hold two children. Hills and Bloom share them.
import type { ComponentChildren } from 'preact'
import { lookAt } from '../state.ts'
import { Icon } from '../ui/icons.tsx'
import { keys, type FeedAct } from '../words/today.ts'
import { diaper, fallAsleep, wakeUp } from '../screens/today/acts.ts'
import { press } from '../screens/today/dock.tsx'
import { by, feedWordsFor, mine, ones, others, type One } from './ones.ts'

// As large as its box allows, for names of any length
export const Fit = ({ children, words }: { children: ComponentChildren; words: string }) => <span class="fit" style={{ '--letters': words.length }}><span>{children}</span></span>

export function Sign({ act }: { act: FeedAct }) {
  if (act === 'left') return <>L</>
  if (act === 'right') return <>R</>
  if (act === 'stop') return <i />
  if (act === 'switch') return <Icon name="switch" />
  if (act === 'bottle') return <Icon name="bottle" />
  if (act === 'tube') return <Icon name="drop" />
  return <Icon name="plus" />
}

// How the other one is right now, and the way there
export function Line({ one }: { one: One }) {
  const { name, news } = one
  return (
    <button class={`other ${news.running ? 'lit' : ''}`} onClick={() => lookAt(one.number)}>
      <span class="ember" aria-hidden="true">{news.asleep ? <Icon name="moon" size={20} /> : <i />}</span>
      <span class="says"><span><b>{name}</b> {news.does} <b>{news.time}</b></span>{news.how && <small>{news.how}</small>}</span>
      <Icon name="later" size={20} />
    </button>
  )
}

export function Pill({ one, spare = false }: { one: One; spare?: boolean }) {
  const { main, beside, running } = one.feeds
  const { title, small } = feedWordsFor(one, main)
  return (
    <div class={`feed ${running ? 'running' : ''} ${one.inView ? 'inview' : 'beyond'}`}>
      <button class="main" onClick={by(one, () => press(main.act, true))}>
        <span class="disc" aria-hidden="true"><Sign act={main.act} /></span>
        <span class="text"><b><Fit words={title}>{title}</Fit></b> <small>{spare || one.inView || !one.news.brief || running ? small : `${small}, fed ${one.news.time}`}</small></span>
      </button>
      {one.inView
        ? beside.map((two) => (
          <button class="side" key={two.act} onClick={by(one, () => press(two.act))}>
            {two.act === 'left' || two.act === 'right' ? <span class="letter" aria-hidden="true"><Sign act={two.act} /></span> : <Sign act={two.act} />}{two.name}
          </button>
        ))
        : <button class="side" onClick={() => lookAt(one.number)}><Icon name="later" />Show</button>}
    </div>
  )
}

const Nap = ({ one, brief = false }: { one: One; brief?: boolean }) => one.sleep.asleep
  ? <button onClick={by(one, wakeUp)}><Icon name="sun" size={20} /><span>{keys.awake}</span></button>
  : <button onClick={by(one, fallAsleep)}><Icon name="moon" size={20} /><span>{brief ? 'Asleep' : keys.asleep}</span></button>

const Diapers = ({ one }: { one: One }) => <><button onClick={by(one, () => diaper('wet'))}>{keys.wet}</button><button onClick={by(one, () => diaper('dirty'))}>{keys.dirty}</button></>

const facts = ({ diaper: change, sleep }: One) => [
  change.words && `diaper ${change.words.replace(/ ago$/, '').replace(/( h \d+) min$/, '$1')}`,
  sleep.words && `${sleep.name.toLowerCase()} ${sleep.words.replace(/( h \d+) min$/, '$1')}`,
].filter(Boolean).join(', ')

// The diaper and sleep of the one in view, under their name
export const Rest = ({ one }: { one: One }) => (
  <section class="tray rest">
    <h2><Fit words={`${one.name} ${facts(one)}`}><b>{one.name}</b> <small>{facts(one)}</small></Fit></h2>
    <div class="pair"><Diapers one={one} /><Nap one={one} /></div>
  </section>
)

// Everything for one child: their name, how they are, and their keys. The feed key says when they last fed.
export function Tray({ one }: { one: One }) {
  const { main } = one.feeds
  const { news, name } = one
  const how = main.act === 'stop' ? 'Stop' : main.act === 'left' ? 'Left' : main.act === 'right' ? 'Right' : main.name
  const title = <Fit words={`${name} ${facts(one)}`}><b>{name}</b> <small>{facts(one)}</small></Fit>
  return (
    <section class={`tray ${one.inView ? 'inview' : 'beyond'} ${news.running ? 'lit' : ''}`}>
      {one.inView ? <h2>{title}</h2> : <button class="two-who" onClick={() => lookAt(one.number)}>{title}<Icon name="later" size={20} /></button>}
      <div class="pair">
        <button class="eat" onClick={by(one, () => press(main.act, true))}>
          <span class="disc" aria-hidden="true"><Sign act={main.act} /></span>
          <span class="when"><b>{how}</b> <small>{news.running ? news.brief : news.brief && <>{news.brief}<i> ago</i></>}</small></span>
        </button>
        <Diapers one={one} /><Nap one={one} brief />
      </div>
    </section>
  )
}

export function OneDock({ line = true }: { line?: boolean }) {
  return (
    <div class="dock one">
      {line && others.value.map((one) => <Line key={one.number} one={one} />)}
      <Pill one={mine.value} spare />
      <Rest one={mine.value} />
    </div>
  )
}
export const TwoPills = () => (
  <div class="dock pills">
    {ones.value.map((one) => <Pill key={one.number} one={one} />)}
    <Rest one={mine.value} />
  </div>
)
export const Trays = () => <div class="dock trays">{ones.value.map((one) => <Tray key={one.number} one={one} />)}</div>
