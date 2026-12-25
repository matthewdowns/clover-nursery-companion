// What each kind of entry holds besides its time
import { useState } from 'preact/hooks'
import { logWith, nameWith } from '../../children.ts'
import { type Entry, type EntrySet, type Kind } from '../../core/index.ts'
import { entries, family, items, local, log, nameOf, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Choice, Field, Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { amount } from '../../words/entries.ts'
import { diaper, late, milk, otherBottle, rest, sideName, solids, told } from '../../words/entry.ts'
import { coloursWorthACall, reaction, worthACall } from '../../words/health.ts'
import { HealthCard, HealthLine } from '../care/told.tsx'
import { form } from '../../words/log.ts'
import { HowMuch } from '../log.tsx'
import { Marks } from './note.tsx'
import { Meal } from './solids.tsx'

interface Its<K extends Kind = Kind> {
  entry: Entry<K>
  edit: (set: EntrySet) => void
}

interface Chips<T extends string> {
  name: string
  all: readonly (readonly [T, string])[]
  value: string | undefined
  two?: boolean // In two columns
  onChange: (value: T | null) => void
}
// Chips for one field. A tap on the chosen one takes it back.
function Chips<T extends string>({ name, all, value, two, onChange }: Chips<T>) {
  return (
    <fieldset class="choice">
      <legend>{name}</legend>
      <div class={two ? 'chips two' : 'chips'}>
        {all.map(([one, words]) => <button key={one} aria-pressed={one === value} onClick={() => onChange(one === value ? null : one)}>{words}</button>)}
      </div>
    </fieldset>
  )
}

const Plus = () => <Icon name="plus" size={18} width={2.4} />

// What there is to it, as on the form that logged it. The rest is under "Add details".
export function Main({ entry, edit }: Its) {
  const item = entry.kind === 'custom' && entry.d.value !== undefined ? items.value.find(({ id }) => id === entry.d.what) : undefined
  return (
    <>
      {(entry.kind === 'bottle' || entry.kind === 'tube') && <><HowMuch entry={entry} onChange={(ml) => edit({ d: { ml } })} /><Twice entry={entry} /></>}
      {entry.kind === 'diaper' && <Choice title={form.diaperType} options={(['wet', 'dirty', 'both'] as const).map((value) => ({ value, name: form.diapers[value] }))} value={entry.d.what === 'unknown' ? undefined : entry.d.what} onChange={(what) => edit({ d: { what } })} />}
      {entry.kind === 'solids' && <Meal entry={entry} edit={edit} more />}
      {entry.kind === 'pump' && <Pump entry={entry} />}
      {item && <div class="rows"><Row name={form.amount} value={`${(entry as Entry<'custom'>).d.value} ${item.unit ?? ''}`.trim()} dialog onClick={() => open(`custom/${entry.id}`)} /></div>}
      {entry.kind === 'milk' && told(entry, local.value) && <p class="said">{told(entry, local.value)}</p>}
      {entry.kind === 'note' && <Words entry={entry} edit={edit} />}
    </>
  )
}
// Whether there's more to it already, so the rest of the form is open
export const said = ({ kind, d, note }: Entry) => !!note || (['latch', 'colour', 'rash', 'place', 'size', 'reaction', 'kept'].some((name) => { const is = (d as Record<string, unknown>)[name]; return !!is && is !== 'unknown' }) && kind !== 'note')

const Fact = ({ name, on = false, turn }: { name: string; on: boolean | undefined; turn: (on: true | null) => void }) => (
  <div class="adds"><button aria-pressed={on} onClick={() => turn(on ? null : true)}>{!on && <Plus />}{name}</button></div>
)
// Everything else there is to say about it, on the form behind a Log button and on the one behind Edit
export function Extras({ entry, edit }: Its) {
  const [place, setPlace] = useState('')
  const dirty = entry.kind === 'diaper' && entry.d.what !== 'wet'
  const places = entry.kind === 'sleep' ? placesOf(place ? { ...entry, d: {} } : entry) : []
  return (
    <div class="its">
      {(entry.kind === 'bottle' || entry.kind === 'tube') && <Chips two name={milk.what} all={milk.contents} value={entry.d.contents} onChange={(contents) => edit({ d: { contents } })} />}
      {entry.kind === 'diaper' && (
        <>
          {dirty && <Colours entry={entry} edit={edit} />}
          <Chips name={diaper.size(entry.d.what)} all={diaper.sizes} value={entry.d.size} onChange={(size) => edit({ d: { size } })} />
          <Fact on={entry.d.rash} name={diaper.rash} turn={(rash) => edit({ d: { rash } })} />
        </>
      )}
      {entry.kind === 'sleep' && (
        <>
          <Chips name={rest.place} all={places.map((one) => [one, one] as const)} value={entry.d.place} onChange={(one) => { setPlace(''); edit({ d: { place: one } }) }} />
          <Field name={rest.otherPlace} value={place} most={40} onType={(words) => { setPlace(words); edit({ d: { place: words.trim() || null } }) }} />
        </>
      )}
      {entry.kind === 'breast' && <Field name={rest.latch(nameWith())} hint={rest.latchHint} value={entry.d.latch ?? ''} onType={(latch) => edit({ d: { latch: latch.trim() || null } })} />}
      {entry.kind === 'pump' && <Fact on={entry.d.kept} name={rest.kept} turn={(kept) => edit({ d: { kept } })} />}
      {entry.kind === 'solids' && (
        <>
          <Field name={solids.reaction} value={entry.d.reaction ?? ''} long onType={(reaction) => edit({ d: { reaction: reaction.trim() || null } })} />
          <HealthCard told={reaction(family.value.country)} doctor />
        </>
      )}
      <Field name={rest.note} value={entry.note ?? ''} long onType={(note) => edit({ note: note.trim() || null })} />
    </div>
  )
}

// The nearest one within an hour. Two parents may have logged the same one.
function Twice({ entry }: { entry: Entry<'bottle' | 'tube'> }) {
  if (entry.kind !== 'bottle') return null
  const away = (one: { at: number }) => Math.abs(one.at - entry.at)
  const [other] = logWith(entry).feeds.filter((one) => one.kind === 'bottle' && one.id !== entry.id && away(one) <= 3600).sort((a, b) => away(a) - away(b))
  return other?.kind === 'bottle' ? <p class="said">{otherBottle(other, nameOf(other.by), local.value)}</p> : null
}

// A note is all words. Pressed, it's also a question for the doctor or something the other parent sees.
function Words({ entry, edit }: Its<'note'>) {
  const { question, pinned } = entry.d
  return (
    <>
      <Field name={rest.note} value={entry.note ?? ''} long onType={(note) => edit({ note: note.trim() || null })} />
      <Marks question={question} pinned={pinned} set={(mark, on) => edit({ d: { [mark]: on || null } })} />
    </>
  )
}

function Colours({ entry: { d }, edit }: Its<'diaper'>) {
  return (
    <>
      <fieldset class="choice">
        <legend>{diaper.colour}</legend>
        <div class="colours">
          {diaper.colours.map(([one, words]) => (
            <button key={one} class={one} aria-pressed={one === d.colour} onClick={() => edit({ d: { colour: one === d.colour ? null : one } })}><i />{words}</button>
          ))}
        </div>
      </fieldset>
      <HealthLine told={coloursWorthACall(family.value.country)} open={worthACall.has(d.colour ?? '')} />
    </>
  )
}

// Where they slept lately, in the family's own words. A helper's phone, or a new family's, knows of few, so the usual ones join them.
function placesOf({ d: { place } }: Entry<'sleep'>): string[] {
  const all = new Set(entries.value.flatMap((one) => (one.kind === 'sleep' && one.d.place ? [one.d.place] : [])).slice(0, 40))
  if (place) all.add(place)
  const own = [...all].slice(0, 8).sort()
  const [crib, ...others] = rest.places.map((usual) => own.find((one) => one.toLowerCase() === usual.toLowerCase()) ?? usual)
  return [...new Set([crib!, ...own, ...others.slice(0, Math.max(0, 3 - new Set([crib, ...own]).size))])]
}

function Pump({ entry }: { entry: Entry<'pump'> }) {
  const { units } = local.value
  return (
    <div class="pumped">
      {([['left', entry.d.leftMl], ['right', entry.d.rightMl]] as const).map(([side, ml]) => (
        <button key={side} onClick={() => open(`pump/${entry.id}/${side}`)}>
          {sideName[side]} {ml === undefined ? <span><Plus />{rest.noAmount}</span> : <b>{amount(ml, local.value).split(' ')[0]}<small> {units.volume}</small></b>}
        </button>
      ))}
    </div>
  )
}

// A sleep that would be logged twice. It can be all the same: only the family knows which one is right.
export function Already({ entry: { id, kind, at, end = at } }: { entry: Entry }) {
  const twice = kind !== 'sleep' ? [] : log.value.sleeps.filter((one) => one.id !== id && one.at < end && (one.end ?? now.value) > at)
  return twice.length ? <p class="said" role="status">{late.already(twice, local.value)}</p> : null
}
