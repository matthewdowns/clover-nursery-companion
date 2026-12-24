// Keeping a day: its picture goes in the Book, with one line
import { useState } from 'preact/hooks'
import { family, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Field } from '../../ui/kit.tsx'
import { rest } from '../../ui/press.ts'
import { open, shut } from '../../ui/route.ts'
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
  // Another day takes this one's place on the same sheet, so the arrows stay under the finger.
  const [n, turnTo] = useState(isDay(id) ? Math.min(numberOf(id), today.value) : today.value)
  const shown = useShown(dateOf(n))!
  const entry = keptOn(n)
  const keep = async () => {
    const text = halfway.get(n)?.trim()
    const done = await other({ kind: 'pressed', at: Math.min(now.value, middle(n)), d: text ? { text } : {} })
    if (!done.ok) return
    halfway.delete(n)
    shut()
  }
  return (
    <Sheet title={entry ? book.inIt : book.keepDay} foot={entry
      ? <button class="quiet" onClick={(e) => { rest(e.currentTarget); halfway.set(n, entry.d.text ?? ''); void takeAway(entry) }}>{book.takeAway}</button>
      : <button class="wide chief" onClick={keep}>{book.keep}</button>}>
      <div class="turns which-day">
        <button aria-label={controls.dayBefore} onClick={() => turnTo(n - 1)}><Icon name="earlier" /></button>
        <span role="status">{longDate(middle(n), local.value)}</span>
        <button aria-label={controls.dayAfter} disabled={n >= today.value} onClick={() => turnTo(n + 1)}><Icon name="later" /></button>
      </div>
      {shown.plated?.days.length === 0
        ? <p class="aside">{book.nothing}</p>
        : <button class="proof" aria-label={book.takeOut} onClick={() => open(`poster/${dateOf(n)}`)}><Plate of={shown.plated} /></button>}
      <Field
        long key={entry?.id ?? n} name={book.oneLine} value={(entry ? entry.d.text : halfway.get(n)) ?? ''} most={100}
        onType={(words) => halfway.set(n, words)} onSave={(words) => { if (entry) void change(entry.id, { d: { text: words || null } }) }}
      />
      <Unsent id={entry?.id} />
      <Wrong />
    </Sheet>
  )
}
