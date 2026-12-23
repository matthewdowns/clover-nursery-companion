// Blocks with more than one child: everything about each of them stands under their name, with their day beside it.
// Nothing has to turn, so it all works for everyone at any time.
import { useRef } from 'preact/hooks'
import type { Child } from '../../core/index.ts'
import { forThem, numberInView, shelves, turnTo } from '../../children.ts'
import { atHours, drawingOf, furthest, hereOf, hours as today, noFeeds, off, say, sentence } from '../../state.ts'
import { Strip } from '../../ui/strip.tsx'
import { behind } from '../../visit.ts'
import { nameFor } from '../../words/children.ts'
import { feedThem, shelfWords, tight } from '../../words/shelf.ts'
import type { Piece } from '../../words/time.ts'
import { diaperTile, diaperToTell, entryAt, feedToTell, keys, mainName, sleepTile, sleepToTell, type Tile } from '../../words/today.ts'
import { diaper, fallAsleep, wakeUp } from './acts.ts'
import { Digits, short, Words } from './blocks.tsx'
import { Over } from './corners.tsx'
import { feedsOf, press } from './dock.tsx'
import { LookBack } from './picture.tsx'
import { Unseen } from './shelves.tsx'

const Pieces = ({ pieces }: { pieces: Piece[] }) => <>{pieces.map(({ n, unit }) => <span key={unit}>{n}{unit && <small>{unit}</small>}</span>)}</>

// A heading with its number beside it
const Beside = ({ tile: { name, words, pieces }, of }: { tile: Tile; of: Parameters<typeof Over>[0]['of'] }) => (
  <div class="factual">
    <h2 aria-label={words && `${name} ${words}`}>{name}</h2>
    <b aria-hidden="true"><Pieces pieces={short(pieces)} /></b>
    <Over of={of} />
  </div>
)

function Band({ one }: { one: Child }) {
  const { number } = one
  const name = nameFor(one)
  const here = hereOf(number)
  const inView = number === numberInView.value
  const s = inView ? say.value : sentence(here)
  const { main, running } = feedsOf(here, number)
  const nap = sleepTile(here)
  const strip = useRef<HTMLDivElement>(null)
  const shown = today.value - behind.value
  const wide = () => strip.current!.offsetWidth
  const at = inView ? atHours.value - behind.value : shown
  return (
    <section class={`band ${inView ? 'inview' : ''}`} aria-label={name}>
      <div class="byname">
        <h1><button class="turn" aria-pressed={inView} onClick={() => turnTo(number)}>{name}</button></h1>
        <LookBack number={number} hours={(dx) => (-dx / wide()) * furthest} near={(x) => today.value - Math.min(1, Math.max(0, 1 - x / wide())) * furthest}>
          <div class="ago" ref={strip}><Strip day={drawingOf(number)} from={shown - furthest} to={shown} until={shown} mark={at} /></div>
        </LookBack>
      </div>
      <div class={`quilt ${off.value.has('sleep') || off.value.has('diaper') ? 'fewer' : ''}`}>
        <section class={`block fed ${running ? 'lit' : ''} ${noFeeds.value ? 'none' : ''}`}>
          <h2 aria-label={[s.lead, s.big].filter(Boolean).join(' ')}>{s.lead}</h2>
          {s.pieces.length ? <Digits pieces={short(s.pieces)} ago={s.ago} of={s.time ? entryAt(at, here) : feedToTell(here)} /> : <Words words={s.big} />}
          {s.pieces.length > 0 && <p class="detail">{tight(s.brief ?? s.more)}</p>}
          {!noFeeds.value && <div class="buttons"><button class="main" onClick={forThem(number, () => press(main.act, true))}><Unseen>{feedThem(name)}</Unseen>{main.short ?? mainName(main)}</button></div>}
        </section>
        {!off.value.has('sleep') && (
          <section class="block nap">
            <Beside tile={nap} of={sleepToTell(here)} />
            <div class="buttons">
              {nap.asleep
                ? <button class="main" aria-label={shelfWords.wokeUp(name)} onClick={forThem(number, wakeUp)}>{keys.awake}</button>
                : <button class="main" aria-label={shelfWords.isAsleep(name)} onClick={forThem(number, fallAsleep)}>{keys.asleep}</button>}
            </div>
          </section>
        )}
        {!off.value.has('diaper') && (
          <section class="block diaper">
            <Beside tile={diaperTile(here)} of={diaperToTell(here)} />
            <div class="buttons">
              <button aria-label={shelfWords.wet(name)} onClick={forThem(number, () => diaper('wet'))}>{keys.wet}</button>
              <button aria-label={shelfWords.dirty(name)} onClick={forThem(number, () => diaper('dirty'))}>{keys.dirty}</button>
            </div>
          </section>
        )}
      </div>
    </section>
  )
}

export const Bands = () => <>{shelves.value.map((one) => <Band key={one.id} one={one} />)}</>
