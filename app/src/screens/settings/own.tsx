// Something of the family's own to track, such as "Walk": its name, and what it takes to log it
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Details } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { Choice, Field } from '../../ui/kit.tsx'
import { rest } from '../../ui/press.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { itself, own as words, removeSay } from '../../words/settings.ts'
import { change, make } from './keep.ts'
import { Fitted, Kept } from './line.tsx'

const hows = ['tap', 'timer', 'number'] as const
type How = (typeof hows)[number]
const none = () => {}

export const Own = ({ of }: { of: string }) => (of ? <Known id={of} /> : <NewOne />)

const What = ({ how, onPick, children }: { how: How; onPick: (is: How) => void; children: ComponentChildren }) => (
  <>
    <Choice title={words.how} options={hows.map((value) => ({ value, name: words.hows[value] }))} value={how} onChange={onPick} />
    <p class="aside">{words.does[how]}</p>
    {how === 'number' && children}
  </>
)

function NewOne() {
  const [how, setHow] = useState<How>('tap')
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('')
  const [lacks, setLacks] = useState('')
  const typing = (set: (is: string) => void) => (is: string) => { set(is.trim()); setLacks('') }
  const save = async () => {
    const [what, field] = !name ? [words.nameFirst, '.fitted'] : how === 'number' && !unit ? [words.unitFirst, '.body .field'] : ['', '']
    setLacks(what)
    if (what) return document.querySelector<HTMLElement>(`.sheet.settings ${field} input`)!.focus()
    const done = await make('off', { name, ...(how === 'timer' ? { timed: true } : how === 'number' ? { unit } : {}) })
    if (done.ok) shut()
  }
  return (
    <Sheet title={<Fitted name={words.name} hint={words.hint} value="" first onType={typing(setName)} onSave={none} />} kind="settings" foot={<button class="wide chief" onClick={() => void save()}>{words.save}</button>}>
      <p class="aside">{words.add}</p>
      <What how={how} onPick={setHow}><Field name={words.unit} value="" most={20} hint={words.such} first onType={typing(setUnit)} onSave={none} /></What>
      <p class="aside" role="status">{lacks}</p>
      <Kept of="off" />
    </Sheet>
  )
}

function Known({ id }: { id: string }) {
  const [wish, setWish] = useState<How>()
  const [out, setOut] = useState(false)
  const seen = useRef<Details['item']>({}) // It's still known by its name once it's out.
  const entry = clover.entries.value.get(id)?.entry
  if (entry?.kind === 'item') seen.current = entry.d
  useEffect(() => { if (!entry) shut() }, [])
  const { name = '', unit = '', timed = false } = seen.current
  const pick = (is: How) => {
    setWish(is)
    void change('own', id, { timed: is === 'timer', ...(is === 'number' ? {} : { unit: null }) })
  }
  const turn = async () => {
    const done = await (out ? clover.putBack(id) : clover.remove(id))
    if (done.ok) setOut(!out)
  }
  return (
    <Sheet title={out ? name : <Fitted name={words.name} hint={words.hint} value={name} onSave={(is) => { if (is) void change('own', id, { name: is }) }} />} kind="settings">
      <Kept of="own" />
      {!out && <p class="aside">{itself}</p>}
      {out ? <p class="what">{words.isOut}</p> : (
        <What how={wish ?? (unit ? 'number' : timed ? 'timer' : 'tap')} onPick={pick}>
          <Field name={words.unit} value={unit} most={20} hint={words.such} first={wish === 'number'} onSave={(is) => void change('own', id, { unit: is || null })} />
        </What>
      )}
      <button class="quiet" onClick={(e) => { rest(e.currentTarget); void turn() }}>{out ? words.putBack : removeSay(name)}</button>
    </Sheet>
  )
}
