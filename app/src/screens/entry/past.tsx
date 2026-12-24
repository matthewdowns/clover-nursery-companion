// A feed, a diaper or a sleep that nobody logged while it happened. It's an entry that's made here, and kept when it's right.
import { signal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { asChosen, canBeBoth, nameChosen, nextSideFor, numberInView, several } from '../../children.ts'
import type { Entry, EntrySet, NewEntry, Side } from '../../core/index.ts'
import { otherSide } from '../../day/log.ts'
import { family, local, log, now, off } from '../../state.ts'
import { rest } from '../../ui/press.ts'
import { shut, swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { catchUp, diaper, late, times } from '../../words/entry.ts'
import { clockTime, spanWords } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { Hold } from './hold.tsx'
import { Milk } from './parts.tsx'
import { likeLast } from './table.ts'
import { Ways, When } from './times.tsx'

export const draft = signal<Entry | undefined>(undefined)

type What = 'left' | 'right' | 'both' | 'bottle' | 'tube' | 'wet' | 'dirty' | 'mixed' | 'sleep'
const minute = 60
const hour = 3600

// How each group looks, and what can still be changed once it's chosen
const toneOf = (what: What) => (what === 'sleep' ? 'slept' : what === 'wet' || what === 'dirty' || what === 'mixed' ? 'changed' : 'fed')

const whatIs = (one: Entry): What => {
  if (one.kind === 'diaper') return one.d.what === 'both' ? 'mixed' : (one.d.what as What)
  if (one.kind !== 'breast') return one.kind as What
  const [first, second] = one.d.sides!
  return second ? 'both' : first!.side
}

// The same with other times. Two sides share them, as nobody knows any better by now.
export function timed(one: Entry, at: number, end?: number): Entry {
  if (end === undefined) return { ...one, at }
  const all = (one.kind === 'breast' && one.d.sides) || []
  const half = at + Math.round((end - at) / 2 / minute) * minute
  const sides = all.map(({ side }, i) => ({ side, at: i ? half : at, end: i < all.length - 1 ? half : end }))
  return { ...one, at, end, d: { ...one.d, ...(sides.length ? { sides } : {}) } } as Entry
}

function make(what: What): Entry {
  const was = draft.value
  const end = was?.end ?? was?.at ?? Math.floor(now.value / minute) * minute
  if (what === 'bottle' || what === 'tube') return { id: 'new', kind: what, at: end, ...likeLast(log.value, what, end) } as unknown as Entry
  if (toneOf(what) === 'changed') return { id: 'new', kind: 'diaper', at: end, d: { what: what === 'mixed' ? 'both' : what } } as unknown as Entry
  const sleep = what === 'sleep'
  const at = was?.end && (was.kind === 'sleep') === sleep ? was.at : end - (sleep ? hour : 20 * minute)
  const first = what === 'both' ? nextSideFor(numberInView.value) ?? 'left' : what
  const sides = [first, ...(what === 'both' ? [otherSide(first as Side)] : [])].map((side) => ({ side }))
  return timed({ id: 'new', kind: sleep ? 'sleep' : 'breast', d: sleep ? {} : { sides } } as unknown as Entry, at, end)
}

export function Past() {
  useEffect(() => () => { draft.value = undefined }, [])
  const one = draft.value
  const { feeds } = family.value
  const whats: What[] = [
    ...(feeds === 'bottle' || feeds === 'tube' ? [] : ['left', 'right', 'both'] as const), ...(feeds === 'tube' ? ['tube'] as const : []), 'bottle',
    ...(off.value.has('diaper') ? [] : ['wet', 'dirty', 'mixed'] as const), ...(off.value.has('sleep') ? [] : ['sleep'] as const),
  ]
  if (!one) return (
    <Sheet kind="entry" title={late.what}>
      <InView both />
      <div class="ways">{whats.map((what) => <button key={what} class={`wide tint ${toneOf(what)}`} onClick={(e) => { rest(e.currentTarget); draft.value = make(what) }}>{late.whats[what]}</button>)}</div>
      <button class="quiet" onClick={() => swap('catchup')}>{catchUp.title}</button>
    </Sheet>
  )
  const edit = (change: EntrySet | ((now: Entry) => EntrySet)) => {
    const { d, ...set } = typeof change === 'function' ? change(one) : change
    const assumed = one.assumed?.filter((name) => !(name in (d ?? {})))
    draft.value = { ...one, ...set, assumed, d: { ...one.d, ...d } } as Entry
  }
  const { at, end } = one
  const tone = toneOf(whatIs(one))
  const same = whats.filter((what) => toneOf(what) === tone)
  const twice = end === undefined ? [] : [...log.value.sleeps, ...log.value.feeds].filter((each) => each.kind === one.kind && each.at < end && (each.end ?? now.value) > at)
  const save = async () => {
    const { kind, d, assumed } = one
    const done = await other({ kind, at, ...(end === undefined ? {} : { end }), d, ...(assumed?.length ? { assumed } : {}), ...asChosen(kind) } as NewEntry)
    if (done.ok) shut()
  }
  return (
    <Sheet
      kind={`entry ${tone}`} title={late.title(one, now.value, local.value)}
      foot={<button class="wide chief" onClick={() => void save()}>{late.save(one, end === undefined ? clockTime(at, local.value) : spanWords(at, end, local.value), several.value ? nameChosen(one.kind) : '')}</button>}
    >
      <div class="its">
        <InView both={canBeBoth(one)} />
        {same.length > 1 && (
          <fieldset class="choice">
            <legend>{diaper.what}</legend>
            <div class="chips tight">{same.map((what) => <button key={what} aria-pressed={whatIs(one) === what} onClick={() => (draft.value = make(what))}>{late.short[what]}</button>)}</div>
          </fieldset>
        )}
        <When entry={one} edit={edit} />
        <div>
          <h3>{late.drag}</h3>
          <Hours one={one} move={(to) => (draft.value = timed(one, to, end && end + to - at))} />
          {twice.length > 0 && <p class="said" role="status">{late.already(twice, local.value)}</p>}
        </div>
        {end !== undefined && (
          <Ways name={times.took}>
            {late.lengths[one.kind === 'sleep' ? 'sleep' : 'feed'].map((many) => <button key={many} aria-pressed={Math.round((end - at) / minute) === many} onClick={() => (draft.value = timed(one, end - many * minute, end))}>{times.length(many)}</button>)}
          </Ways>
        )}
        {(one.kind === 'bottle' || one.kind === 'tube') && <Milk entry={one} edit={edit} draft={(next) => next && (draft.value = next)} />}
      </div>
    </Sheet>
  )
}

// "9 am", then "10" and "11", and "12 pm"
function hourWords(utc: number, first: boolean): string {
  const words = clockTime(utc, local.value).replace(':00', '')
  return first || words.startsWith('12 ') ? words : words.replace(/ .m$/, '')
}

// The last hours with what's already there, and the new one to put in its place
function Hours({ one, move }: { one: Entry; move: (at: number) => void }) {
  const time = now.value
  const { zone } = local.value
  const last = one.end ?? one.at
  const half = (last - one.at) / 2
  const put = (middle: number) => move(Math.min(time, Math.round((middle + half) / 300) * 300) - 2 * half)
  const room = (one.kind === 'sleep' ? 12 : 6) * hour
  const low = Math.min(time - room, one.at - hour)
  const high = Math.max(last, Math.min(time, low + room))
  const first = Math.ceil((low + zone.offsetAt(low)) / hour) * hour - zone.offsetAt(low)
  const every = one.kind === 'sleep' ? 3 : 1
  const hours = Array.from({ length: Math.floor((high - first) / hour) + 1 }, (_, i) => first + i * hour).filter((utc) => ((utc + zone.offsetAt(utc)) / hour) % every === 0)
  const { sleeps, feeds, diapers } = log.value
  const near = ([['fed', feeds], ['changed', diapers], ['slept', sleeps]] as const).map(([as, all]) => [as, all.filter((each) => (each.end ?? each.at) > low && each.at < high)] as const).filter(([, all]) => all.length)
  return (
    <>
      <Hold
        scale={[low, high]} step={300} knobs={[{ value: one.at + half, min: low, max: time - half, name: times.when, text: one.end ? spanWords(one.at, last, local.value) : clockTime(one.at, local.value) }]}
        onMove={(_, value) => put(value)} onDone={() => {}} onTap={put}
      >
        {(place) => (
          <>
            {hours.map((utc, i) => <i key={utc} class="hour" style={place(utc)}><span>{hourWords(utc, !i)}</span></i>)}
            {near.flatMap(([as, all]) => all.map((each) => <i key={each.id} class={`was ${as}`} style={place(each.at, each.end ?? each.at)} />))}
            <i class={`spell put ${one.end ? '' : 'dot'}`} style={place(one.at, last)} />
          </>
        )}
      </Hold>
      {near.length > 0 && <p class="beside-it" aria-hidden="true">{near.map(([as]) => <span key={as}><i class={`was ${as}`} />{late.marks[as]}</span>)}</p>}
    </>
  )
}
