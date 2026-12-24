// What forms and lists are made of. Every sheet uses the same ones.
import type { ComponentChildren } from 'preact'
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Icon, type IconName } from './icons.tsx'

// Only a screen reader says it.
export const Unseen = ({ children }: { children: ComponentChildren }) => <span class="unseen">{children}</span>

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
  onClick?: (() => void) | undefined // Without one it only tells.
}
export function Row({ name, value, note, icon, sign, onClick }: RowProps) {
  const inside = (
    <>
      {(icon || sign) && <span class="sign">{sign ?? <Icon name={icon!} />}</span>}
      <span class="name">{name}{note && <small>{note}</small>}</span>
      {value !== undefined && value !== '' && <span class="value">{value}</span>}
      {onClick && <Icon name="later" size={18} width={2.2} />}
    </>
  )
  return onClick ? <button class="row" onClick={onClick}>{inside}</button> : <div class="row">{inside}</div>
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
