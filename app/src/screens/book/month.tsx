// A month by itself: the note about it, and its drawing to save or print
import { useEffect, useRef, useState } from 'preact/hooks'
import { edited, type Entry } from '../../core/index.ts'
import { isTheirs } from '../../day/log.ts'
import { me, nameOf, now } from '../../state.ts'
import { Sheet } from '../../ui/sheet.tsx'
import * as words from '../../words/book.ts'
import { book } from '../../words/book.ts'
import { rewrite, takeAway } from '../care/acts.ts'
import { other } from '../today/acts.ts'
import { Things } from './cards.tsx'
import { gladOf, insideOf, loadKept, monthAt, whose } from './months.ts'
import { isEmpty, keyOf, type Month } from './pages.ts'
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
  const glad = gladOf(month, stretch)
  if (!month.n) return <Sheet page title={words.ofWhom(whose.value, words.monthTitle(0))}><div class="rows"><Things month={month} /></div>{isEmpty(insideOf(month)) && <p class="aside">{book.nothingYet}</p>}</Sheet>
  return (
    <Sheet page title={words.ofWhom(whose.value, words.monthTitle(month.n))}>
      <Lines month={month} first={how === 'line'} />
      {!!shown?.plated?.days.length && <><Proof of={shown.plated} what={n} each={words.each} /><InDays show="month" to={month.to} /></>}
      {shown?.plated?.days.length === 0 && <p class="note">{shown.all ? words.noPicture(month.n) : book.away}</p>}
      {glad && <p class="note">{glad}</p>}
    </Sheet>
  )
}
