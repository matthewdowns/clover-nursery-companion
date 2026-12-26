// A note, which can be a question for the doctor or something for the other parent to see. And a number of the family's own.
import { signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import { asChosen, nameChosen, several, whose } from '../../children.ts'
import { clover, items, local, may, me, nameOf, now } from '../../state.ts'
import { Field, Main, Toggle } from '../../ui/kit.tsx'
import { Lately, Pad, useTyped } from '../../ui/pad.tsx'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { forOne } from '../../words/children.ts'
import { lost, note } from '../../words/entry.ts'
import { amountAsk } from '../../words/feed.ts'
import { when } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { askWho, known, others } from '../us/who.ts'

interface Marked {
  question?: boolean | undefined
  pinned?: boolean | undefined
  set: (mark: 'question' | 'pinned', on: boolean) => void
}
export const Marks = ({ question = false, pinned = false, set }: Marked) => (
  <div class="rows marks">
    {/* A helper has no More to pin it to. */}
    {!may.value && <Toggle name={note.pin} on={pinned} onChange={(on) => set('pinned', on)} />}
    <Toggle name={note.doctor} note={may.value ? note.toParents.asks : note.asks} on={question} onChange={(on) => set('question', on)} />
  </div>
)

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
  const say = may.value ? { ...note, ...note.toParents } : note
  return (
    <Sheet kind="logs" title={may.value ? say.title : note.add} foot={<Main lacks={!words.trim() && note.first} onClick={save}>{forOne(say.save, several.value ? nameChosen('note') : '')}</Main>}>
      <InView both />
      <Field name={note.title} value={words} long first onSave={() => {}} onType={(is) => (started.value = { ...started.value, words: is })} />
      <Marks question={question} pinned={pinned} set={(mark, on) => (started.value = { ...started.value, [mark]: on })} />
      <p class="aside">{may.value ? note.toParents.seen(nameOf(me.value)) : note.seen((known.value ? others.value : []).flatMap(({ name }) => name || []), pinned)}</p>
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
    <Sheet kind="clock" title={forOne(is ? amountAsk.fix(when(is.at, now.value, local.value), item.name) : item.name, several.value ? (is ? whose(is) : nameChosen('custom')) : '')} foot={<Main lacks={value === undefined && note.number} onClick={() => save(value!)}>{amountAsk.save(value === undefined ? '' : much(value))}</Main>}>
      <p class="typed" aria-live="polite">{typed || <span class="none">{is?.d.value ?? 0}</span>} <small>{item.unit}</small></p>
      <Lately typed={typed} title={amountAsk.lately}>
        {before.map((one) => <button key={one} onClick={() => void save(one)}>{(is ? amountAsk.save : amountAsk.log)(much(one))}</button>)}
      </Lately>
      <Pad press={press} point />
    </Sheet>
  )
}
