// Keeping a day: its picture goes in the Book, with one line
import { useState } from 'preact/hooks'
import { family, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Field } from '../../ui/kit.tsx'
import { open, shut, swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { book } from '../../words/book.ts'
import { controls } from '../../words/controls.ts'
import { longDate } from '../../words/time.ts'
import { change, takeAway } from '../care/acts.ts'
import { dateOf, numberOf } from '../days/calendar.ts'
import { today } from '../days/model.ts'
import { other } from '../today/acts.ts'
import { keptOn } from './months.ts'
import { isDay } from './pages.ts'
import { Plate } from './plate.tsx'
import { Unsent, Wrong } from './saved.tsx'
import { middle, useShown } from './shown.ts'

// At the end of a day in Days
export function KeepThis({ n }: { n: number }) {
  if (family.value.paused) return null
  return <button class="quiet keep" onClick={() => open(`keep/${dateOf(n)}`)}>{keptOn(n) ? book.inIt : book.keep}</button>
}

const halfway = new Map<number, string>() // What was typed for a day waits here if the sheet is closed before the day is kept.

export function KeepSheet({ id }: { id: string }) {
  const n = isDay(id) ? Math.min(numberOf(id), today.value) : today.value
  const shown = useShown(dateOf(n))!
  const entry = keptOn(n)
  const [text, setText] = useState(halfway.get(n) ?? '')
  const type = (words: string) => {
    setText(words)
    halfway.set(n, words)
  }
  const keep = async () => {
    const done = await other({ kind: 'pressed', at: Math.min(now.value, middle(n)), d: text.trim() ? { text: text.trim() } : {} })
    if (!done.ok) return
    halfway.delete(n)
    shut()
  }
  const go = (by: number) => swap(`keep/${dateOf(n + by)}`)
  return (
    <Sheet title={entry ? book.inIt : book.keepDay} foot={!entry && <button class="wide chief" onClick={keep}>{book.keep}</button>}>
      <div class="turns">
        <button aria-label={controls.dayBefore} onClick={() => go(-1)}><Icon name="earlier" /></button>
        <span role="status">{longDate(middle(n), local.value)}</span>
        <button aria-label={controls.dayAfter} disabled={n >= today.value} onClick={() => go(1)}><Icon name="later" /></button>
      </div>
      {shown.plated?.days.length === 0
        ? <p class="aside">{book.nothing}</p>
        : <button class="proof" aria-label={book.takeOut} onClick={() => open(`poster/${dateOf(n)}`)}><Plate of={shown.plated} /></button>}
      <Field
        long key={entry?.id} name={book.oneLine} value={entry ? entry.d.text ?? '' : text} most={100}
        onType={type} onSave={(words) => { if (entry) void change(entry.id, { d: { text: words || null } }) }}
      />
      <Unsent id={entry?.id} />
      <Wrong />
      {entry && <button class="quiet" onClick={() => { type(entry.d.text ?? ''); void takeAway(entry) }}>{book.takeAway}</button>}
    </Sheet>
  )
}
