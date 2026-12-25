// Add entry: something that happened before, today or on the day that's open in the Journal
import { expecting, local, off } from '../../state.ts'
import { Row } from '../../ui/kit.tsx'
import { swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { catchUp, late } from '../../words/entry.ts'
import { rows } from '../../words/more.ts'
import { monthDay } from '../../words/time.ts'
import { dateOf, numberOf } from '../days/calendar.ts'
import { dayOf, today } from '../days/model.ts'
import { ofBabies, unshelvedOff } from '../things.ts'

export function Past({ id }: { id: string }) {
  const n = numberOf(id)
  const day = n < today.value ? id : dateOf(today.value)
  const isToday = day === dateOf(today.value)
  const has = (kind: Parameters<typeof unshelvedOff>[0]) => !off.value.has(kind) && !(ofBabies.has(kind) && unshelvedOff(kind))
  return (
    <Sheet kind="adding" title={isToday ? late.what : late.to(monthDay(dayOf(numberOf(day)).from, local.value))}>
      <div class="rows">
        {!expecting.value && (has('breast') || has('bottle')) && <Row icon="bottle" tone="" name={late.rows.feed} onClick={() => swap(`log/feed/${day}`)} />}
        {!expecting.value && has('diaper') && <Row icon="diaper" tone="diaper" name={late.rows.diaper} onClick={() => swap(`log/diaper/${day}`)} />}
        {!expecting.value && has('sleep') && <Row icon="moon" tone="sleep" name={late.rows.sleep} onClick={() => swap(`log/sleep/${day}`)} />}
        {has('pump') && <Row icon="pump" tone="" name={rows.pump.name} onClick={() => swap(`log/pump/${day}`)} />}
        {!expecting.value && has('bath') && <Row icon="bath" tone="" name={late.rows.bath} onClick={() => swap(`log/bath/${day}`)} />}
        {!expecting.value && has('medicine') && <Row icon="medicine" tone="" name={rows.medicine.name} onClick={() => swap('medicine/new')} />}
        {!expecting.value && has('temperature') && <Row icon="temperature" tone="" name={rows.temperature.name} onClick={() => swap('temperature')} />}
      </div>
      <button class="quiet" onClick={() => swap(isToday ? 'catchup' : `catchup/${day}`)}>{catchUp.title}</button>
    </Sheet>
  )
}
