// When it was, in digits to type over. With two ends, changing one shows at once how long that makes it.
import { useState } from 'preact/hooks'
import { civil, isFeed, minutesBetween, utcOf, type Entry } from '../../core/index.ts'
import { clover, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Pad, useTyped } from '../../ui/pad.tsx'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Main } from '../../ui/kit.tsx'
import { controls } from '../../words/controls.ts'
import { lost, times } from '../../words/entry.ts'
import { begun, clockPiece, clockTime, lengthPieces, long, longDate, saysNothing, spanWords } from '../../words/time.ts'
import { refused } from '../../words/trouble.ts'
import { useEntry } from './page.tsx'
import { draft } from './past.tsx'
import { timed } from '../../day/log.ts'
import { between, setOf, spanOf, tidy } from './spells.ts'
import { startAt, typedEnds, type Ends, type Which } from './typed.ts'

export interface Tab<T extends string> {
  key: T
  name: string
  value: string
}
export const Tabs = <T extends string>({ all, on, turn }: { all: readonly Tab<T>[]; on: T; turn: (key: T) => void }) => (
  <div class="trio" role="group">
    {all.map(({ key, name, value }) => <button key={key} aria-pressed={on === key} onClick={() => turn(key)}>{name}<b>{value}</b></button>)}
  </div>
)

export function WhenSheet({ id }: { id: string }) {
  const [of = '', which = 'at'] = id.split('/')
  const known = useEntry(of)
  const entry = of === 'new' ? draft.value : known.entry
  if (!entry) return <Sheet title={lost.title}>{known.why && <p class="aside">{known.why}</p>}</Sheet>
  return <Digits key={entry.id} entry={entry} first={which as Which} fresh={of === 'new'} />
}

function Digits({ entry, first, fresh }: { entry: Entry; first: Which; fresh: boolean }) {
  const { zone } = local.value
  const time = now.value
  const [base, setBase] = useState<Ends>({ at: entry.at, end: entry.end }) // What the digits work on
  const [was] = useState(entry)
  const [on, turnTo] = useState<Which>(first)
  const [typed, press, setTyped] = useTyped(/^\d{0,4}$/)
  const [wrong, setWrong] = useState('')
  const part = on !== 'long' && begun(typed)
  const read = !typed ? base : part && saysNothing(typed, local.value.twelve) ? null : typedEnds(base, on, typed, time, zone)
  const { at, end } = read ?? base
  const two = end !== undefined || !!entry.running || on !== 'at'
  const minutes = minutesBetween(at, end ?? time)

  const set = (ends: Ends) => {
    setBase(ends)
    setTyped('')
  }
  const turn = (key: Which) => {
    set({ at, end })
    turnTo(key)
  }
  // The same time on the wall, some days or half a day away
  const beside = (utc: number, days: number, half = 0) => {
    const { year, month, day, hour, minute } = civil(utc, zone)
    return utcOf(zone, year, month, day + days, (((hour + half) % 24) * 60 + minute) * 60)
  }
  const flip = () => {
    const to = beside(on === 'at' ? at : end!, 0, 12)
    set(on === 'at' ? startAt({ at, end }, to > time ? beside(to, -1) : to, time) : { at, end: to > at ? to : beside(to, 1) })
  }
  const day = (days: number) => set({ at: beside(at, days), end: end && beside(end, days) })
  const later = Math.max(beside(at, 1), end ? beside(end, 1) : 0)

  const nothing = !fresh && on !== 'at' && end === undefined && at === entry.at // Still on its way, and no end is typed
  const why = Math.max(at, end ?? 0) > time + 59 ? times.toCome : end !== undefined && end - at < 60 ? times.tooEarly : ''
  const done = async () => {
    if (fresh) draft.value = timed(entry, at, end)
    else {
      const { id, running } = entry
      const span = spanOf(entry, time)
      const set = span && end !== undefined ? { ...setOf(tidy(between(span, at, end))), ...(running ? { running: null } : {}) } : { at }
      // Somebody else may have ended it meanwhile. Whoever only changes its start leaves that as it is.
      const did = await (running && end !== undefined && at === entry.at ? clover.stop(id, end) : clover.edit(id, set, end === undefined && entry.at === was.at ? undefined : was))
      if (!did.ok) return setWrong(refused(did))
    }
    shut()
  }

  const shown = on === 'at' ? at : end
  const piece = shown === undefined || on === 'long' ? undefined : clockPiece(shown, local.value)
  const digits = typed.length > 2 ? `${typed.slice(0, -2)}:${typed.slice(-2)}` : typed
  const ticks = on === 'long' && end === undefined && !typed // Nobody has each minute that passes read out.
  const lengths = isFeed(entry.kind) || entry.kind === 'pump' ? [10, 15, 20, 30] : [30, 60, 90, 120]
  return (
    <Sheet
      kind="clock" title={on === 'long' ? times.took : !two ? times.when : on === 'at' ? times.whenStart : times.whenEnd}
      foot={<Main lacks={why || (!read ? times.wholeFirst : nothing && times.endFirst)} onClick={done}>{fresh ? times.done : !read || nothing ? times.save() : end !== undefined ? entry.running && at === entry.at ? times.saveEnd(clockTime(end, local.value)) : times.save(spanWords(at, end, local.value)) : (two ? times.saveStart : times.save)(clockTime(at, local.value))}</Main>}
    >
      {two && (
        <Tabs
          on={on} turn={turn} all={[
            { key: 'at', name: times.start, value: clockTime(at, local.value) },
            { key: 'end', name: times.end, value: end === undefined ? times.still(entry) : clockTime(end, local.value) },
            { key: 'long', name: times.long, value: long(minutes) },
          ]}
        />
      )}
      <p class="typed" aria-live={ticks ? 'off' : 'polite'}>
        {!read || part ? digits : piece
          ? <>{piece.n}{piece.unit && <button class="half" aria-label={`${piece.unit}. ${piece.unit === 'am' ? controls.toPm : controls.toAm}`} onClick={flip}>{piece.unit}<Icon name="switch" size={16} width={2.2} /></button>}</>
          : on === 'end' ? <span class="none">0:00</span> : lengthPieces(minutes).map((one) => <span key={one.unit}>{one.n}<small> {one.unit}</small></span>)}
      </p>
      <p class="aside" role="status">{wrong || why}</p>
      {on === 'at' && (
        <div class="turns">
          <button aria-label={controls.dayBefore} onClick={() => day(-1)}><Icon name="earlier" /></button>
          <span role="status">{longDate(at, local.value)}</span>
          <button aria-label={controls.dayAfter} disabled={later > time} onClick={() => day(1)}><Icon name="later" /></button>
        </div>
      )}
      {on === 'long' && <div class="chips">{lengths.map((one) => <button key={one} aria-pressed={end !== undefined && minutes === one} onClick={() => set({ at, end: at + one * 60 })}>{times.length(one)}</button>)}</div>}
      <Pad press={press} />
    </Sheet>
  )
}
