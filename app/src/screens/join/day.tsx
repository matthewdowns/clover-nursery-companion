// A day on the calendar, in words. The phone's own calendar opens over it.
import type { ComponentChildren } from 'preact'
import { civil } from '../../core/index.ts'
import { local, now } from '../../state.ts'
import { monthAndDay } from '../../words/time.ts'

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
  label?: string // What it's the day of, where the words inside don't say it
}
// Not every phone's calendar stops at the last day there is, so a later one becomes that one.
export const upTo = (most: string | undefined, day: string) => (most && day > most ? most : day)

export const Calendar = ({ children, value, onPick, least, most, kind, type = 'date', label }: CalendarProps) => (
  <label class={`calendar ${kind}`}>
    <span>{children}</span>
    <input
      type={type} aria-label={label} value={value} min={least} max={most} onChange={(e) => { if (e.currentTarget.value) onPick(upTo(most, e.currentTarget.value)) }}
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
