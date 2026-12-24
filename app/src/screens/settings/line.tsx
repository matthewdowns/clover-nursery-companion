// What these pages are made of: a small printed word, and what the family chose in large letters on a dotted line
import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { clover } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Field } from '../../ui/kit.tsx'
import { shut } from '../../ui/route.ts'
import { again, goesLater, notThis, saved, turnedDownSay } from '../../words/settings.ts'
import { upTo } from '../join/day.tsx'
import { last } from './keep.ts'

// What a page is about. Once it's gone, for instance because another phone took it off, the page closes.
export function useLasting<T>(one: T | undefined): T | undefined {
  const last = useRef(one)
  if (one) last.current = one
  useEffect(() => { if (!one) shut() }, [!one])
  return last.current
}

const shown = 2600 // How long "Saved" stays, in milliseconds. The styles have the same.
// How the last change went, if it was made here
export function Kept({ of, told = false }: { of: string; told?: boolean }) { // `told`: the page says by itself that it's done.
  const one = last.value?.line === of ? last.value : undefined
  const save = one?.id ? clover.entries.value.get(one.id)?.save : undefined
  const turnedDown = clover.held.value.find(({ id, held }) => id === one?.id && held?.why !== 'conflict')
  const isSaved = one?.done || save === 'saved'
  const [late, setLate] = useState<typeof one>()
  useEffect(() => {
    if (!one) return
    const timer = setTimeout(() => { if (isSaved) last.value = undefined; else setLate(one) }, isSaved ? shown : 1500)
    return () => clearTimeout(timer)
  }, [isSaved, one])
  const { link, records } = clover.state.value
  return (
    <span class={`went ${isSaved && !told ? 'done' : ''}`} role="status">
      {isSaved ? !told && <><Icon name="check" size={16} width={2.6} />{saved}</>
        : turnedDown ? <>{turnedDownSay(records === 'full')} <button class="word" onClick={() => void clover.tryAgain(turnedDown.n)}>{again}</button></>
        : one?.wrong ?? (save === 'waiting' && (link === 'away' || late === one) ? goesLater : '')}
    </span>
  )
}

// What isn't done by one tap: the button first says what comes of it.
export function Sure({ name, says, does = name, not = notThis, onDo, ...button }: { class: string; name: string; says: string; does?: string; not?: string; onDo: () => void }) {
  const [asks, setAsks] = useState<boolean>()
  const here = useRef<HTMLButtonElement & HTMLParagraphElement>(null)
  // The button and the step take each other's place, so the focus goes along.
  useLayoutEffect(() => {
    if (asks === undefined) return
    here.current!.focus({ preventScroll: true })
    here.current!.parentElement!.scrollIntoView({ block: 'nearest' })
  }, [asks])
  if (!asks) return <button {...button} ref={here} onClick={() => setAsks(true)}>{name}</button>
  return (
    <div class="off">
      <p tabIndex={-1} ref={here}>{says}</p>
      <div class="ways"><button class="wide chief" onClick={onDo}>{does}</button><button class="wide" onClick={() => setAsks(false)}>{not}</button></div>
    </div>
  )
}

// A list breaks after its commas, as someone would write it by hand.
const byCommas = (words: ComponentChildren) => (typeof words === 'string' ? words.split(/(?<=,) /).flatMap((one, i) => [i ? ' ' : '', <span key={i}>{one}</span>]) : words)

interface LineProps {
  name: ComponentChildren
  children: ComponentChildren
  note?: ComponentChildren
  sign?: ComponentChildren // At the end, for the eyes only
  of?: string // What it calls its changes
  onClick?: () => void
}
export const Line = ({ name, children, note, sign, of, onClick }: LineProps) => {
  const inside = <><small>{name}</small> <b>{byCommas(children)}</b>{sign && <span class="whose" aria-hidden="true">{sign}</span>}{note && <span class="why">{note}</span>}</>
  return onClick ? <button class="written" onClick={onClick}>{inside}</button> : <div class="written">{inside}{of && <Kept of={of} />}</div>
}

// A name or a number that can be changed where it stands. The longer it is, the smaller its letters.
interface FittedProps {
  name: string
  value: string
  type?: 'tel'
  hint?: string
  first?: boolean
  whose?: string | undefined
  onSave?: (value: string) => void
  onType?: (value: string) => void
}
export const Fitted = ({ value, hint, ...rest }: FittedProps) => (
  <div class="fitted" style={{ '--letters': String((value || hint || rest.name).length) }}><Field value={value} most={60} hint={hint ?? rest.name} {...rest} /></div>
)

// ---- Blanks to fill in: the phone's own clock, calendar or list lies over the words, unseen, and opens at a tap ----

interface FrameProps {
  name: string
  words: ComponentChildren
  children: ComponentChildren
  line?: boolean | undefined // It has a line of its own, with its name above. Otherwise it stands in a sentence.
  note?: ComponentChildren
  of?: string | undefined
}
const Frame = ({ name, words, children, line, note, of }: FrameProps) => (line
  ? <div class="written"><label class="fillin"><small>{name}</small> <b>{words}</b>{children}</label>{note && <span class="why">{note}</span>}{of && <Kept of={of} />}</div>
  : <label class="fillin"><b>{words}</b>{children}</label>)

const rests = 700 // Milliseconds. A wheel turns through many times before it stops at the right one.

interface BlankProps extends Omit<FrameProps, 'words' | 'children'> {
  type: 'time' | 'date'
  value: string
  say: (value: string) => ComponentChildren
  onPick: (value: string) => void // Empty when somebody cleared it
  least?: string | undefined
  most?: string | undefined
}
export function Blank({ type, value, say, onPick, least, most, ...frame }: BlankProps) {
  const [typed, setTyped] = useState<string>()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const latest = useRef({ typed, value, onPick })
  latest.current = { typed, value, onPick }
  const done = () => {
    clearTimeout(timer.current)
    const { typed: is, value: was, onPick: pick } = latest.current
    if (is !== undefined && is !== was) pick(is)
    setTyped(undefined)
  }
  useEffect(() => done, [])
  const turn = (is: string) => {
    clearTimeout(timer.current)
    setTyped(is)
    timer.current = setTimeout(done, rests)
  }
  return (
    <Frame {...frame} words={say(typed ?? value)}>
      <input
        type={type} value={typed ?? value} min={least} max={most} aria-label={frame.name} onChange={(e) => turn(upTo(most, e.currentTarget.value))} onBlur={done}
        onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* It opens by itself, or has to be typed. */ } }}
      />
    </Frame>
  )
}

interface OneOfProps extends FrameProps {
  value: string
  options: readonly { value: string; name: string }[]
  onPick: (value: string) => void
}
export const OneOf = ({ value, options, onPick, children, ...frame }: Omit<OneOfProps, 'words'>) => (
  <Frame {...frame} words={children}>
    <select aria-label={frame.name} value={value} onChange={(e) => onPick(e.currentTarget.value)}>
      {options.map((one) => <option key={one.value} value={one.value}>{one.name}</option>)}
    </select>
  </Frame>
)

// A number to type in a sentence. With `point`, a phone's keys have one.
export function Digits({ name, value, point, onSave }: { name: string; value?: number; point?: boolean; onSave: (value: number) => void }) {
  const [typed, setTyped] = useState<string>()
  const words = typed ?? String(value ?? '')
  const done = () => {
    const is = Number(typed?.replace(',', '.'))
    if (typed?.trim() && Number.isFinite(is) && is !== value) onSave(is)
    setTyped(undefined)
  }
  return (
    <input
      class="digits-in" value={words} aria-label={name} inputMode={point ? 'decimal' : 'numeric'} enterKeyHint="done" autoComplete="off" maxLength={6} style={{ '--letters': String(Math.max(value === undefined ? 4 : 2, words.length)) }}
      onInput={(e) => setTyped(e.currentTarget.value)} onBlur={done} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
    />
  )
}
