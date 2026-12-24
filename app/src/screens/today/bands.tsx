// Blocks with more than one child: everything about each of them stands under their name, with their day beside it.
// Nothing has to turn, so it all works for everyone at any time.
import { useRef } from 'preact/hooks'
import type { Child } from '../../core/index.ts'
import { forThem, markOf, numberInView, shelves, turnTo, twoRows } from '../../children.ts'
import { ofUsAll } from '../../day/log.ts'
import { atHours, drawingOf, furthest, hereOf, hours as today, line, noFeeds, say, sentence } from '../../state.ts'
import { Strip } from '../../ui/strip.tsx'
import { behind } from '../../visit.ts'
import { nameFor } from '../../words/children.ts'
import { feedThem, keyInFull, shortPieces, tight } from '../../words/shelf.ts'
import type { Piece } from '../../words/time.ts'
import { entryAt, feedToTell, inFull, keys, type Tile } from '../../words/today.ts'
import { aTime, Digits, kindOf, MainWords, markAt, short, Words } from './blocks.tsx'
import { Over } from './corners.tsx'
import { belowOf, feedsOf, press } from './dock.tsx'
import { LookBack } from './picture.tsx'
import { Hat } from './shelves.tsx'

const Pieces = ({ pieces }: { pieces: Piece[] }) => <>{pieces.map(({ n, unit }) => <span key={unit}>{n}{unit && <small>{unit}</small>}</span>)}</>

// A heading with its number beside it
const Beside = ({ tile: { name, words, pieces }, of }: { tile: Tile; of: Parameters<typeof Over>[0]['of'] }) => (
  <div class="factual">
    <h2 aria-label={words && `${name} ${words}`}>{name}</h2>
    <b aria-hidden="true"><Pieces pieces={shortPieces(short(pieces))} /></b>
    <Over of={of} />
  </div>
)

function Band({ one }: { one: Child }) {
  const { number } = one
  const name = nameFor(one)
  const here = hereOf(number)
  const inView = number === numberInView.value
  const s = inView ? say.value : sentence(here)
  const feeds = feedsOf(here, number)
  const { main, beside, running } = feeds
  const rows = belowOf(here).filter(({ kind }) => !ofUsAll.has(kind))
  const strip = useRef<HTMLDivElement>(null)
  const shown = today.value - behind.value
  const wide = () => strip.current!.offsetWidth
  const at = inView ? atHours.value - behind.value : shown
  return (
    <section class={`band ${inView ? 'inview' : ''}`} aria-label={name}>
      <div class="byname">
        <h1><button class="turn" aria-pressed={inView} onClick={() => turnTo(number)}>{name}</button></h1>
        <Hat mark={markOf(number)} />
        <LookBack number={number} hours={(dx) => (-dx / wide()) * furthest} near={(x) => markAt(drawingOf(number), x, wide())}>
          <div class="ago" ref={strip}><Strip day={drawingOf(number)} from={shown - furthest} to={shown} until={shown} mark={at} /></div>
        </LookBack>
      </div>
      <div class={`quilt ${['none', 'fewer'][rows.length] ?? ''} ${twoRows.value ? 'across' : ''}`}>
        <section class={`block fed ${running ? 'lit' : ''} ${noFeeds.value ? 'none' : ''}`}>
          <h2 aria-label={[s.lead, s.big].filter(Boolean).join(' ')}>{s.lead}</h2>
          {s.pieces.length ? <Digits pieces={short(s.pieces)} ago={s.ago} of={s.time ? entryAt(line.value.utc(at), here) : feedToTell(here)} {...(s.time ? { like: aTime } : {})} /> : <Words words={s.big} />}
          {s.pieces.length > 0 && <p class="detail">{tight(s.brief ?? s.more)}</p>}
          {!noFeeds.value && (
            <div class="buttons">
              <button class="main" data-act={main.act} aria-label={feedThem(name) + inFull(main, true)} onClick={forThem(number, () => press(main.act, true))}><MainWords of={feeds} /></button>
              {twoRows.value && beside.map((one) => <button key={one.act} aria-label={feedThem(name) + inFull(one, true)} onClick={forThem(number, () => press(one.act))}><span>{one.name}</span> {one.small && <small>{one.small}</small>}</button>)}
            </div>
          )}
        </section>
        {rows.map(({ kind, tile, of, buttons }, i) => (
          <section class={`block ${kindOf(kind, buttons)}`} style={{ gridArea: i ? 'low' : 'high' }} key={kind}>
            <Beside tile={tile} of={of} />
            <div class="buttons">
              {buttons.map(({ act, press }) => <button key={act} class={kind === 'sleep' ? 'main' : undefined} aria-label={keyInFull(name, act, tile.name)} onClick={forThem(number, press)}>{keys[act]}</button>)}
            </div>
          </section>
        ))}
      </div>
    </section>
  )
}

export const Bands = () => <>{shelves.value.map((one) => <Band key={one.id} one={one} />)}</>
