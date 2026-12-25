// What each kind of entry holds besides its time
import { useState } from 'preact/hooks'
import { logWith, nameWith } from '../../children.ts'
import { edited, stepVolume, type Entry, type EntrySet, type Kind } from '../../core/index.ts'
import { entries, family, local, nameOf } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { nameAndDays } from '../care/diaper.ts'
import { Field } from '../../ui/kit.tsx'
import { rest as pause } from '../../ui/press.ts'
import { open } from '../../ui/route.ts'
import { amount } from '../../words/entries.ts'
import { diaper, milk, otherBottle, rest, sideName, solids, told } from '../../words/entry.ts'
import { coloursWorthACall, diaperCard, reaction, worthACall } from '../../words/health.ts'
import { HealthCard, HealthLine } from '../care/told.tsx'
import { mostIn } from '../feed.tsx'
import { Hold } from './hold.tsx'
import { Marks, paper } from './note.tsx'
import { Meal } from './solids.tsx'

interface Its<K extends Kind = Kind> {
  entry: Entry<K>
  edit: (set: EntrySet | ((now: Entry) => EntrySet), was?: Entry) => void
  draft: (entry: Entry | undefined) => void // Shown while a finger holds it, and not kept yet
}

// For a field: what stood there before somebody typed goes along, because the other parent may have changed it meanwhile.
const written = ({ entry, edit }: Pick<Its, 'entry' | 'edit'>, set: (words: string | null) => EntrySet) =>
  (words: string, was: string) => edit(set(words || null), edited(entry, set(was || null)))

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

export function Details({ entry, edit, draft }: Its) {
  const [asked, ask] = useState<readonly string[]>([])
  const wants = (name: string) => asked.includes(name)
  const dirty = entry.kind === 'diaper' && (entry.d.what === 'dirty' || entry.d.what === 'both')
  const coloured = entry.kind === 'diaper' && !!entry.d.colour && entry.d.colour !== 'unknown'
  const adds: [string, string][] = []
  const shows = (name: string, words: string, there: unknown) => {
    if (!there && !wants(name)) adds.push([name, words])
    return !!there || wants(name)
  }
  // A field that comes in takes the focus by itself. With buttons, the first one gets it here.
  const askFor = (name: string, words: string) => {
    ask([...asked, name])
    requestAnimationFrame(() => [...document.querySelectorAll('dialog legend')].find((one) => one.textContent === words)?.parentElement!.querySelector('button')?.focus({ preventScroll: true }))
  }
  // A tap notes these at once. The others open a field.
  const fact = (name: string, words: string, on = false) => <button aria-pressed={on} onClick={() => edit({ d: { [name]: on ? null : true } })}>{!on && <Plus />}{words}</button>
  const places = entry.kind === 'sleep' ? placesOf(entry) : []
  return (
    <>
      {(entry.kind === 'bottle' || entry.kind === 'tube') && <Milk entry={entry} edit={edit} draft={draft} />}
      {entry.kind === 'bottle' && <Twice entry={entry} />}
      {entry.kind === 'diaper' && (
        <>
          <fieldset class="choice">
            <legend>{diaper.what}</legend>
            <div class="three">
              {diaper.kinds.map(([one, words]) => <button key={one} aria-pressed={one === entry.d.what} onClick={(e) => { pause(e.currentTarget); edit({ d: { what: one === entry.d.what ? 'unknown' : one } }) }}>{words}</button>)}
            </div>
          </fieldset>
          <div class="adds">{fact('rash', diaper.rash, entry.d.rash)}</div>
          {/* A wet one has none, unless somebody picked one before it was wet. */}
          {(dirty || coloured || entry.d.what !== 'wet') && shows('colour', diaper.colour, dirty || coloured) && <Colours entry={entry} edit={edit} draft={draft} />}
          {shows('size', diaper.size(entry.d.what), dirty || (entry.d.size && entry.d.size !== 'unknown')) && <Chips name={diaper.size(entry.d.what)} all={diaper.sizes} value={entry.d.size} onChange={(size) => edit({ d: { size } })} />}
        </>
      )}
      {places.length > 0 && <Chips name={rest.place} all={places.map((one) => [one, one] as const)} value={entry.kind === 'sleep' ? entry.d.place : ''} onChange={(place) => edit({ d: { place } })} />}
      {entry.kind === 'sleep' && shows('place', rest.otherPlace, false) && <Field name={rest.otherPlace} value="" most={40} first onSave={(words) => { ask(asked.filter((one) => one !== 'place')); if (words) edit({ d: { place: words } }) }} />}
      {entry.kind === 'solids' && <Meal entry={entry} edit={edit} more={shows('food', solids.more, !entry.d.foods)} />}
      {entry.kind === 'solids' && shows('reaction', solids.reaction, entry.d.reaction) && (
        <>
          <Field name={solids.reaction} value={entry.d.reaction ?? ''} long first={wants('reaction')} onSave={written({ entry, edit }, (reaction) => ({ d: { reaction } }))} />
          <HealthCard told={reaction(family.value.country)} doctor />
        </>
      )}
      {entry.kind === 'pump' && <Pump entry={entry} />}
      <Told entry={entry} />
      {entry.kind === 'breast' && shows('latch', rest.latch(nameWith(entry)), entry.d.latch) && <Field name={rest.latch(nameWith(entry))} hint={rest.latchHint} value={entry.d.latch ?? ''} first={wants('latch')} onSave={written({ entry, edit }, (latch) => ({ d: { latch } }))} />}
      {entry.kind === 'note' ? <Words entry={entry} edit={edit} draft={draft} /> : shows('note', rest.note, entry.note) && <Field name={rest.note} value={entry.note ?? ''} long first={wants('note')} onSave={written({ entry, edit }, (note) => ({ note }))} />}
      {(adds.length > 0 || entry.kind === 'pump') && (
        <div class="adds">
          {entry.kind === 'pump' && fact('kept', rest.kept, entry.d.kept)}
          {adds.map(([name, words]) => <button key={name} onClick={() => askFor(name, words)}><Plus />{words}</button>)}
        </div>
      )}
      {entry.kind === 'diaper' && <HealthLine told={diaperCard(family.value.country, ...nameAndDays(entry))} />}
    </>
  )
}

// Everything else there is to say about something that's still in the form behind a Log button
export function Extras({ entry, edit }: Pick<Its, 'entry'> & { edit: (set: EntrySet) => void }) {
  const [place, setPlace] = useState('')
  const draft = () => undefined
  const dirty = entry.kind === 'diaper' && entry.d.what !== 'wet'
  const places = entry.kind === 'sleep' ? placesOf(place ? { ...entry, d: {} } : entry) : []
  return (
    <div class="its">
      {(entry.kind === 'bottle' || entry.kind === 'tube') && <Chips two name={milk.what} all={milk.contents} value={entry.d.contents} onChange={(contents) => edit({ d: { contents } })} />}
      {entry.kind === 'diaper' && (
        <>
          {dirty && <Colours entry={entry} edit={edit as Its['edit']} draft={draft} />}
          <Chips name={diaper.size(entry.d.what)} all={diaper.sizes} value={entry.d.size} onChange={(size) => edit({ d: { size } })} />
          <div class="adds"><button aria-pressed={!!entry.d.rash} onClick={() => edit({ d: { rash: entry.d.rash ? null : true } })}>{!entry.d.rash && <Plus />}{diaper.rash}</button></div>
        </>
      )}
      {entry.kind === 'sleep' && (
        <>
          <Chips name={rest.place} all={places.map((one) => [one, one] as const)} value={entry.d.place} onChange={(one) => { setPlace(''); edit({ d: { place: one } }) }} />
          <Field name={rest.otherPlace} value={place} most={40} onType={(words) => { setPlace(words); edit({ d: { place: words.trim() || null } }) }} />
        </>
      )}
      {entry.kind === 'breast' && <Field name={rest.latch(nameWith())} hint={rest.latchHint} value={entry.d.latch ?? ''} onType={(latch) => edit({ d: { latch } })} />}
      <Field name={rest.note} value={entry.note ?? ''} long onType={(note) => edit({ note })} />
    </div>
  )
}

// How much, as a vessel lying on its side
export function Milk({ entry, edit, draft }: Its<'bottle' | 'tube'>) {
  const its = local.value.units
  const { ml = 0, contents } = entry.d
  const ounces = its.volume === 'oz'
  const [one, step] = ounces ? [29.5735295625, 29.5735295625 / 2] : [30, 5]
  const [full, setFull] = useState(8 * one)
  const wants = Math.max(8, Math.ceil(ml * 1.25 / (2 * one)) * 2) * one
  // One that was saved with more than a bottle holds stays as it is.
  const most = entry.kind === 'bottle' ? Math.max(ounces ? mostIn.oz * one : mostIn.ml, ml) : Infinity
  const top = Math.min(most, Math.max(full, wants))
  const near = (value: number) => Math.round(Math.max(step, Math.round(value / step) * step) * 10) / 10
  const set = (value: number) => edit({ d: { ml: value } })
  const stepped = (by: number) => edit((now) => ({ d: { ml: stepVolume((now as typeof entry).d.ml ?? 0, by, its) } }))
  return (
    <>
      <div class="measure">
        <button class="round" aria-label={milk.less} onClick={() => stepped(-1)}>−</button>
        <Hold
          scale={[0, top]} step={step} knobs={[{ value: ml, min: step, max: top, name: milk.level, text: amount(ml, local.value) }]}
          onMove={(_, value) => { setFull(Math.max(full, wants)); draft({ ...entry, d: { ...entry.d, ml: near(value) } }) }}
          onDone={(good) => (good ? set(ml) : draft(undefined))} onTap={(value) => set(near(value))}
        >
          {(place) => (
            <>
              <i class="spell" style={place(0, ml)} />
              {/* A number that the handle would cover is left out. */}
              {Array.from({ length: Math.round(top / one) - 1 }, (_, i) => i + 1).map((i) => <i key={i} class={`grade ${i * one < ml ? 'in' : ''}`} style={place(i * one)}>{i % 2 || Math.abs(i * one - ml) < one / 3 ? '' : <span>{ounces ? i : i * one}</span>}</i>)}
            </>
          )}
        </Hold>
        <button class="round" aria-label={milk.more} disabled={ml >= most - 0.1} onClick={() => stepped(1)}>+</button>
      </div>
      <Chips two name={milk.what} all={milk.contents} value={contents} onChange={(value) => edit({ d: { contents: value } })} />
    </>
  )
}

// The nearest one within an hour. Two parents may have logged the same one.
function Twice({ entry }: { entry: Entry<'bottle'> }) {
  const away = (one: { at: number }) => Math.abs(one.at - entry.at)
  const [other] = logWith(entry).feeds.filter((one) => one.kind === 'bottle' && one.id !== entry.id && away(one) <= 3600).sort((a, b) => away(a) - away(b))
  return other?.kind === 'bottle' ? <p class="said">{otherBottle(other, nameOf(other.by), local.value)}</p> : null
}

// A note is all words. Pressed, it's also a question for the doctor or something the other parent sees.
function Words({ entry, edit }: Its<'note'>) {
  const { question, pinned } = entry.d
  return (
    <>
      <div class={paper(entry.note ?? '')}><Field name={rest.note} value={entry.note ?? ''} long onSave={written({ entry, edit }, (note) => ({ note }))} /></div>
      <Marks question={question} pinned={pinned} kept set={(mark, on) => edit({ d: { [mark]: on || null } })} />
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

// Kinds with a form of their own. It opens as <kind>/<id>.
const forms: ReadonlySet<Kind> = new Set<Kind>(['medicine', 'temperature'])

// What the headline leaves out about those that can't be changed right here
function Told({ entry }: { entry: Entry }) {
  const by = entry.kind === 'medicine' && nameOf(entry.d.givenBy)
  const facts = [told(entry, local.value), by && rest.given(by)].filter(Boolean)
  return (
    <>
      {facts.map((one) => <p class="said" key={one}>{one}</p>)}
      {forms.has(entry.kind) && <button class="wide" onClick={() => open(`${entry.kind}/${entry.id}`)}>{rest.change}</button>}
    </>
  )
}
