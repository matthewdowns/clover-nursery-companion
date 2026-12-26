// What a Log button opens: a short form with the usual answers filled in. Nothing is saved until its last button is pressed.
import { signal } from '@preact/signals'
import { useRef, useState } from 'preact/hooks'
import { asChosen, forAllOfThem, nameInView, nameOfChild, nextSideFor, numberInView, several } from '../children.ts'
import { stepVolume, type Entry, type EntrySet, type NewEntry, type Side } from '../core/index.ts'
import { lastMilk, lastOf, otherSide, timed } from '../day/log.ts'
import { children, family, local, log, may, now, off, theChild } from '../state.ts'
import { Icon } from '../ui/icons.tsx'
import { Choice, Main, momentOf, momentOn, When, type Moment } from '../ui/kit.tsx'
import { here } from '../ui/rest.ts'
import { open, shut, swap } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { InView } from '../ui/whose.tsx'
import { amount } from '../words/entries.ts'
import { contentsSay, form as words, lastStarted, saveSay, type Way } from '../words/log.ts'
import { long } from '../words/time.ts'
import { refused } from '../words/trouble.ts'
import { mostIn, typedFrom } from './feed.tsx'
import { logThis, refusal } from './today/acts.ts'

type What = 'feed' | 'diaper' | 'sleep' | 'bath' | 'pump'
// Only what somebody touched. The rest follows from what was logged before.
interface Filled extends Moment {
  way?: Way
  ml?: number
  side?: Side | 'both'
  over?: boolean // It's a feed or a sleep that has ended already.
  minutes?: number
  diaper?: 'wet' | 'dirty' | 'both'
  d?: Record<string, unknown> // Under "Add details"
  note?: string
}
const filled = signal<Filled>({})
const set = (change: Filled) => { filled.value = { ...filled.value, ...change } }
// The keypad for an exact amount lies over the form, and gives it back to the one that asked.
let typing = (ml: number) => set({ ml })
export const setTyped = (ml: number) => typing(ml)

const minute = 60

// Breast and bottle, unless the family feeds only one way or has switched one off. A tube is there once somebody has said so, in
// Settings or with an entry.
function waysOf(): Way[] {
  const { feeds } = family.value
  const all: Way[] = feeds === 'bottle' ? ['bottle'] : feeds === 'tube' ? ['tube', 'bottle'] : feeds === 'see' && log.value.feeds.some((one) => one.kind === 'tube') ? ['breast', 'bottle', 'tube'] : ['breast', 'bottle']
  return all.filter((one) => !off.value.has(one))
}

interface Form {
  entry: Entry | undefined // Nothing yet, as long as `lacks` says what's missing
  kind: Way | 'diaper' | 'sleep' | 'bath' | 'pump'
  lacks?: string | undefined
  next: Side | undefined
  minutes: number
  over: boolean
  ways: Way[]
}
function formOf(what: What, at: number): Form {
  const its = filled.value
  const ways = what === 'feed' ? waysOf() : []
  const last = lastOf(log.value.feeds, at)
  // Whoever only breastfeeds may give a first bottle, but the next feed is at the breast again.
  const kind = what !== 'feed' ? what : its.way ?? (family.value.feeds === 'breast' && ways.includes('breast') ? 'breast' : last && ways.includes(last.kind) ? last.kind : ways.length === 1 || family.value.feeds === 'tube' ? ways[0] : undefined)
  const next = nextSideFor(numberInView.value)
  const over = kind === 'pump' || (!!its.over && (kind === 'breast' || kind === 'sleep'))
  const minutes = its.minutes ?? (kind === 'sleep' ? 60 : 15)
  const base = { next, minutes, over, ways }
  if (!kind) return { ...base, kind: 'bottle', entry: undefined, lacks: words.wayFirst }
  const { d = {}, note } = its
  const make = (d: object, more: object = {}) => ({ id: 'new', kind, at, d, ...(note ? { note } : {}), ...more }) as unknown as Entry
  const spanned = (one: Entry) => (over ? timed(one, at - minutes * minute, at) : ({ ...one, running: true }) as Entry)
  switch (kind) {
    case 'breast': {
      const first = its.side === 'both' && !over ? undefined : its.side ?? next
      const latch = d.latch ? { latch: d.latch } : {}
      if (!first) return { ...base, kind, entry: undefined, lacks: words.sideFirst }
      const one = first === 'both' ? next ?? 'left' : first
      const sides = [one, ...(first === 'both' ? [otherSide(one)] : [])].map((side) => ({ side, at }))
      return { ...base, kind, entry: spanned(make({ ...latch, sides })) }
    }
    case 'bottle':
    case 'tube': {
      const { ml: had, contents: in_ } = lastMilk(log.value, kind, at)
      const [ml, contents] = [its.ml ?? had, 'contents' in d ? d.contents : in_]
      return { ...base, kind, entry: make({ ...(ml === undefined ? {} : { ml }), ...(contents ? { contents } : {}) }) }
    }
    case 'diaper': {
      const is = its.diaper ?? 'wet'
      const { colour, size, rash } = d
      return { ...base, kind, entry: make({ what: is, ...(colour && is !== 'wet' ? { colour } : {}), ...(size ? { size } : {}), ...(rash ? { rash } : {}) }) }
    }
    case 'sleep': return { ...base, kind, entry: spanned(make(d.place ? { place: d.place } : {})) }
    case 'pump': return { ...base, kind, entry: spanned(make({})) }
    default: return { ...base, kind, entry: make({}) }
  }
}

export function Stepper({ name, less, more, onLess, onMore, least = false, most = false, children }: {
  name: string; less: string; more: string; onLess: () => void; onMore: () => void; least?: boolean; most?: boolean; children: preact.ComponentChildren
}) {
  return (
    <fieldset class="choice counter">
      <legend>{name}</legend>
      <div>
        <button aria-label={less} disabled={least} onClick={onLess}><Icon name="minus" /></button>
        {children}
        <button aria-label={more} disabled={most} onClick={onMore}><Icon name="plus" /></button>
      </div>
    </fieldset>
  )
}

export function HowMuch({ entry, onChange }: { entry: Entry<'bottle' | 'tube'>; onChange: (ml: number) => void }) {
  const { units } = local.value
  const { ml, contents } = entry.d
  const most = entry.kind === 'bottle' ? (units.volume === 'oz' ? mostIn.oz * 29.6 : mostIn.ml) : Infinity
  const step = (by: number) => (ml === undefined ? (units.volume === 'oz' ? 59.1 : 60) : stepVolume(ml, by, units))
  const much = (by: number) => amount(Math.abs(stepVolume(ml ?? 100, by, units) - (ml ?? 100)), local.value)
  const is = ml === undefined ? words.noAmount : amount(ml, local.value)
  const inside = contentsSay(contents)
  return (
    <Stepper
      name={words.amount} less={words.less(much(-1))} more={words.more(much(1))} least={ml === undefined || step(-1) >= ml} most={ml !== undefined && step(1) > most}
      onLess={() => onChange(step(-1))} onMore={() => onChange(step(1))}
    >
      <button class="much" aria-haspopup="dialog" aria-label={words.type([is, inside].filter(Boolean).join(' '))} onClick={() => { typing = onChange; typedFrom(ml === undefined ? '' : is.split(' ')[0]!); open('amount/new') }}><b aria-live="polite">{is}</b> {inside && <small>{inside}</small>}</button>
    </Stepper>
  )
}

function HowLong({ minutes, of }: { minutes: number; of: 'feed' | 'sleep' | 'pump' }) {
  const step = of === 'sleep' ? 15 : 5
  return (
    <Stepper
      name={words.length[of](nameInView.value)} less={words.shorter} more={words.longer} least={minutes <= step} most={minutes >= 960}
      onLess={() => set({ minutes: Math.max(step, (Math.ceil(minutes / step) - 1) * step) })} onMore={() => set({ minutes: Math.min(960, (Math.floor(minutes / step) + 1) * step) })}
    >
      <output class="much"><b>{long(minutes)}</b></output>
    </Stepper>
  )
}

export function LogSheet({ id }: { id: string }) {
  const [wanted, day] = id.split('/') // A day that's over is one in the Journal that somebody adds to.
  const what = (['feed', 'diaper', 'sleep', 'bath', 'pump'] as const).find((one) => one === wanted) ?? 'feed'
  useState(() => { filled.value = day ? { over: true, ...momentOn(day) } : {} })
  const [wrong, setWrong] = useState('')
  const [adds, setAdds] = useState(false)
  const busy = useRef(false)
  const its = filled.value
  const { entry, kind, lacks, next, minutes, over, ways } = formOf(what, now.value)
  const spans = kind === 'breast' || kind === 'sleep'
  const both = several.value && !lacks && kind !== 'pump' && !(spans && !over) && kind !== 'breast'
  const forAll = both && forAllOfThem.value
  const names = !several.value || kind === 'pump' ? [] : forAll ? children.value.map(({ number }) => nameOfChild(number)) : [nameOfChild(numberInView.value)]
  const change = (to: Filled) => {
    setWrong('')
    set(to)
  }

  const save = async () => {
    if (busy.current) return
    const at = momentOf(filled.value)
    if (typeof at === 'string') return setWrong(at)
    const { entry } = formOf(what, at)
    if (!entry) return
    busy.current = true
    const { id: _, ...it } = entry
    const done = await logThis({ ...(forAll ? asChosen(kind) : theChild()), ...it } as NewEntry)
    busy.current = false
    if (done.ok) {
      // The flower shows what was saved, and the message about it isn't over a button.
      document.querySelector('.front .scroll')?.scrollTo(0, 0)
      return kind === 'pump' ? swap(`pump/${done.id}/left`) : shut()
    }
    // The form says why, right where it can be put right, and everything in it is still there.
    refusal.value = undefined
    setWrong(refused(done))
  }

  const tubeToo = what === 'feed' && !may.value && !log.value.feeds.length && !ways.includes('tube') && !off.value.has('tube')
  const edit = (to: EntrySet) => change({ ...(to.note === undefined ? {} : { note: to.note ?? '' }), ...(to.d ? { d: { ...filled.value.d, ...to.d } } : {}) })
  const { Already, Extras } = here.value.everyone ?? {}
  const begins = over && what === 'sleep' ? momentOf(its) : undefined
  const past = typeof begins === 'number' && formOf(what, begins).entry
  return (
    <Sheet
      kind="logs" title={what === 'sleep' ? words.sleep[over ? 'over' : 'start'] : words[what]}
      foot={<>{wrong && <p class="amiss" role="alert">{wrong}</p>}<Main lacks={lacks} onClick={save}>{entry ? saveSay(entry, names) : words[what as 'feed']}</Main></>}
    >
      {kind !== 'pump' && <InView both={both} />}
      {ways.length > 1 && <Choice title={<span class="unseen">{words.way}</span>} options={ways.map((value) => ({ value, name: words.ways[value] }))} value={lacks === words.wayFirst ? undefined : kind as Way} onChange={(way) => change({ way })} />}
      {tubeToo && <button class="opener" onClick={() => open('settings/how')}>{words.tubeToo}</button>}
      {what === 'diaper' && <Choice title={<span class="unseen">{words.diaperType}</span>} options={(['wet', 'dirty', 'both'] as const).map((value) => ({ value, name: words.diapers[value] }))} value={its.diaper ?? 'wet'} onChange={(diaper) => change({ diaper })} />}
      {(entry?.kind === 'bottle' || entry?.kind === 'tube') && <HowMuch entry={entry} onChange={(ml) => set({ ml })} />}
      {kind === 'breast' && (
        <Choice
          title={<>{words.side} <span class="hint">{lastStarted(log.value, now.value, next)}</span></>} options={(['left', 'right', ...(over ? ['both' as const] : [])] as const).map((value) => ({ value, name: words.sides[value] }))}
          value={its.side === 'both' && !over ? undefined : its.side ?? next} onChange={(side) => change({ side })}
        />
      )}
      {spans && lacks !== words.wayFirst && (
        <Choice
          title={<span class="unseen">{words.timing}</span>} options={[{ value: 'start', name: words.start[kind === 'sleep' ? 'sleep' : 'feed'] }, { value: 'over', name: words.over[kind === 'sleep' ? 'sleep' : 'feed'] }]}
          value={over ? 'over' : 'start'} onChange={(one) => change({ over: one === 'over', ...(its.side === 'both' ? { side: next ?? 'left' } : {}) })}
        />
      )}
      {over && <HowLong minutes={minutes} of={kind === 'sleep' || kind === 'pump' ? kind : 'feed'} />}
      <When title={!spans && !over ? words.when : over ? words.whenEnded : words.whenStarted} value={its} onChange={change} />
      {past && Already && <Already entry={past} />}
      {entry && Extras && (
        <div class="extras">
          <button class="opener" aria-expanded={adds} onClick={() => setAdds(!adds)}><Icon name={adds ? 'minus' : 'plus'} size={20} />{words.details}</button>
          {adds && <Extras key={entry.kind} entry={entry} edit={edit} />}
        </div>
      )}
    </Sheet>
  )
}
