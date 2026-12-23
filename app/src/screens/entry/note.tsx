// A note, which can be a question for the doctor or something for the other parent to see. And a number of the family's own.
import { signal } from '@preact/signals'
import { nameWith, several } from '../../children.ts'
import { clover, items, may, me, people } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Field } from '../../ui/kit.tsx'
import { Pad, useTyped } from '../../ui/pad.tsx'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { forOne } from '../../words/children.ts'
import { lost, note, times } from '../../words/entry.ts'
import { other } from '../today/acts.ts'

interface Marked {
  question?: boolean | undefined
  pinned?: boolean | undefined
  set: (mark: 'question' | 'pinned', on: boolean) => void
}
export function Marks({ question = false, pinned = false, set }: Marked) {
  const others = people.value.filter((one) => one.number !== me.value)
  return (
    <div class="chips">
      <button aria-pressed={question} onClick={() => set('question', !question)}><Icon name="star" size={20} />{note.doctor}</button>
      {/* A helper has no Today to pin it to. */}
      {!may.value && (
        <button aria-pressed={pinned} onClick={() => set('pinned', !pinned)}><Icon name="pin" size={20} />{note.pin(others.length === 1 ? others[0]!.name : '')}</button>
      )}
    </div>
  )
}

// Large letters, as long as there's room for them
export const paper = (words: string) => `paper ${words.length > 90 ? 'small' : ''}`

const blank = { words: '', question: false, pinned: false }
const started = signal(blank) // What's written waits here if the sheet is closed halfway.

export function NoteSheet() {
  const { words, question, pinned } = started.value
  const save = async () => {
    const done = await other({ kind: 'note', note: words.trim(), d: { ...(question ? { question } : {}), ...(pinned ? { pinned } : {}) } })
    if (!done.ok) return
    started.value = blank
    shut()
  }
  return (
    <Sheet kind="entry written" title={note.title} foot={<button class="wide chief" disabled={!words.trim()} onClick={() => void save()}>{note.save}</button>}>
      <InView />
      <div class={paper(words)}><Field name={note.title} value={words} hint={note.hint} long first onSave={() => {}} onType={(is) => (started.value = { ...started.value, words: is })} /></div>
      <Marks question={question} pinned={pinned} set={(mark, on) => (started.value = { ...started.value, [mark]: on })} />
    </Sheet>
  )
}

// The last few numbers of this kind, for one tap
function lately(what: string): number[] {
  const all = [...clover.entries.value.values()].flatMap(({ entry }) => (entry.kind === 'custom' && entry.d.what === what && entry.d.value !== undefined ? [entry] : []))
  return [...new Set(all.sort((a, b) => b.at - a.at).map((one) => one.d.value!))].slice(0, 4)
}

// `id` is the item it's for, or an entry to put right.
export function CustomSheet({ id }: { id: string }) {
  const entry = clover.entries.value.get(id)?.entry
  const is = entry?.kind === 'custom' ? entry : undefined
  const what = is?.d.what ?? id
  const item = items.value.find((one) => one.id === what)
  const [typed, press] = useTyped(/^\d{0,5}(\.\d?)?$/)
  if (!item) return <Sheet title={lost.title}><p class="aside">{lost.gone}</p></Sheet>
  const save = async (value: number) => {
    const done = await (is ? clover.edit(id, { d: { value } }) : other({ kind: 'custom', d: { what, value } }))
    if (done.ok) shut()
  }
  const value = typed ? Number(typed) : undefined
  const before = lately(what)
  return (
    <Sheet kind="clock" title={forOne(item.name, several.value ? nameWith(is) : '')} foot={<button class="wide chief" disabled={value === undefined} onClick={() => void save(value!)}>{value === undefined ? note.save : times.save(`${value} ${item.unit ?? ''}`.trim())}</button>}>
      <p class="typed" aria-live="polite">{typed || <span class="none">{is?.d.value ?? before[0] ?? 0}</span>} <small>{item.unit}</small></p>
      {!typed && before.length > 0 && <div class="chips">{before.map((one) => <button key={one} onClick={() => void save(one)}>{one} {item.unit}</button>)}</div>}
      <Pad press={press} point />
    </Sheet>
  )
}
