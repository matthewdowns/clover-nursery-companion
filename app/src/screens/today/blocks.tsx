// Blocks: a colour for each thing, and numbers as large as they'll go. It's all plain HTML.
import { useLayoutEffect, useRef } from 'preact/hooks'
import type { Entry } from '../../core/index.ts'
import { atHours, drawing, expecting, furthest, here, hours as today, noFeeds, off, say, told } from '../../state.ts'
import { Strip } from '../../ui/strip.tsx'
import { behind } from '../../visit.ts'
import type { Piece } from '../../words/time.ts'
import { diaperTile, diaperToTell, keys, mainName, sleepTile, sleepToTell, type Tile } from '../../words/today.ts'
import { places } from '../../words/frame.ts'
import { diaper, fallAsleep, wakeUp } from './acts.ts'
import { Baby, Over, Room } from './corners.tsx'
import { feeds, press } from './dock.tsx'
import { LookBack } from './picture.tsx'
import { Slot } from './slot.tsx'
import { WaitingButtons } from './waiting.tsx'

// As large as its box allows. The size comes from a hidden model, so it doesn't change with each minute.
function useFit(shape: string) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = box.current!
    const model = el.lastElementChild as HTMLElement
    const fit = () => {
      const size = Math.min(el.clientWidth / model.offsetWidth, el.clientHeight / model.offsetHeight) * 100
      if (size > 0 && size < Infinity) el.style.setProperty('--size', `${Math.floor(size * 2) / 2}px`)
    }
    fit()
    const sized = new ResizeObserver(fit)
    sized.observe(el)
    document.fonts.addEventListener('loadingdone', fit)
    return () => {
      sized.disconnect()
      document.fonts.removeEventListener('loadingdone', fit)
    }
  }, [shape])
  return box
}

// The widest of these, and never less than an hour and some minutes
const hourly: Piece[] = [{ n: '0', unit: 'h' }, { n: '00', unit: '' }]
const many = (all: Piece[]) => all.reduce((sum, one) => sum + one.n.length, all.length)
const widest = (all: readonly Piece[][]) => all.reduce((most, one) => (many(one) > many(most) ? one : most), hourly)

// The headings say the same in full, so nobody hears these. `of` is the entry they're about. Digits that stand beside
// others are given all of them as `like`, and then they're all as large as the widest can be.
const aTime: Piece[][] = [[{ n: '00:00', unit: 'pm' }]] // While looking back, 9:54 and 10:45 are as large.
export function Digits({ pieces, ago = false, of, like }: { pieces: Piece[]; ago?: boolean; of?: Entry | undefined; like?: readonly Piece[][] }) {
  const zeros = (like ? widest(like) : pieces).map((one) => ({ ...one, n: one.n.replace(/\d/g, '0') }))
  const box = useFit(JSON.stringify([zeros, ago]))
  const line = (all: Piece[]) => all.map((one, i) => (
    <span key={i}>{one.n}<small>{one.unit}{ago && i === all.length - 1 && <>{one.unit && <br />}ago</>}</small></span>
  ))
  return <div class="digits" ref={box}><Over of={of} /><p aria-hidden="true">{line(pieces)}</p><p class="model" aria-hidden="true">{line(zeros)}</p></div>
}

// A word on each line
export function Words({ words }: { words: string }) {
  const box = useFit(words)
  const lines = () => words.split(' ').map((one, i) => <span key={i}>{one}</span>)
  return <div class="digits words" ref={box} aria-hidden="true"><p>{lines()}</p><p class="model">{lines()}</p></div>
}

// "1 h 02", without the last unit
export const short = ([first, then]: Piece[]) => (!first ? [] : then ? [first, { n: then.n.padStart(2, '0'), unit: '' }] : [first])

const Name = ({ name, words }: Tile) => <h2 aria-label={words && `${name} ${words}`}>{name}</h2>

const Waiting = () => (
  <section aria-label={places.today} class="page today waiting">
    <section class="block fed">
      <h1 class="unseen">{say.value.big}</h1>
      <Words words={say.value.big} />
      <WaitingButtons />
    </section>
    <Slot><Room /></Slot>
  </section>
)

export function BlocksToday() {
  if (expecting.value) return <Waiting />
  return <Today />
}

function Today() {
  const s = say.value
  const { main, beside } = feeds.value
  const nap = sleepTile(here.value)
  const change = diaperTile(here.value)
  const pair = [short(nap.pieces), short(change.pieces)]
  const strip = useRef<HTMLDivElement>(null)
  const shown = today.value - behind.value
  const wide = () => strip.current!.offsetWidth
  const near = (x: number) => today.value - Math.min(1, Math.max(0, 1 - (x - strip.current!.offsetLeft) / wide())) * furthest
  const [changes, naps] = [!off.value.has('diaper'), !off.value.has('sleep')]
  return (
    <section aria-label={places.today} class={`page today ${changes && naps ? '' : 'fewer'}`}>
      <section class={`block fed ${noFeeds.value ? 'none' : ''}`}>
        <h1 aria-label={[s.lead, s.big].filter(Boolean).join(' ')}>{s.lead}</h1>
        {s.pieces.length > 0 && <p class="detail">{s.brief ?? s.more}</p>}
        {!s.time && <Baby />}
        <Over of={told.value} />
        <LookBack hours={(dx) => (-dx / wide()) * furthest} near={near}>
          {s.pieces.length ? <Digits pieces={short(s.pieces)} ago={s.ago} {...(s.time ? { like: aTime } : {})} /> : <Words words={s.big} />}
          <div class="ago" ref={strip}><Strip day={drawing.value} from={shown - furthest} to={shown} until={shown} mark={atHours.value - behind.value} /></div>
        </LookBack>
        {!noFeeds.value && (
          <div class="buttons">
            <button class="main" onClick={() => press(main.act, true)}>{main.short ?? mainName(main)}</button>
            {beside.map((one) => <button key={one.act} onClick={() => press(one.act)}>{one.short ?? one.name}</button>)}
          </div>
        )}
      </section>
      {naps && (
        <section class="block nap">
          <Name {...nap} />
          {nap.pieces.length > 0 && <Digits pieces={short(nap.pieces)} like={pair} of={sleepToTell(here.value)} />}
          <div class="buttons">{nap.asleep ? <button class="main" onClick={wakeUp}>{keys.awake}</button> : <button class="main" onClick={fallAsleep}>{keys.asleep}</button>}</div>
        </section>
      )}
      {changes && (
        <section class="block diaper">
          <Name {...change} />
          {change.pieces.length > 0 && <Digits pieces={short(change.pieces)} like={pair} of={diaperToTell(here.value)} />}
          <div class="buttons"><button onClick={() => diaper('wet')}>{keys.wet}</button><button onClick={() => diaper('dirty')}>{keys.dirty}</button></div>
        </section>
      )}
      <Slot><Room /></Slot>
    </section>
  )
}
