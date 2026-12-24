// A page of the Book to work on: the line, the picture to print, and everything that was put on it
import { useEffect, useRef, useState } from 'preact/hooks'
import { edited, type Entry } from '../../core/index.ts'
import { isTheirs } from '../../day/log.ts'
import { local, look, me, nameOf, now } from '../../state.ts'
import { Group, Row } from '../../ui/kit.tsx'
import { Photo } from '../../ui/photos.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import * as words from '../../words/book.ts'
import { book } from '../../words/book.ts'
import { photoWords } from '../../words/photos.ts'
import { monthDay } from '../../words/time.ts'
import { letterRow } from '../../words/us.ts'
import { rewrite, takeAway } from '../care/acts.ts'
import { dateOf } from '../days/calendar.ts'
import { dayNumber, today } from '../days/model.ts'
import { other } from '../today/acts.ts'
import { gladOf, insideOf, loadKept, monthAt, whose } from './months.ts'
import { keyOf, type Month } from './pages.ts'
import { InDays, Proof } from './plate.tsx'
import { useStretches } from './read.ts'
import { Written, Wrong } from './saved.tsx'
import { useShown } from './shown.ts'

// The other parent may write a line at the same moment. Then there are two, and neither takes the other's place.
function Lines({ month, first }: { month: Month; first: boolean }) {
  const { lines } = insideOf(month)
  const [begun, begin] = useState(false)
  const [mine, setMine] = useState('') // The one that was begun here
  const busy = useRef(false) // Leaving the field and closing the sheet come at once, and it's still only one line.
  const write = async (text: string, was: string, one?: Entry<'month'>) => {
    if (one) return void (text ? rewrite(edited(one, { d: { text: was || null } }), { d: { text } }) : takeAway(one))
    if (busy.current) return
    busy.current = true
    const done = await other({ kind: 'month', at: now.value, d: { month: keyOf(month), text } })
    if (done.ok) setMine(done.id)
    busy.current = false
  }
  const fresh = begun || !lines.length
  const all = fresh ? [lines.find((one) => one.id === mine), ...lines.filter((one) => one.id !== mine)] : lines
  return (
    <>
      {all.map((one, i) => (
        <Written
          key={fresh && !i ? 'new' : one!.id} id={one?.id}
          long name={words.lineFor(month.n, one && isTheirs(one, me.value) ? nameOf(one.by) : '')} value={one?.d.text ?? ''} most={2000} first={first && !i}
          onType={() => begin(fresh)} onSave={(text, was) => void write(text, was, one)}
        />
      ))}
      <Wrong />
    </>
  )
}

export function MonthSheet({ id }: { id: string }) {
  const [n = '', how] = id.split('/')
  const month = monthAt(parseInt(n))!
  const shown = useShown(n)
  const [stretch] = useStretches(month.n ? [month] : [])
  useEffect(() => void loadKept(), [])
  const { firsts, letters, days, photos } = insideOf(month)
  const glad = gladOf(month, stretch)
  const on = (utc: number) => monthDay(utc, local.value)
  // A letter that waits says the same as under All letters.
  const waiting = (one: Entry<'letter'>) => { const { big, small } = letterRow(one, true, nameOf(one.by), now.value, local.value); return { name: big, note: small } }
  const last = month.over ? month.to - 1 : Math.max(month.from, today.value - 1)
  return (
    <Sheet title={words.ofWhom(whose.value, words.monthTitle(month.n))}>
      {!!shown?.plated?.days.length && <><Proof of={shown.plated} what={n} each={words.each[look.value]} /><InDays show="month" to={month.to} /></>}
      {shown?.plated?.days.length === 0 && <p class="note">{shown.all ? words.noPicture(month.n) : book.away}</p>}
      {month.n > 0 && <Lines month={month} first={how === 'line'} />}
      <fieldset class="choice">
        <legend>{book.add}</legend>
        <div class="chips">
          <button onClick={() => open('first')}>{book.aFirst}</button>
          <button onClick={() => open('photo')}>{book.aPhoto}</button>
          {!month.over && <button onClick={() => open('letter')}>{book.aLetter}</button>}
          {month.n > 0 && <button onClick={() => open(`keep/${dateOf(last)}`)}>{book.aDay}</button>}
        </div>
      </fieldset>
      {firsts.length + letters.length + days.length > 0 && (
        <Group title={book.onIt} note={glad}>
          {firsts.toReversed().map((one) => <Row key={one.id} name={one.d.title} value={on(one.at)} onClick={() => open(`first/${one.id}`)} />)}
          {letters.map(({ letter, waits }) => <Row key={letter.id} {...(waits ? waiting(letter) : { name: book.letter(nameOf(letter.by)), value: on(letter.at) })} onClick={() => open(`letter/${letter.id}`)} />)}
          {days.map((one) => <Row key={one.id} {...(one.d.text ? { name: one.d.text, note: words.drawingOf(on(one.at)) } : { name: book.aDay, value: on(one.at) })} onClick={() => open(`keep/${dateOf(dayNumber(one.at))}`)} />)}
        </Group>
      )}
      {photos.length > 0 && (
        <div class="shots">
          {photos.map((one) => <button key={one.id} aria-label={one.d.text || `${photoWords.alt}, ${on(one.at)}`} onClick={() => open(`photo/${one.id}`)}><Photo name={one.d.file!} by={one.by} text={one.d.text} /></button>)}
        </div>
      )}
    </Sheet>
  )
}
