// What forms and lists are made of. Every sheet uses the same ones.
import type { ComponentChildren } from 'preact'
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { civil, utcNear } from '../core/index.ts'
import { clover, now } from '../state.ts'
import { controls } from '../words/controls.ts'
import { form as words } from '../words/log.ts'
import { Icon, type IconName } from './icons.tsx'

// Only a screen reader says it.
export const Unseen = ({ children }: { children: ComponentChildren }) => <span class="unseen">{children}</span>

// ---- Pages ----

// What a page is made of: white on its cream ground. Rows in it have a line between them.
// `top` where nothing but the name of the tab stands above it
export const Card = ({ title, children, kind = '', top: Head = 'h3' }: { title?: ComponentChildren; children: ComponentChildren; kind?: string; top?: 'h2' | 'h3' }) => (
  <section class={`card ${kind}`}>{title && <Head>{title}</Head>}{children}</section>
)

// One of the tabs beside Today: its name, and what's on it. Messages lie over it, as on a sheet.
export const TabPage = ({ name, title, tools, children }: { name: string; title: string; tools?: ComponentChildren; children: ComponentChildren }) => (
  <section class={`page tabpage ${name}`} aria-label={title}>
    <div class="scroll"><header><h1 tabIndex={-1}>{title}</h1>{tools}</header>{children}</div>
  </section>
)

// Nobody who could has checked what the app says about health. On top of a page that's about nothing else, or as a small line
// where it's one card among others.
export const Unreviewed = ({ small = false, more }: { small?: boolean; more?: string | false | undefined }) => (
  <p class={`unreviewed ${small ? 'small' : ''}`}>{small ? controls.unreviewedText : controls.unreviewed}{more && ` ${more}`}</p>
)

// ---- Lists ----

// Rows on one card, with a title above
export const Group = ({ title, children, note }: { title?: string; children: ComponentChildren; note?: ComponentChildren }) => (
  <section class="group">
    {title && <h3>{title}</h3>}
    <div class="rows">{children}</div>
    {note && <p class="note">{note}</p>}
  </section>
)

interface RowProps {
  name: ComponentChildren
  value?: ComponentChildren // At the end of the row
  note?: ComponentChildren // Under the name
  icon?: IconName
  sign?: ComponentChildren // In place of the icon
  tone?: string | undefined // The round ground of the icon: 'feed', 'diaper' or 'sleep'
  act?: string // What a tap does, such as "Edit", in place of the arrow
  dialog?: boolean // A tap opens something over the page.
  onClick?: (() => void) | undefined // Without one it only tells.
}
export function Row({ name, value, note, icon, sign, tone, act, dialog, onClick }: RowProps) {
  const inside = (
    <>
      {icon && tone !== undefined ? <i class={`round-sign ${tone}`}><Icon name={icon} /></i> : (icon || sign) && <span class="sign">{sign ?? <Icon name={icon!} />}</span>}
      <span class="name">{name}{note && <small>{note}</small>}</span>
      {value !== undefined && value !== '' && <span class="value">{value}</span>}
      {onClick && (act ? <em>{act}</em> : <Icon name="later" size={18} width={2.2} />)}
    </>
  )
  return onClick ? <button class="row" aria-haspopup={dialog ? 'dialog' : undefined} onClick={onClick}>{inside}</button> : <div class="row">{inside}</div>
}

export function Toggle({ name, note, on, onChange, disabled = false }: { name: string; note?: ComponentChildren; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <label class="row toggle">
      <span class="name">{name}{note && <small>{note}</small>}</span>
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => onChange(e.currentTarget.checked)} />
    </label>
  )
}

// ---- Choices ----

export interface Option<T extends string> {
  value: T
  name: ComponentChildren
}
interface ChoiceProps<T extends string> {
  title?: ComponentChildren
  options: readonly Option<T>[]
  value: T | undefined
  onChange: (value: T) => void
  none?: () => void // A tap on the chosen chip takes it back.
}
export function Choice<T extends string>({ title, options, value, onChange, none }: ChoiceProps<T>) {
  const name = useId()
  return (
    <fieldset class="choice">
      {title && <legend>{title}</legend>}
      <div class="chips">
        {options.map((one) => (
          <label key={one.value}>
            <input
              type="radio" name={name} value={one.value} checked={one.value === value}
              onChange={() => onChange(one.value)} onClick={() => { if (none && one.value === value) none() }}
            />
            {one.name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

// ---- When it was ----

// How many minutes ago, or a time from the phone's own field. Nothing chosen is now.
export interface Moment {
  when?: string // Minutes, or 'other'
  time?: string // As the phone's own field has it, by Clover's clock
}
const two = (n: number) => String(n).padStart(2, '0')
export function fieldOf(utc: number): string {
  const { year, month, day, hour, minute } = civil(utc, clover.zone.value)
  return `${year}-${two(month)}-${two(day)}T${two(hour)}:${two(minute)}`
}
// The hour that comes twice when the clocks go back is the one nearer to `near`.
export function timeIn(field: string, near = clover.now()): number | undefined {
  const [year, month, day, hour, minute] = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(field)?.slice(1).map(Number) ?? []
  return year === undefined ? undefined : utcNear(clover.zone.value, near, year, month!, day!, hour! * 3600 + minute! * 60)
}
// Asked for as something is saved, so "Now" is that moment. In words, what's wrong with it.
export function momentOf({ when, time }: Moment): number | string {
  const at = when === 'other' ? timeIn(time ?? fieldOf(clover.now())) : clover.now() - Number(when ?? 0) * 60
  return at === undefined ? words.noTime : at > clover.now() + 60 ? words.future : at
}
// On a day in the past, at this time of the day
export const momentOn = (day: string): Moment => ({ when: 'other', time: `${day}${fieldOf(clover.now()).slice(10)}` })

export const When = ({ title = words.when, value, onChange }: { title?: string; value: Moment; onChange: (to: Moment) => void }) => (
  <div class="times">
    <Choice
      title={title} options={[...words.whens.map(([minutes, name]) => ({ value: String(minutes), name })), { value: 'other', name: words.otherTime }]}
      value={value.when ?? '0'} onChange={(when) => onChange({ when, ...(when === 'other' && !value.time ? { time: fieldOf(clover.now()) } : {}) })}
    />
    {value.when === 'other' && <div class="field"><input type="datetime-local" aria-label={words.time} value={value.time} max={fieldOf(now.value)} onInput={(e) => onChange({ time: e.currentTarget.value })} /></div>}
  </div>
)

// ---- Words ----

export interface FieldProps {
  name: string
  value: string
  // When the field is left, and when its sheet closes. `was` stood here before anything was typed. Without it, `onType` hears that too.
  onSave?: ((words: string, was: string) => void) | undefined
  onType?: (words: string) => void // With every letter
  type?: 'text' | 'tel' | 'date'
  most?: number // How many letters fit
  hint?: string
  note?: ComponentChildren
  long?: boolean // Several lines
  first?: boolean // It has the focus when the sheet opens, or when it comes into one that's open.
  whose?: string | undefined // For screen readers, where several have the same name
}
export function Field({ name, value, onType, onSave = onType, type = 'text', most = 240, hint, note, long = false, first = false, whose }: FieldProps) {
  const [words, setWords] = useState(value)
  const id = useId()
  const box = useRef<HTMLTextAreaElement & HTMLInputElement>(null)
  const latest = useRef({ words, value, onSave })
  latest.current = { words, value, onSave }
  const was = useRef(value)
  // Another phone may change it while nobody types here.
  const show = () => {
    was.current = latest.current.value
    setWords(was.current)
  }
  useLayoutEffect(() => { if (document.activeElement !== box.current) show() }, [value])
  const save = () => {
    const { words: is, value, onSave: keep } = latest.current
    if (is === was.current) show()
    else if (is.trim() !== value.trim()) keep?.(is.trim(), was.current)
  }
  useLayoutEffect(() => {
    if (first) box.current!.focus()
    return save
  }, [])
  const grow = () => {
    const el = box.current!
    if (!long || CSS.supports('field-sizing: content')) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }
  useLayoutEffect(grow, [words])
  const shared = {
    id, ref: box, value: words, maxLength: type === 'date' ? undefined : most, placeholder: hint, autofocus: first, onBlur: save,
    onInput: (e: Event) => {
      const typed = (e.currentTarget as HTMLInputElement).value
      setWords(typed)
      onType?.(typed)
    },
  }
  const left = most - words.length
  const few = most < 40 ? 5 : 20 // From how many on it's worth saying
  return (
    <div class="field">
      <label for={id}>{whose && <span class="unseen">{whose}: </span>}{name}</label>
      {long
        ? <textarea rows={3} {...shared} />
        : <input type={type as 'text'} enterKeyHint="done" autoComplete="off" onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} {...shared} />}
      {type !== 'date' && left <= few && <p class="note" role="status">{left === 1 ? '1 letter' : `${left} letters`} left</p>}
      {note && <p class="note">{note}</p>}
    </div>
  )
}

// ---- Things to read ----

// The main button of a page. As long as it can't act, `lacks` says in it what's still needed.
interface MainProps {
  lacks?: string | false | undefined
  onClick: (button: Element) => unknown
  children: ComponentChildren
  busy?: boolean
  as?: string // Its classes, where it isn't the chief one
}
// It stays as tall as it was with the reason in it, so that nothing above it moves while someone types.
const stay = (el: HTMLElement | null) => void (el && requestAnimationFrame(() => { if (el.querySelector('.lacks') && el.offsetHeight) el.style.minHeight = `${el.offsetHeight}px` }))
export const Main = ({ lacks, busy, onClick, children, as = 'wide chief' }: MainProps) => (
  <button ref={stay} class={as} aria-busy={busy} disabled={!!lacks} onClick={(e) => void onClick(e.currentTarget)}>{as === 'next' ? <span>{children}</span> : children}{lacks && <small class="lacks">{lacks}</small>}</button>
)

// An extension isn't part of the number. The phone waits a moment, and then dials it.
export const dial = (number: string) => `tel:${number.replace(/(ext[a-z]*\.?|x)\s*(?=\d)|[^\d+*#]/gi, (_, extension) => (extension ? ',' : ''))}`

// A phone number that's a button
export const Call = ({ name, number, note }: { name: string; number: string; note?: string }) => (
  <a class="wide call" href={dial(number)}><Icon name="call" size={22} /><span>{name}{note && <small>{note}</small>}</span></a>
)
