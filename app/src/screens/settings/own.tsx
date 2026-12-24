// Something of the family's own to track, such as "Walk": its name, and what it takes to log it
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Details } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { Choice, Field } from '../../ui/kit.tsx'
import { rest } from '../../ui/press.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { own as words, removeSay } from '../../words/settings.ts'
import { change, make } from './keep.ts'
import { Fitted, Kept } from './line.tsx'

const hows = ['tap', 'timer', 'number'] as const
type How = (typeof hows)[number]

export function Own({ of }: { of: string }) {
  const [id, setId] = useState(of)
  const [wish, setWish] = useState<How>()
  const making = useRef(false)
  const [out, setOut] = useState(false)
  const seen = useRef<Details['item']>({}) // It's still known by its name once it's out.
  const entry = clover.entries.value.get(id)?.entry
  if (entry?.kind === 'item') seen.current = entry.d
  useEffect(() => { if (of && !entry) shut() }, [])
  const { name = '', unit = '', timed = false } = seen.current
  const how = wish ?? (unit ? 'number' : timed ? 'timer' : 'tap')
  const pick = (is: How) => {
    setWish(is)
    if (id) void change('own', id, { timed: is === 'timer', ...(is === 'number' ? {} : { unit: null }) })
  }
  const called = async (is: string) => {
    if (!is || making.current) return
    if (id) return void change('own', id, { name: is })
    making.current = true
    const done = await make('own', { name: is, ...(how === 'timer' ? { timed: true } : {}) })
    making.current = false
    if (done.ok) setId(done.id)
  }
  const turn = async () => {
    const done = await (out ? clover.putBack(id) : clover.remove(id))
    if (done.ok) setOut(!out)
  }
  const title = out ? name : <Fitted name={words.name} hint={words.hint} value={name} first={!of} onSave={(is) => void called(is)} />
  return (
    <Sheet title={title} kind="settings">
      {!id && <p class="aside">{words.add}</p>}
      <Kept of="own" />
      {out ? <p class="what">{words.isOut}</p> : (
        <>
          <Choice title={words.how} options={hows.map((value) => ({ value, name: words.hows[value] }))} value={how} onChange={pick} />
          <p class="aside">{words.does[how]}</p>
          {how === 'number' && <Field name={words.unit} value={unit} most={20} hint={words.such} first={wish === 'number'} onSave={(is) => { if (id) void change('own', id, { unit: is || null }) }} />}
        </>
      )}
      {id && <button class="quiet" onClick={(e) => { rest(e.currentTarget); void turn() }}>{out ? words.putBack : removeSay(name)}</button>}
    </Sheet>
  )
}
