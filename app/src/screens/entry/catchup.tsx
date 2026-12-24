// Back from an afternoon out: the hours since then as a page to fill in. Tap a time, then what happened.
// With a date it's that whole day, for what nobody wrote down back then.
import { useEffect, useRef, useState } from 'preact/hooks'
import { numberInView } from '../../children.ts'
import { dayNamed, type Entry, type NewEntry } from '../../core/index.ts'
import { bothSides, sideOf } from '../../day/log.ts'
import { clover, entries, family, local, log, now, off } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { amount, kindWords } from '../../words/entries.ts'
import { catchUp as say, headline, late, plain, sides } from '../../words/entry.ts'
import { clockPiece, clockTime, monthDay } from '../../words/time.ts'
import { refused } from '../../words/trouble.ts'
import { numberOf } from '../days/calendar.ts'
import { logOn } from '../days/model.ts'
import { things } from '../things.ts'
import { other } from '../today/acts.ts'
import { leaveReceipt, made, receipts, type Receipt } from '../today/receipts.ts'
import { hoursOf, hoursSince, likeLast, most, putAt, quarter, sleptIn, startedIn, type Put } from './table.ts'

const tone = (one: Entry) => (one.kind === 'diaper' ? 'changed' : one.kind === 'breast' || one.kind === 'bottle' || one.kind === 'tube' || one.kind === 'solids' ? 'fed' : '')

// In a word, as there's room for no more. Other names are too long even for that, so they have their sign from More.
function short(one: Entry) {
  if (one.kind === 'breast') return bothSides(one) ? say.sides : sides.short[sideOf(one) ?? 'left']
  if (one.kind === 'bottle' || one.kind === 'tube') return one.d.ml === undefined ? late.short[one.kind] : amount(one.d.ml, local.value)
  if (one.kind === 'diaper') return one.d.what && one.d.what !== 'unknown' ? say.put[one.d.what] : kindWords('diaper')
  return <Icon name={things.find(({ kind }) => kind === one.kind)?.icon ?? (one.end === undefined && !one.running ? 'tag' : 'own')} size={20} />
}

export function CatchUp({ id }: { id: string }) {
  const time = now.value
  const day = id ? dayNamed(id, clover.zone.value, clover.dayStart.value) : undefined
  useEffect(() => { if (day) void clover.loadFrom(day.from) }, [id])
  const [more, setMore] = useState(0)
  const [on, turn] = useState<number>() // The quarter that was tapped
  const [from, setFrom] = useState<number>() // Asleep since then, and nobody said yet until when
  const added = useRef(new Map<string, { id: string; made: number; receipt?: Receipt | undefined }>())
  // One that was deleted on its page isn't there anymore.
  const isThere = ({ id }: { id: string }) => !id || clover.entries.value.has(id)
  const has = (key: string) => { const had = added.current.get(key); return had && isThere(had) ? had : undefined }
  const [wrong, setWrong] = useState('')
  const { zone } = local.value
  // The table stays as it opened, while what's added to it moves the last entry.
  const hours = useRef(day ? hoursOf(day, time, zone) : hoursSince(entries.value.filter((one) => one.at <= time), time, zone))
  const [first] = useState(hours.current[0])
  if (more) hours.current = hoursSince([{ at: hours.current[0]! } as Entry], time, zone, more)
  if (more) setMore(0)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!day) end.current?.scrollIntoView({ block: 'end' }) }, [])

  const its = day ? logOn(numberOf(id)).log : log.value
  const logged = [...its.feeds, ...its.diapers, ...its.others]
  const { feeds } = family.value
  const kinds: Put[] = [
    ...(feeds === 'bottle' || feeds === 'tube' ? [] : ['left', 'right'] as const), ...(feeds === 'tube' ? ['tube'] as const : []), 'bottle', ...(off.value.has('sleep') ? [] : ['sleep'] as const), 'wet', 'dirty', 'both',
  ]

  // Today shows one receipt for all of them, however this page is closed. It takes back the last one.
  const tally = (number: number) => {
    const all = [...added.current].flatMap(([key, one]) => (one.receipt && key.startsWith(`${number} `) && isThere(one) ? [one.receipt] : []))
    const last = all.at(-1)
    leaveReceipt(number, last && { ...last, made: made(), among: all })
  }

  const put = async (what: Put, at: number, until?: number) => {
    const number = numberInView.value
    const key = `${number} ${what} ${at}`
    const had = has(key)
    const was = had && clover.entries.value.get(had.id)?.entry
    // Asleep from there again, but until another time: that puts right when it ended.
    if (had && was && what === 'sleep' && was.end !== until) {
      const done = await (until === undefined ? clover.keepGoing(had.id) : clover.stoppedAt(had.id, until))
      setWrong(done.ok ? '' : refused(done))
      if (done.ok) added.current.set(key, { ...had, receipt: had.receipt && { ...had.receipt, undo: { ...done.receipt, before: null } } }), tally(number)
      return
    }
    if (had) {
      // The same tap again takes it back, unless a finger bounced.
      if (performance.now() - had.made < 1500) return
      added.current.delete(key)
      const gone = await clover.remove(had.id)
      if (gone.ok) tally(number)
      return
    }
    added.current.set(key, { id: '', made: performance.now() })
    const done = await other({ ...putAt(what, at, until), ...(what === 'bottle' || what === 'tube' ? likeLast(its, what, at) : {}) } as NewEntry)
    setWrong(done.ok ? '' : refused(done))
    if (!done.ok) return void added.current.delete(key)
    added.current.set(key, { id: done.id, made: performance.now(), receipt: [...receipts.value.values()].find((one) => one.id === done.id) })
    tally(number)
  }
  const tap = (at: number) => {
    if (from === undefined) return turn(on === at ? undefined : at)
    if (at <= from) return turn(at), setFrom(at)
    void put('sleep', from, at)
    setFrom(undefined)
    turn(at)
  }

  const asleep = (at: number) => sleptIn(its.sleeps, at, time) || (from !== undefined && at === from)
  const isNap = (at: number) => asleep(at) && !startedIn(logged, at).length
  const count = [...added.current.values()].filter(isThere).length
  const inside = on === undefined ? [] : [...startedIn(logged, on), ...its.sleeps.filter((one) => sleptIn([one], on, time))]
  return (
    <Sheet
      kind="table" title={day ? say.to(monthDay(day.from, local.value)) : say.title}
      foot={(
        <>
          {wrong && <p class="wrong" role="alert">{wrong}</p>}
          <div class="there">
            {from !== undefined ? <p>{say.until(clockTime(from, local.value))}</p> : on === undefined ? <p>{say.when}</p> : <b>{(!inside.length ? say.at : inside.some((one) => [...added.current.values()].some(({ id }) => id === one.id)) ? say.now : say.has)(clockTime(on, local.value))}</b>}
            {from === undefined && inside.map((one) => <button key={one.id} class={tone(one)} onClick={() => open(`entry/${one.id}`)}>{plain(headline(one, time, local.value))}<Icon name="later" size={16} width={2.4} /></button>)}
          </div>
          <div class="palettes">
            <div class="palette" inert={from !== undefined}>
              {kinds.map((what) => (
                <button
                  key={what} class={`tint ${what === 'sleep' ? 'slept' : what === 'wet' || what === 'dirty' || what === 'both' ? 'changed' : ''}`} disabled={on === undefined} aria-pressed={!!has(`${numberInView.value} ${what} ${on}`)}
                  onClick={() => (what === 'sleep' ? setFrom(on) : void put(what, on!))}
                >{say.put[what]}</button>
              ))}
              <button class="chief" onClick={shut}>{say.done}{count > 0 && <small>{say.added(count)}</small>}</button>
            </div>
            {from !== undefined && <div class="palette two">
              {!day && <button onClick={() => { void put('sleep', from); setFrom(undefined) }}>{say.still}</button>}
              <button onClick={() => setFrom(undefined)}>{say.back}</button>
            </div>}
          </div>
        </>
      )}
    >
      <InView />
      <div class="quarters" ref={end}>
        {!day && hours.current.length < most && <div><button class="more" onClick={() => setMore(3)}>{say.earlier}</button></div>}
        {hours.current.map((hour) => {
          const { n, unit } = clockPiece(hour, local.value)
          return (
            <div key={hour} role="group" aria-label={clockTime(hour, local.value)}>
              <span>{n.replace(':00', '')}{unit && <small> {unit}</small>}</span>
              {[0, 1, 2, 3].map((i) => {
                const at = hour + i * quarter
                const here = startedIn(logged, at)
                const slept = asleep(at)
                return (
                  <button
                    key={at} class={`cell ${slept ? 'slept' : ''}`} disabled={at > time} aria-pressed={on === at} onClick={() => tap(at)}
                  >
                    <span class="unseen">{[clockTime(at, local.value), ...here.map((one) => plain(headline(one, time, local.value))), slept ? say.put.sleep : ''].filter(Boolean).join('. ')}</span>
                    {here.map((one) => <i key={one.id} class={tone(one)} aria-hidden="true">{short(one)}</i>)}
                    {isNap(at) && (at === hours.current[0] || !isNap(at - quarter)) && <i aria-hidden="true">{say.put.sleep}</i>}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
      <p class="unseen" role="status">{hours.current[0] !== first && clockTime(hours.current[0]!, local.value)}</p>
    </Sheet>
  )
}
