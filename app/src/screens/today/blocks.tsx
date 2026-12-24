// Blocks: a colour for each thing, and numbers as large as they'll go. It's all plain HTML.
import { useLayoutEffect, useRef } from 'preact/hooks'
import { onLines, shelved, shelves } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import type { Drawn } from '../../day/drawn.ts'
import { clamp } from '../../look/day.ts'
import { atHours, drawing, expecting, furthest, hours as today, noFeeds, say, told } from '../../state.ts'
import { Strip } from '../../ui/strip.tsx'
import { behind } from '../../visit.ts'
import type { Piece } from '../../words/time.ts'
import { inFull, keys, type Tile } from '../../words/today.ts'
import { places } from '../../words/frame.ts'
import { Bands } from './bands.tsx'
import { Baby, Began, Over, Room } from './corners.tsx'
import { aboutThem, type Below, below, type FeedProps, feeds, press, Second } from './dock.tsx'
import { Key, LookBack } from './picture.tsx'
import { Lines, ours } from './shelves.tsx'
import { Slot } from './slot.tsx'
import { WaitingButtons } from './waiting.tsx'

// As large as its box allows. The size comes from a hidden model, so it doesn't change with each minute.
function useFit(shape: string) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = box.current!
    const model = el.lastElementChild as HTMLElement
    const wide = (size: number) => {
      model.style.fontSize = `${size}px`
      return model.offsetWidth
    }
    const fit = () => {
      // Below a certain size only the digits get smaller, and the units stay as they are.
      const units = wide(0)
      const besideThem = (el.clientWidth - units) / (wide(50) - units) / 2
      const size = Math.min(besideThem, el.clientWidth / wide(100), el.clientHeight / model.offsetHeight) * 100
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
const hourly: Piece[] = [{ n: '0', unit: 'h' }, { n: '00', unit: 'min' }]
const many = (all: Piece[]) => all.reduce((sum, one) => sum + one.n.length, all.length)
const widest = (all: readonly Piece[][]) => all.reduce((most, one) => (many(one) > many(most) ? one : most), hourly)

// The headings say the same in full, so nobody hears these. `of` is the entry they're about. Digits that stand beside
// others are given all of them as `like`, and then they're all as large as the widest can be. One from another day is wider still.
export const aTime: Piece[][] = [[{ n: '00:00', unit: 'pm' }]] // While looking back, 9:54 and 10:45 are as large.
export function Digits({ pieces, ago = false, of, like }: { pieces: Piece[]; ago?: boolean; of?: Entry | undefined; like?: readonly Piece[][] }) {
  const zeros = (like ? widest([...like, pieces]) : pieces).map((one) => ({ ...one, n: one.n.replace(/\d/g, '0') }))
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

// "1 h 02 min", so that the digits don't move from one minute to the next
export const short = ([first, then]: Piece[]) => (!first ? [] : then ? [first, { ...then, n: then.n.padStart(2, '0') }] : [first])

// What a finger on the strip means: the feed whose mark is nearest, or that moment. `x` counts from where the strip begins.
export function markAt({ feeds }: Drawn, x: number, wide: number) {
  const t = today.value - clamp(1 - x / wide) * furthest
  const one = feeds.filter((two) => two.t <= today.value).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0]
  return one && Math.abs(one.t - t) < (14 / wide) * furthest ? one.t : t
}

// The side or the amount stands below. While a feed runs, the large number says the rest.
export function FeedKeys({ of: { main, beside, running } = feeds.value, whose, only = false }: FeedProps & { only?: boolean }) {
  const { on, before } = aboutThem(whose)
  return (
    <div class="buttons">
      <button class="main" data-act={main.act} aria-label={before + inFull(main, true)} onClick={on(() => press(main.act, true))}><span>{main.name}</span> {!running && main.small && <small>{main.small}</small>}</button>
      {!only && beside.map((one) => <button key={one.act} aria-label={before + inFull(one, true)} onClick={on(() => press(one.act))}><span>{one.name}</span> {one.small && <small>{one.small}</small>}</button>)}
    </div>
  )
}

// Sleep has two colours, by what its button would do.
export const kindOf = (kind: string, buttons: Below['buttons']) => (kind === 'sleep' ? `nap ${buttons[0]?.act === 'asleep' ? 'awake' : ''}` : kind === 'diaper' ? 'diaper' : 'thing')
const Name = ({ name, words }: Tile) => <h2 aria-label={words && `${name} ${words}`}>{name}</h2>

// An older one, or somebody who isn't there yet, stands on a line above everything.
const Others = () => (onLines.value.length > 0 || ours.value.length > 0) && <div class="olders"><Lines /></div>

const Waiting = () => (
  <section aria-label={places.today} class="page today waiting">
    <Others />
    <section class="block fed">
      <h1 class="unseen">{say.value.big}</h1>
      <Words words={say.value.big} />
      <WaitingButtons />
    </section>
    <Slot><Room /></Slot>
  </section>
)

const Several = () => (
  <section aria-label={places.today} class="page today shelved" style={{ '--bands': shelves.value.length }}>
    <Others />
    <Bands />
    <Slot><Room /></Slot>
  </section>
)

export function BlocksToday() {
  if (shelved.value) return <Several />
  return expecting.value ? <Waiting /> : <Today />
}

function Today() {
  const s = say.value
  const pair = below.value.map(({ tile }) => short(tile.pieces)).filter(([one]) => /\d/.test(one?.n ?? '')) // "Just now" makes no number smaller.
  const strip = useRef<HTMLDivElement>(null)
  const shown = today.value - behind.value
  const wide = () => strip.current!.offsetWidth
  const near = (x: number) => markAt(drawing.value, x + strip.current!.parentElement!.offsetLeft - strip.current!.offsetLeft, wide()) // Both stand in the block.
  return (
    <section aria-label={places.today} class={`page today ${['none', 'fewer'][below.value.length] ?? ''}`}>
      <Others />
      <section class={`block fed ${noFeeds.value ? 'none' : ''}`}>
        <h1 aria-label={[s.lead, s.big].filter(Boolean).join(' ')}><Began words={s.lead} /></h1>
        {s.pieces.length > 0 && <p class="detail">{s.brief ?? s.more}</p>}
        {!s.time && <Baby />}
        <Key />
        <Over of={told.value} />
        <LookBack hours={(dx) => (-dx / wide()) * furthest} near={near}>
          {s.pieces.length ? <Digits pieces={short(s.pieces)} ago={s.ago} {...(s.time ? { like: aTime } : {})} /> : <Words words={s.big} />}
          <div class="ago" ref={strip}><Strip day={drawing.value} from={shown - furthest} to={shown} until={shown} mark={atHours.value - behind.value} /></div>
        </LookBack>
        {!noFeeds.value && <FeedKeys />}
      </section>
      {below.value.map(({ kind, tile, of, buttons }, i) => (
        <section class={`block ${kindOf(kind, buttons)}`} style={{ gridArea: i ? 'right' : 'left' }} key={kind}>
          <Name {...tile} />
          <Second {...tile} />
          {tile.pieces.length ? <Digits pieces={short(tile.pieces)} ago={tile.ago} like={pair} of={of} /> : <div class="digits" />}
          <div class="buttons">{buttons.map(({ act, label, press }) => <button key={act} class={kind === 'sleep' ? 'main' : undefined} aria-label={label} onClick={press}>{keys[act]}</button>)}</div>
        </section>
      ))}
      <Slot><Room /></Slot>
    </section>
  )
}
