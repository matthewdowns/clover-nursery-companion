// A note, which can be a question for the doctor or something for the other parent to see. And a number of the family's own.
import { signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import { asChosen, nameChosen, several, whose } from '../../children.ts'
import { clover, items, local, may, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Field } from '../../ui/kit.tsx'
import { Pad, useTyped } from '../../ui/pad.tsx'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { forOne } from '../../words/children.ts'
import { lost, note } from '../../words/entry.ts'
import { amountAsk } from '../../words/feed.ts'
import { when } from '../../words/time.ts'
import { contacts } from '../helper/calls.tsx'
import { other } from '../today/acts.ts'
import { askWho, known, others } from '../us/who.ts'

interface Marked {
  question?: boolean | undefined
  pinned?: boolean | undefined
  kept?: boolean // The note is there already, so a tap pins it at once.
  set: (mark: 'question' | 'pinned', on: boolean) => void
}
export function Marks({ question = false, pinned = false, kept = false, set }: Marked) {
  return (
    <div class="chips tall">
      {/* A helper has no More to find it in, and no Today to pin it to. */}
      <button aria-pressed={question} onClick={() => set('question', !question)}><Icon name="question" size={22} /><span>{note.doctor}{!may.value && <small>{note.asks}</small>}</span></button>
      {!may.value && <button aria-pressed={kept ? undefined : pinned} onClick={() => set('pinned', !pinned)}><Icon name="pin" size={22} /><span>{kept && pinned ? note.unpin : note.pin}<small>{note.stays}</small></span></button>}
    </div>
  )
}

// Large letters, as long as there's room for them
export const paper = (words: string) => `paper ${words.length > 90 ? 'small' : ''}`

const blank = { words: '', question: false, pinned: false }
const started = signal(blank) // What's written waits here if the sheet is closed halfway.

export function NoteSheet() {
  const { words, question, pinned } = started.value
  useEffect(() => void (may.value || askWho()), [])
  const save = async () => {
    const done = await other({ kind: 'note', note: words.trim(), d: { ...(question ? { question } : {}), ...(pinned ? { pinned } : {}) }, ...asChosen('note') })
    if (!done.ok) return
    started.value = blank
    shut()
  }
  return (
    <Sheet kind="entry written" title={note.title} foot={<button class="wide chief" disabled={!words.trim()} onClick={() => void save()}>{forOne(note.save, several.value ? nameChosen('note') : '')}</button>}>
      <InView both />
      <div class={paper(words)}><Field name={note.title} value={words} hint={note.hint} long first onSave={() => {}} onType={(is) => (started.value = { ...started.value, words: is })} /></div>
      <Marks question={question} pinned={pinned} set={(mark, on) => (started.value = { ...started.value, [mark]: on })} />
      <p class="aside">{note.seen((may.value ? contacts.value.parents : known.value ? others.value : []).flatMap(({ name }) => name || []), pinned)}</p>
    </Sheet>
  )
}

// The last few numbers of this kind, for one tap
function lately(what: string): number[] {
  const all = [...clover.entries.value.values()].flatMap(({ entry }) => (entry.kind === 'custom' && entry.d.what === what && entry.d.value !== undefined ? [entry] : []))
  return [...new Set(all.sort((a, b) => b.at - a.at).map((one) => one.d.value!))].slice(0, 3)
}

// `id` is the item it's for, or an entry to put right.
export function CustomSheet({ id }: { id: string }) {
  const entry = clover.entries.value.get(id)?.entry
  const is = entry?.kind === 'custom' ? entry : undefined
  const [was] = useState(is)
  const what = is?.d.what ?? id
  const item = items.value.find((one) => one.id === what)
  const [typed, press] = useTyped(/^\d{0,5}(\.\d?)?$/)
  if (!item) return <Sheet title={lost.title}><p class="aside">{lost.gone}</p></Sheet>
  const save = async (value: number) => {
    const done = await (is ? clover.edit(id, { d: { value } }, was) : other({ kind: 'custom', d: { what, value }, ...asChosen('custom') }))
    if (done.ok) shut()
  }
  const value = typed ? Number(typed) : undefined
  const before = lately(what)
  const much = (one: number) => `${one} ${item.unit ?? ''}`.trim()
  return (
    <Sheet kind="clock" title={forOne(is ? amountAsk.fix(when(is.at, now.value, local.value), item.name) : item.name, several.value ? (is ? whose(is) : nameChosen('custom')) : '')} foot={<button class="wide chief" disabled={value === undefined} onClick={() => void save(value!)}>{value === undefined ? note.save : amountAsk.save(much(value))}</button>}>
      <p class="typed" aria-live="polite">{typed || <span class="none">{is?.d.value ?? 0}</span>} <small>{item.unit}</small></p>
      {before.length > 0 && (
        <fieldset class={typed ? 'lately gone' : 'lately'}>
          <legend>{amountAsk.lately}</legend>
          <div class="chips">{before.map((one) => <button key={one} onClick={() => void save(one)}>{(is ? amountAsk.save : amountAsk.log)(much(one))}</button>)}</div>
        </fieldset>
      )}
      <Pad press={press} point />
    </Sheet>
  )
}
