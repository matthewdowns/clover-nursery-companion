// Back from an afternoon out: the hours since then as a page to fill in. Tap a time, then what happened.
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Entry, NewEntry } from '../../core/index.ts'
import { bothSides, sideOf } from '../../day/log.ts'
import { clover, entries, family, local, log, now, off } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { amount, kindWords } from '../../words/entries.ts'
import { catchUp as say, diaper, headline, late, plain, sides } from '../../words/entry.ts'
import { clockPiece, clockTime } from '../../words/time.ts'
import { refused } from '../../words/trouble.ts'
import { other } from '../today/acts.ts'
import { hoursSince, likeLast, most, putAt, quarter, sleptIn, startedIn, type Put } from './table.ts'

const tone = (one: Entry) => (one.kind === 'diaper' ? 'changed' : one.kind === 'breast' || one.kind === 'bottle' || one.kind === 'tube' || one.kind === 'solids' ? 'fed' : '')

// In a word, as there's room for no more
function short(one: Entry): string {
  if (one.kind === 'breast') return bothSides(one) ? late.short.both : sides.short[sideOf(one) ?? 'left']
  if (one.kind === 'bottle' || one.kind === 'tube') return one.d.ml === undefined ? late.short[one.kind] : amount(one.d.ml, local.value)
  if (one.kind === 'diaper') return diaper.kinds.find(([what]) => what === one.d.what)?.[1] ?? kindWords('diaper')
  return kindWords(one.kind)
}

export function CatchUp() {
  const time = now.value
  const [more, setMore] = useState(0)
  const [on, turn] = useState<number>() // The quarter that was tapped
  const [from, setFrom] = useState<number>() // Asleep since then, and nobody said yet until when
  const added = useRef(new Map<string, { id: string; made: number }>())
  const [count, setCount] = useState(0)
  const [wrong, setWrong] = useState('')
  const { zone } = local.value
  // The table stays as it opened, while what's added to it moves the last entry.
  const hours = useRef(hoursSince(entries.value.filter((one) => one.at <= time), time, zone))
  if (more) hours.current = hoursSince([{ at: hours.current[0]! } as Entry], time, zone, more)
  if (more) setMore(0)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [])

  const things = [...log.value.feeds, ...log.value.diapers, ...log.value.others]
  const { feeds } = family.value
  const kinds: Put[] = [
    ...(feeds === 'bottle' || feeds === 'tube' ? [] : ['left', 'right'] as const), ...(feeds === 'tube' ? ['tube'] as const : []), 'bottle', ...(off.value.has('sleep') ? [] : ['sleep'] as const), 'wet', 'dirty', 'both',
  ]

  const put = async (what: Put, at: number, until?: number) => {
    const key = `${what} ${at}`
    const had = added.current.get(key)
    if (had) {
      // The same tap again takes it back, unless a finger bounced.
      if (performance.now() - had.made < 1500) return
      added.current.delete(key)
      const gone = await clover.remove(had.id)
      if (gone.ok) setCount((n) => n - 1)
      return
    }
    added.current.set(key, { id: '', made: performance.now() })
    const done = await other({ ...putAt(what, at, until), ...(what === 'bottle' || what === 'tube' ? likeLast(log.value, what, at) : {}) } as NewEntry)
    setWrong(done.ok ? '' : refused(done))
    if (!done.ok) return void added.current.delete(key)
    added.current.set(key, { id: done.id, made: performance.now() })
    setCount((n) => n + 1)
  }
  const tap = (at: number) => {
    if (from === undefined) return turn(on === at ? undefined : at)
    if (at <= from) return turn(at), setFrom(at)
    void put('sleep', from, at)
    setFrom(undefined)
    turn(at)
  }

  const inside = on === undefined ? [] : [...log.value.sleeps.filter((one) => sleptIn([one], on, time)), ...startedIn(things, on)]
  return (
    <Sheet
      kind="table" title={say.title}
      foot={(
        <>
          {wrong && <p class="wrong" role="alert">{wrong}</p>}
          <div class="there">
            {from !== undefined ? <p>{say.until}</p> : on === undefined ? <p>{say.when}</p> : <b>{clockTime(on, local.value)}</b>}
            {from === undefined && inside.map((one) => <button key={one.id} class={tone(one)} onClick={() => open(`entry/${one.id}`)}>{plain(headline(one, time, local.value))}<Icon name="later" size={16} width={2.4} /></button>)}
          </div>
          {from === undefined ? (
            <div class="palette">
              {kinds.map((what) => (
                <button
                  key={what} class={`tint ${what === 'sleep' ? 'slept' : what === 'wet' || what === 'dirty' || what === 'both' ? 'changed' : ''}`} disabled={on === undefined} aria-pressed={added.current.has(`${what} ${on}`)}
                  onClick={() => (what === 'sleep' ? setFrom(on) : void put(what, on!))}
                >{say.put[what]}</button>
              ))}
              <button class="chief" onClick={shut}>{say.done}{count > 0 && <small>{say.added(count)}</small>}</button>
            </div>
          ) : (
            <div class="palette two">
              <button onClick={() => { void put('sleep', from); setFrom(undefined) }}>{say.still}</button>
              <button onClick={() => setFrom(undefined)}>{say.back}</button>
            </div>
          )}
        </>
      )}
    >
      <div class="quarters" ref={end}>
        {hours.current.length < most && <div><button class="more" onClick={() => setMore(3)}>{say.earlier}</button></div>}
        {hours.current.map((hour) => {
          const { n, unit } = clockPiece(hour, local.value)
          return (
            <div key={hour} role="group" aria-label={clockTime(hour, local.value)}>
              <span>{n.replace(':00', '')}{unit && <small> {unit}</small>}</span>
              {[0, 1, 2, 3].map((i) => {
                const at = hour + i * quarter
                const here = startedIn(things, at)
                const slept = sleptIn(log.value.sleeps, at, time) || (from !== undefined && at === from)
                return (
                  <button
                    key={at} class={`cell ${slept ? 'slept' : ''}`} disabled={at > time} aria-pressed={on === at} onClick={() => tap(at)}
                  >
                    <span class="unseen">{[clockTime(at, local.value), ...here.map((one) => plain(headline(one, time, local.value))), slept ? say.put.sleep : ''].filter(Boolean).join('. ')}</span>
                    {here.map((one) => <i key={one.id} class={tone(one)} aria-hidden="true">{short(one)}</i>)}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
    </Sheet>
  )
}
