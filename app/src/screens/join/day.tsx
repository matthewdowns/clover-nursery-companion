// A day on the calendar, in large letters. The phone's own calendar opens over it.
import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { civil } from '../../core/index.ts'
import { children, local, now } from '../../state.ts'
import { anotherDay, anotherDayFor, bornWhy, bothOld, dueOn, dueWhy, early, goOn, notSure, old, onDay, pickDay, today, whenBorn, whenDue, yesterday } from '../../words/join.ts'
import { age, monthAndDay } from '../../words/time.ts'
import { Ask } from './ask.tsx'
import type { Step } from './me.tsx'
import { saveChild } from './save.ts'

export const dayOf = (utc: number) => {
  const { year, month, day } = civil(utc, local.value.zone)
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10)
}

// With the year, if it was another one
export const dayInWords = (day: string) => {
  const year = Number(day.slice(0, 4))
  return `${monthAndDay(day, local.value)}${year === civil(now.value, local.value.zone).year ? '' : `, ${year}`}`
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
// Not every phone's calendar stops at the last day there is, so a later one becomes that one.
export const upTo = (most: string | undefined, day: string) => (most && day > most ? most : day)

export const Calendar = ({ children, value, onPick, least, most, kind, type = 'date' }: CalendarProps) => (
  <label class={`calendar ${kind}`}>
    <span>{children}</span>
    <input
      type={type} value={value} min={least} max={most} onChange={(e) => { if (e.currentTarget.value) onPick(upTo(most, e.currentTarget.value)) }}
      onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* It opens by itself, or has to be typed. */ } }}
    />
  </label>
)

// A child's name, in a line of large words
export const Name = ({ hint, value, onType }: { hint: string; value: string; onType: (name: string) => void }) => (
  <input
    class="blank" value={value} aria-label={hint} placeholder={hint} maxLength={40} autoComplete="off" autoCorrect="off" autoCapitalize="words" enterKeyHint="done" spellcheck={false}
    style={{ '--letters': String((value || hint).length) }} onInput={(e) => onType(e.currentTarget.value)}
  />
)

// One day for both of two. The second one can have another, and never an earlier one, because the first is who came first.
export function Born({ done }: Step) {
  const [one, other] = children.value
  const [day, setDay] = useState(one?.born ?? '')
  const [later, setLater] = useState(other?.born && other.born !== one?.born ? other.born : '')
  const [planned, setPlanned] = useState(one?.due ?? '')
  const [first, before] = [dayOf(now.value), dayOf(now.value - 86400)]
  const save = () => {
    const due = planned ? { due: planned } : {}
    void saveChild({ born: day, ...due }, one?.id)
    if (other) void saveChild({ born: later > day ? later : day, ...due }, other.id)
    done()
  }
  const said = day && old(age(day, now.value, local.value))
  return (
    <Ask
      title={whenBorn(one?.name ?? '', !!other)} why={bornWhy}
      answers={day
        ? <><Calendar kind="other" value={planned} onPick={setPlanned} least={day}>{planned ? dueOn(dayInWords(planned)) : early}</Calendar><button class="main" onClick={save}>{goOn}</button></>
        : (
          <div class="pick many">
            <button class="main" onClick={() => setDay(first)}>{today}</button><button class="main" onClick={() => setDay(before)}>{yesterday}</button>
            <Calendar kind="main" value="" onPick={setDay} most={first}>{anotherDay}</Calendar>
          </div>
        )}
    >
      {day && (
        <div class="body">
          <Calendar kind="picked" value={day} onPick={setDay} most={first}>{dayInWords(day)}</Calendar>
          <p class="aside">{other && !(later > day) ? bothOld(age(day, now.value, local.value)) : said}</p>
          {other && day < first && (
            <Calendar kind="aside" value={later > day ? later : ''} onPick={(is) => setLater(is > day ? is : '')} least={day} most={first}>
              {later > day ? onDay(other.name, dayInWords(later)) : anotherDayFor(other.name)}
            </Calendar>
          )}
        </div>
      )}
    </Ask>
  )
}

export function Due({ done }: Step) {
  const [one, other] = children.value
  const [day, setDay] = useState(one?.due ?? '')
  const save = () => {
    for (const { id } of children.value) void saveChild({ due: day || null }, id)
    done()
  }
  const least = dayOf(now.value - 21 * 86400)
  return (
    <Ask
      title={whenDue(one?.name ?? '', !!other)} why={dueWhy}
      answers={day
        ? <button class="main" onClick={save}>{goOn}</button>
        : <div class="pick"><Calendar kind="main" value="" onPick={setDay} least={least}>{pickDay}</Calendar><button class="main" onClick={save}>{notSure}</button></div>}
    >
      {day && <div class="body"><Calendar kind="picked" value={day} onPick={setDay} least={least}>{dayInWords(day)}</Calendar></div>}
    </Ask>
  )
}
