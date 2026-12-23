// Blocks: a colour for each thing, and numbers as large as they'll go. It's all plain HTML.
import { useLayoutEffect, useRef } from 'preact/hooks'
import { Slot } from './dock.tsx'
import { LookBack } from './picture.tsx'
import { at, diaper, fallAsleep, feed, furthest, log, night, now, stopFeed, switchSide, wakeUp } from './state.ts'
import { Strip } from './strip.tsx'
import { diaperSays, feedSays, inPieces, note, numbers, roomSays, say, sleepSays, type Piece } from './words.ts'

// The size comes from the same words with every digit as a zero, so it doesn't change with each minute.
function Digits({ pieces, ago = false }: { pieces: Piece[]; ago?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const zeros = pieces.map((one) => ({ ...one, n: one.n.replace(/\d/g, '0') }))
  const shape = JSON.stringify([zeros, ago])
  useLayoutEffect(() => {
    const el = box.current!
    const model = el.lastElementChild as HTMLElement
    const fit = () => {
      const size = Math.min(el.clientWidth / model.offsetWidth, el.clientHeight / model.offsetHeight) * 100
      el.style.setProperty('--size', `${Math.floor(size * 2) / 2}px`)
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
  const line = (all: Piece[]) => all.map((one, i) => (
    <span key={i}>{one.n}<small>{one.unit}{ago && i === all.length - 1 && <>{one.unit && <br />}ago</>}</small></span>
  ))
  return <div class="digits" ref={box}><p>{line(pieces)}</p><p class="model" aria-hidden="true">{line(zeros)}</p></div>
}

// "1 h 02", without the last unit
const short = ([first, then]: Piece[]) => (then ? [first!, { n: then.n.padStart(2, '0'), unit: '' }] : [first!])

export function BlocksToday() {
  const s = say.value
  const f = feedSays.value
  const nap = sleepSays.value
  const change = diaperSays.value
  const room = roomSays.value
  const rest = f.side === 'left' ? 'right' : 'left'
  const strip = useRef<HTMLDivElement>(null)
  const wide = () => strip.current!.offsetWidth
  const near = (x: number) => now.value - Math.min(1, Math.max(0, 1 - (x - strip.current!.offsetLeft) / wide())) * furthest.value
  return (
    <main class="page today">
      <section class="block fed">
        <h2>{s.lead}</h2>
        <p class="detail">{s.more}</p>
        {!s.time && <p class="name">Wren<span>, 11 weeks</span></p>}
        <LookBack hours={(dx) => (-dx / wide()) * furthest.value} near={near}>
          <Digits pieces={short(numbers(s))} ago={s.ago && s.mins > 0} />
          <div class="ago" ref={strip}><Strip day={log.value} from={now.value - furthest.value} to={now.value} until={now.value} mark={at.value} /></div>
        </LookBack>
        <div class="buttons">
          {f.running
            ? <><button class="main" onClick={stopFeed}>Stop</button><button onClick={switchSide}>Switch side</button></>
            : <><button class="main" onClick={() => feed(f.side)}>Start {f.side}</button><button onClick={() => feed(rest)}>{rest === 'left' ? 'Left' : 'Right'}</button><button onClick={() => feed('bottle')}>Bottle</button></>}
        </div>
      </section>
      <section class="block nap">
        <h2>{nap.asleep ? 'Asleep' : 'Awake'}</h2>
        <Digits pieces={short(inPieces(nap.mins))} />
        <div class="buttons">{nap.asleep ? <button class="main" onClick={wakeUp}>Woke up</button> : <button class="main" onClick={fallAsleep}>Asleep now</button>}</div>
      </section>
      <section class="block diaper">
        <h2>Diaper</h2>
        <Digits pieces={short(numbers({ ...change, ago: true }))} ago={change.mins > 0} />
        <div class="buttons"><button onClick={() => diaper('wet')}>Wet</button><button onClick={() => diaper('dirty')}>Dirty</button></div>
      </section>
      <Slot>
        {!night.value && <p class="block note">{note.says}<small>{note.who}</small></p>}
        <p class="block room"><b>{room.degrees}°</b>{room.air}</p>
      </Slot>
    </main>
  )
}
