// A day on the calendar, in large letters. The phone's own calendar opens over it.
import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { civil } from '../../core/index.ts'
import { child, local, now } from '../../state.ts'
import { anotherDay, dueOn, early, goOn, notSure, old, pickDay, today, whenBorn, whenDue, yesterday } from '../../words/join.ts'
import { age, monthAndDay } from '../../words/time.ts'
import { Ask } from './ask.tsx'
import type { Step } from './me.tsx'
import { saveChild } from './save.ts'

export const dayOf = (utc: number) => {
  const { year, month, day } = civil(utc, local.value.zone)
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10)
}

interface CalendarProps {
  children: ComponentChildren
  value: string
  onPick: (day: string) => void
  least?: string
  most?: string
  kind: string
  type?: 'date' | 'time'
}
export const Calendar = ({ children, value, onPick, least, most, kind, type = 'date' }: CalendarProps) => (
  <label class={`calendar ${kind}`}>
    <span>{children}</span>
    <input
      type={type} value={value} min={least} max={most} onChange={(e) => { if (e.currentTarget.value) onPick(e.currentTarget.value) }}
      onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* It opens by itself, or has to be typed. */ } }}
    />
  </label>
)

export function Born({ done }: Step) {
  const { name = '', born, due } = child.value ?? {}
  const [day, setDay] = useState(born ?? '')
  const [planned, setPlanned] = useState(due ?? '')
  const [first, before] = [dayOf(now.value), dayOf(now.value - 86400)]
  const save = () => {
    void saveChild({ born: day, ...(planned ? { due: planned } : {}) })
    done()
  }
  return (
    <Ask
      title={whenBorn(name)}
      answers={day
        ? <><Calendar kind="other" value={planned} onPick={setPlanned} least={day}>{planned ? dueOn(monthAndDay(planned, local.value)) : early}</Calendar><button class="main" onClick={save}>{goOn}</button></>
        : (
          <div class="pick many">
            <button class="main" onClick={() => setDay(first)}>{today}</button><button class="main" onClick={() => setDay(before)}>{yesterday}</button>
            <Calendar kind="main" value="" onPick={setDay} most={first}>{anotherDay}</Calendar>
          </div>
        )}
    >
      {day && <div class="body"><Calendar kind="picked" value={day} onPick={setDay} most={first}>{monthAndDay(day, local.value)}</Calendar><p class="aside">{old(age(day, now.value, local.value))}</p></div>}
    </Ask>
  )
}

export function Due({ done }: Step) {
  const { name = '', due } = child.value ?? {}
  const [day, setDay] = useState(due ?? '')
  const save = () => {
    void saveChild({ due: day || null })
    done()
  }
  const least = dayOf(now.value - 21 * 86400)
  return (
    <Ask
      title={whenDue(name)}
      answers={day
        ? <button class="main" onClick={save}>{goOn}</button>
        : <div class="pick"><Calendar kind="main" value="" onPick={setDay} least={least}>{pickDay}</Calendar><button class="main" onClick={save}>{notSure}</button></div>}
    >
      {day && <div class="body"><Calendar kind="picked" value={day} onPick={setDay} least={least}>{monthAndDay(day, local.value)}</Calendar></div>}
    </Ask>
  )
}
