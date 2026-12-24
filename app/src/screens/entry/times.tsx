// When it was, as a line of words with times to touch, and the line of whatever lasted
import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { logWith } from '../../children.ts'
import { canRun, type Entry, type EntrySet } from '../../core/index.ts'
import { otherSide } from '../../day/log.ts'
import { local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { agoWords, dayWords, sides as words, times } from '../../words/entry.ts'
import { clockTime, long } from '../../words/time.ts'
import { Hold, type Knob } from './hold.tsx'
import { around, flipped, knobsOf, minutesOn, moved, onSide, shifted, sideToo, stepOf, type Span } from './spells.ts'

// Quick ways to set something, under a heading that says what they set
export const Ways = ({ name, children }: { name: string; children: ComponentChildren }) => <fieldset class="choice"><legend>{name}</legend><div class="chips">{children}</div></fieldset>

// Whether it may have gone on for a while. For a bottle, only what was in it matters.
const lasts = (one: Entry) => canRun(one.kind) && one.kind !== 'bottle' && one.kind !== 'tube' && !(one.kind === 'custom' && one.d.value !== undefined)

const fresh = 15 * 60 // How long the quick ways stay, in seconds
interface Props {
  entry: Entry
  edit: (set: EntrySet) => void
  stop: (e: Event, end: number) => void
}

export function When({ entry, edit }: Omit<Props, 'stop'>) {
  const time = now.value
  const { id, at, end, running, loggedAt = at } = entry
  // Logged a moment ago, and as if it had just happened
  const [offer] = useState(time - loggedAt < fresh && Math.abs(loggedAt - at) < 120)
  const at0 = (utc: number, which: 'at' | 'end', name: string) =>
    <button class="fact" aria-label={`${name} ${clockTime(utc, local.value)}`} onClick={() => open(`when/${id}/${which}`)}>{clockTime(utc, local.value)}</button>
  const from = at0(at, 'at', end === undefined && !running ? times.when : times.whenStart)
  return (
    <>
      <p class="time">
        {running ? <>{from} {times.to} <button class="fact" aria-label={`${times.now}. ${times.whenEnd}`} onClick={() => open(`when/${id}/end`)}>{times.now}</button></>
          : end === undefined ? <>{from} {agoWords(at, time, local.value)}</>
          : <>{dayWords(at, time, local.value)}, <span>{from} {times.to} {at0(end, 'end', times.whenEnd)}</span></>}
      </p>
      {!running && end === undefined && offer && (
        <Ways name={times.was}>
          {[10, 30, 60].map((one) => <button key={one} aria-pressed={Math.abs(time - one * 60 - at) < 45} onClick={() => edit({ at: time - one * 60 })}>{times.ago(one)}</button>)}
        </Ways>
      )}
      {!running && end === undefined && lasts(entry) && (
        <Ways name={times.took}>{[5, 10, 20, 30].map((one) => <button key={one} onClick={() => edit(lasting(entry, one * 60, time))}>{long(one)}</button>)}</Ways>
      )}
    </>
  )
}

const soon = [5, 10, 15]
// The timer was left running, or started too late.
export function Late({ entry: { at }, edit, stop }: Props) {
  const [able] = useState(() => soon.filter((one) => now.value - one * 60 >= at + 60)) // Those there are when the page opens. None comes later, under the thumb.
  return (
    <>
      {able.length > 0 && <Ways name={times.ended}>{able.map((one) => <button key={one} onClick={(e) => stop(e, now.value - one * 60)}>{times.ago(one)}</button>)}</Ways>}
      <Ways name={times.sooner}>{soon.map((one) => <button key={one} onClick={() => edit({ at: at - one * 60 })}>{long(one)}</button>)}</Ways>
    </>
  )
}

// So long, from when it was noted. If that would end later than now, it began earlier.
function lasting(one: Entry, long: number, now: number): EntrySet {
  const at = Math.min(one.at, now - long)
  const [first] = (one.kind === 'breast' && one.d.sides) || []
  return { at, end: at + long, ...(first ? { d: { sides: [{ side: first.side, at, end: at + long }] } } : {}) }
}

interface Line {
  entry: Entry
  base: Span // As it's kept
  span: Span // As it's drawn, with what a finger holds
  draft: (span: Span) => void
  keep: (span: Span | undefined) => void
}

export function Timeline({ entry, base, span, draft, keep }: Line) {
  const time = now.value
  const { sides, running, at, end } = span
  const [chosen, choose] = useState<number>()
  const minutes = minutesOn(span)
  const says = (i: number) => `${words.short[sides[i]!.side]} ${minutes[i]} ${words.unit}`
  // Where one side has no room for its minutes, nor for a finger, all of them stand below the line as buttons.
  const box = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(99) // In ems
  useLayoutEffect(() => setWide(box.current!.firstElementChild!.clientWidth / parseFloat(getComputedStyle(box.current!.querySelector('.spell')!).fontSize)))
  const [low, high] = around(base, time)
  const tight = base.sides.length > 1 && base.sides.some((one) => ((one.end - one.at) / (high - low)) * wide < 3.1)
  const Spell = tight ? 'span' : 'button'
  const marks = knobsOf(span)
  const scale = around(span, time)
  const knobs = marks.map((value, i): Knob => {
    const inner = i > 0 && i < marks.length - 1
    return {
      value, min: inner ? marks[i - 1]! : i ? at + 60 : at - 6 * 3600, max: inner ? marks[i + 1]! : i ? time : end - 60,
      name: i === 0 ? times.start : inner ? times.changed(sides[i]!.side) : times.end, text: i === marks.length - 1 && running ? times.now : clockTime(value, local.value),
    }
  })
  const whole: Knob | undefined = running ? undefined : { value: at, min: scale[0], max: time - end + at, name: '', text: '' }
  const { feeds, sleeps, diapers } = logWith(entry)
  const beside = [...feeds, ...sleeps, ...diapers].filter((one) => one.id !== entry.id && (one.end ?? one.at) > scale[0] && one.at < scale[1])
  const pick = (i: number) => choose(i < 0 || i === chosen ? undefined : i)

  return (
    <div class={`timeline ${sides.length ? '' : 'slim'}`} ref={box}>
      <Hold
        scale={scale} step={stepOf(span)} knobs={knobs} whole={whole} onTap={(value) => pick(sides.findIndex((one) => one.at <= value && one.end >= value))}
        onMove={(knob, value) => draft(knob === knobs.length ? shifted(base, value, time) : moved(base, knob, value, time))} onDone={(good) => keep(good ? span : undefined)}
      >
        {(place) => (
          <>
            <i class="axis" />
            {beside.map((one) => <i key={one.id} class={`mark ${one.kind === 'sleep' ? 'slept' : one.kind === 'diaper' ? 'changed' : 'fed'}`} style={place(one.at, one.end ?? one.at)} />)}
            {sides.length ? sides.map((one, i) => (
              <Spell key={i} class={`spell ${one.side}`} style={place(one.at, one.end)} aria-hidden={tight} aria-pressed={chosen === i} aria-label={says(i)} onClick={() => pick(i)}>
                <span>{words.short[one.side]} </span><b>{minutes[i]}<small> {words.unit}</small></b>
              </Spell>
            )) : <i class="spell" style={place(at, end)} />}
          </>
        )}
      </Hold>
      {tight && (
        <div class="each">
          {sides.map((one, i) => <button key={i} aria-pressed={chosen === i} aria-label={says(i)} onClick={() => pick(i)}>{words.short[one.side]} <b>{minutes[i]}</b></button>)}
        </div>
      )}
      {entry.kind === 'breast' && <Sides span={span} which={chosen !== undefined && chosen < sides.length ? chosen : undefined} choose={choose} keep={keep} />}
    </div>
  )
}

// The same without a finger on the line, and what no finger can do
function Sides({ span, which, choose, keep }: { span: Span; which: number | undefined; choose: (i?: number) => void; keep: (span: Span) => void }) {
  const last = span.sides.at(-1)
  if (!last) return <Ways name={words.which}>{(['left', 'right'] as const).map((side) => <button key={side} onClick={() => keep(onSide(span, side))}>{words.short[side]}</button>)}</Ways>
  const single = span.sides.length === 1
  const more = !span.running && sideToo(span)
  if (which === undefined) return (
    <div class="sides">
      <button onClick={() => keep(flipped(span))}><Icon name="switch" size={20} />{single ? words.was(otherSide(last.side)) : words.swap}</button>
      {more && <button onClick={() => { choose(more.sides.length - 1); keep(more) }}>{single ? words.too(otherSide(last.side)) : words.again(otherSide(last.side))}</button>}
    </div>
  )
  const one = span.sides[which]!
  const minutes = minutesOn(span)[which]!
  const isLast = which === span.sides.length - 1
  const step = (by: number) => keep(moved(span, which + 1, knobsOf(span)[which + 1]! + by * 60, now.value))
  return (
    <div class="sides">
      {!(span.running && isLast) && (
        <div class="stepper" role="group" aria-label={words.minutes(one.side, minutes)}>
          <button aria-label={words.less} disabled={minutes < 2} onClick={() => step(-1)}>−</button>
          <span aria-live="polite">{minutes} {words.unit}</span>
          <button aria-label={words.more} disabled={isLast && span.end + 60 > now.value} onClick={() => step(1)}>+</button>
        </div>
      )}
      <button onClick={() => { choose(undefined); keep(flipped(span, which)) }}>{words.was(otherSide(one.side))}</button>
    </div>
  )
}
