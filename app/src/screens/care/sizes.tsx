// Weight, length and head on one pad, and the day they're from
import { Fragment } from 'preact'
import { useCallback, useRef, useState } from 'preact/hooks'
import { civil, readLength, readWeight, showLength, showWeight, utcOf, type Entry, type Read, type Units } from '../../core/index.ts'
import { child, clover, local, now } from '../../state.ts'
import { Choice, Field } from '../../ui/kit.tsx'
import { Pad } from '../../ui/pad.tsx'
import * as words from '../../words/care.ts'
import { shortDate } from '../../words/time.ts'
import type { Measure } from './points.ts'

type Details = Entry<'growth'>['d']
type Part = 'first' | 'ounces' | 'length' | 'head'
export type Typed = Record<Part, string>
export const nothing: Typed = { first: '', ounces: '', length: '', head: '' }

const inPounds = /^\d{0,2}$/
const inOunces = /^(1[0-5]?|\d?)(\.\d?)?$/
const inKilos = /^\d{0,2}(\.\d{0,3})?$/
const inLength = /^\d{0,3}(\.\d?)?$/
const fits = (part: Part, units: Units) => (part === 'first' ? (units.weight === 'lb' ? inPounds : inKilos) : part === 'ounces' ? inOunces : inLength)

export function typedOf(d: Details, units: Units): Typed {
  const [first, ounces] = d.grams === undefined ? [] : showWeight(d.grams, units)
  const long = (mm: number | undefined) => (mm === undefined ? '' : showLength(mm, units).text)
  return { first: first?.text ?? '', ounces: ounces?.text ?? '', length: long(d.lengthMm), head: long(d.headMm) }
}

const most = { length: 1999, head: 999 } // In millimetres

// What was typed, in grams and millimetres. Undefined if one of them can't be read.
export function readSizes(typed: Typed, units: Units): Pick<Details, 'grams' | 'lengthMm' | 'headMm'> | undefined {
  const all: [keyof Details, Read][] = [
    ['grams', readWeight(units, typed.first, typed.ounces)], ['lengthMm', readLength(typed.length, units, most.length)], ['headMm', readLength(typed.head, units, most.head)],
  ]
  const out: Record<string, number> = {}
  for (const [name, read] of all) {
    if ('value' in read) { if (read.value) out[name] = read.value } else if (read.why !== 'empty') return undefined
  }
  return out
}

// The pad is there from the start, because one that opened would push away what somebody is about to tap. `last` is what it was the last time.
export function Sizes({ typed, onType, last }: { typed: Typed; onType: (typed: Typed) => void; last?: (of: Measure) => string | undefined }) {
  const { units } = clover
  const [on, setOn] = useState<Part>('first')
  // Digits may come faster than the page is drawn.
  const latest = useRef({ typed, on })
  latest.current = { typed, on }
  const buttons = useRef<Partial<Record<Part, HTMLButtonElement | null>>>({})
  const move = (part: Part) => {
    const { on: was } = latest.current
    if (was === part) return
    latest.current.on = part
    setOn(part)
    if (document.activeElement === buttons.current[was]) buttons.current[part]?.focus()
  }
  const pounds = units.value.weight === 'lb'
  const press = useCallback((key: string) => {
    // A real keyboard writes where the focus is. On its way to the digits here, the focus passes the others without choosing them.
    const here = (Object.keys(buttons.current) as Part[]).find((one) => buttons.current[one] === document.activeElement)
    if (here) move(here)
    const { typed: was, on: part } = latest.current
    const put = (into: Part): boolean => {
      const had = was[into]
      const next = key === 'erase' ? had.slice(0, -1) : key === '.' && !had ? '0.' : had === '0' && key !== '.' ? key : had + key
      if (!fits(into, units.value).test(next)) return false
      latest.current.typed = { ...was, [into]: next }
      onType(latest.current.typed)
      return true
    }
    // Two digits are all the pounds there are, so the next one is ounces.
    if (!put(part) && part === 'first' && units.value.weight === 'lb' && key !== '.' && !was.ounces && put('ounces')) move('ounces')
  }, [])

  const part = (which: Part, unit: string, name: string) => (
    <button ref={(el) => { buttons.current[which] = el }} aria-pressed={on === which} aria-label={`${name}, ${typed[which] || '0'} ${unit}`} onClick={() => move(which)}>
      <b>{typed[which] || <i>0</i>}</b> <small>{unit}</small>
    </button>
  )
  const { weight, length } = units.value
  // A point that was left out makes 225 inches, and Save waits.
  const across = (which: 'length' | 'head') => {
    const read = readLength(typed[which], units.value, most[which])
    const over = 'why' in read && read.why === 'too big'
    return <div><span>{words.sizeWords[which]}<small role="status">{over && words.upTo(most[which], local.value)}</small>{!over && <small>{last?.(which)}</small>}</span>{part(which, length, words.sizeWords[which])}</div>
  }
  return (
    <>
      <div class="sizes">
        <div><span>{words.sizeWords.weight}<small>{last?.('weight')}</small></span>{part('first', weight, words.sizeWords.weight)}{pounds && part('ounces', 'oz', words.sizeWords.weight)}</div>
        {across('length')}
        {across('head')}
      </div>
      <p class="unseen" role="status">{typed[on] && `${typed[on]} ${on === 'ounces' ? 'oz' : on === 'first' ? weight : length}`}</p>
      <Pad press={press} point={on !== 'first' || !pounds} />
    </>
  )
}

// The same with the phone's own keypad, for a page that has other fields as well
export function SizeFields({ typed, onType }: { typed: Typed; onType: (typed: Typed) => void }) {
  const { units } = clover
  const { weight, length } = units.value
  const all: [string, [Part, string][]][] = [
    [words.sizeWords.weight, [['first', weight], ...(weight === 'lb' ? [['ounces', 'oz'] as [Part, string]] : [])]], [words.sizeWords.length, [['length', length]]], [words.sizeWords.head, [['head', length]]],
  ]
  const put = (part: Part, el: HTMLInputElement) => {
    const next = el.value.replace(',', '.').replace(/^\./, '0.')
    if (fits(part, units.value).test(next)) onType({ ...typed, [part]: next })
    else el.value = typed[part]
  }
  return (
    <div class="measured">
      {all.map(([name, parts]) => (
        <div key={name} class="field">
          <span>{name}</span>
          {parts.map(([part, unit]) => {
            const over = part === 'first' || part === 'ounces' ? undefined : readLength(typed[part], units.value, most[part])
            return (
              <Fragment key={part}>
                <label><input type="text" inputMode="decimal" autoComplete="off" aria-label={`${name}, ${unit}`} value={typed[part]} onInput={(e) => put(part, e.currentTarget)} /><small>{unit}</small></label>
                {over && 'why' in over && over.why === 'too big' && <p class="note" role="status">{words.upTo(most[part as 'length' | 'head'], local.value)}</p>}
              </Fragment>
            )
          })}
        </div>
      ))}
    </div>
  )
}

// ---- The day ----

const DAY = 86400
type Which = 'today' | 'yesterday' | 'birth' | 'other'

export const dateOf = (at: number) => {
  const { year, month, day } = civil(at, local.value.zone)
  return [String(year).padStart(4, '0'), String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-')
}
export const noon = (date: string) => {
  const [year = 0, month = 0, day = 0] = date.split('-').map(Number)
  return utcOf(local.value.zone, year, month, day, DAY / 2)
}

// Without `at` it's today, and a new entry gets the time it's saved. `birth` is there until birth has its own.
export function OnDay({ at, onChange, birth = false, title = words.whichDay }: { at: number | undefined; onChange: (at: number | undefined) => void; birth?: boolean; title?: string }) {
  const { born, bornAt } = child.value ?? {}
  const yesterday = noon(dateOf(now.value)) - DAY
  const on = (one: number) => dateOf(at ?? now.value) === dateOf(one)
  const [first] = useState(at)
  const [which, setWhich] = useState<Which>(on(now.value) ? 'today' : on(yesterday) ? 'yesterday' : 'other')
  const pick = (next: Which) => {
    setWhich(next)
    if (next === 'today') onChange(first && now.value) // Without a time, an entry would stay on the day it had.
    if (next === 'yesterday') onChange(noon(dateOf(yesterday)))
    if (next === 'birth' && born) onChange(bornAt === null || bornAt === undefined ? noon(born) : noon(born) - DAY / 2 + bornAt * 60)
  }
  // A day that's still to come is today.
  const choose = (date: string) => {
    if (!date || date >= dateOf(now.value)) pick('today')
    else onChange(noon(date))
  }
  const options = [
    { value: 'today' as const, name: words.today }, { value: 'yesterday' as const, name: words.yesterday },
    ...(birth && born && born < dateOf(yesterday) ? [{ value: 'birth' as const, name: words.whenBorn }] : []),
    { value: 'other' as const, name: which === 'other' && at !== undefined ? shortDate(at, local.value) : words.anotherDay },
  ]
  return (
    <>
      <Choice<Which> title={title} value={which} options={options} onChange={pick} />
      {which === 'other' && <Field name={words.pickDay} type="date" value={dateOf(at ?? now.value)} onSave={choose} />}
    </>
  )
}
