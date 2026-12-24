// Keeping a day: its picture goes in the Book, with one line
import { useState } from 'preact/hooks'
import { numberInView } from '../../children.ts'
import { edited } from '../../core/index.ts'
import { family, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Field } from '../../ui/kit.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { book, noPicture, ofWhom } from '../../words/book.ts'
import { controls } from '../../words/controls.ts'
import { longDate } from '../../words/time.ts'
import { rewrite, takeAway } from '../care/acts.ts'
import { dateOf, numberOf } from '../days/calendar.ts'
import { today } from '../days/model.ts'
import { other } from '../today/acts.ts'
import { keptOn, whose } from './months.ts'
import { isDay } from './pages.ts'
import { InDays, Proof } from './plate.tsx'
import { Written, Wrong } from './saved.tsx'
import { middle, useShown } from './shown.ts'

// At the end of a day in Days. Of an empty one there's nothing to draw.
export function KeepThis({ n, empty }: { n: number; empty: boolean }) {
  if (family.value.paused || (empty && !keptOn(n))) return null
  return <button class="quiet keep" onClick={() => open(`keep/${dateOf(n)}`)}>{keptOn(n) ? book.editIt : book.keepIt}</button>
}

const halfway = new Map<string, string>() // What was typed for a day waits here if the sheet is closed before the day is kept.

export function KeepSheet({ id }: { id: string }) {
  // Another day takes this one's place on the same sheet, so the arrows stay under the finger.
  const [n, turnTo] = useState(isDay(id) ? Math.min(numberOf(id), today.value) : today.value)
  const shown = useShown(dateOf(n))!
  const entry = keptOn(n)
  const day = `${numberInView.value} ${n}` // Each child has their own.
  const keep = async () => {
    const text = halfway.get(day)?.trim()
    const done = await other({ kind: 'pressed', at: Math.min(now.value, middle(n)), d: text ? { text } : {} })
    if (!done.ok) return
    halfway.delete(day)
    shut()
  }
  return (
    <Sheet title={ofWhom(whose.value, book.aDay)} foot={entry
      ? <button class="quiet" onClick={() => { halfway.set(day, entry.d.text ?? ''); void takeAway(entry); shut() }}>{book.takeAway}</button>
      : <button class="wide chief" disabled={!shown.plated?.days.length} onClick={keep}>{book.add}</button>}>
      <div class="turns which-day">
        <button aria-label={controls.dayBefore} onClick={() => turnTo(n - 1)}><Icon name="earlier" /></button>
        <span role="status">{longDate(middle(n), local.value)}</span>
        <button aria-label={controls.dayAfter} disabled={n >= today.value} onClick={() => turnTo(n + 1)}><Icon name="later" /></button>
      </div>
      {shown.plated?.days.length === 0
        ? <p class="aside">{shown.all ? noPicture('day') : book.away}</p>
        : <><p class="aside">{book.drawnFrom}</p><Proof of={shown.plated} what={dateOf(n)} span={shown.hours} /></>}
      <InDays show="day" to={n + 1} />
      {entry
        ? <Written key={entry.id} id={entry.id} long name={book.oneLine} value={entry.d.text ?? ''} most={100} onSave={(words, was) => void rewrite(edited(entry, { d: { text: was || null } }), { d: { text: words || null } })} />
        : <Field key={day} long name={book.oneLine} value={halfway.get(day) ?? ''} most={100} onType={(words) => halfway.set(day, words)} onSave={() => {}} />}
      <Wrong />
    </Sheet>
  )
}
