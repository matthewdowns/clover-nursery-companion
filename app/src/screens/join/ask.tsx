// One page of setting up or joining: a title, a card with what there is to fill in, and the buttons at the bottom
import { signal } from '@preact/signals'
import { createContext, type ComponentChildren } from 'preact'
import { useContext, useLayoutEffect, useRef } from 'preact/hooks'
import { still } from '../../look/canvas.ts'
import { clover } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { back as goingBack, counted, oneMoment, stillTrying } from '../../words/join.ts'

interface Path {
  back?: (() => void) | undefined
  count?: readonly [nth: number, of: number] | undefined // Left out where it isn't one of the questions
  note?: string | undefined // What stands in the way, above the answers
}
export const Way = createContext<Path>({})
const lacks = signal('') // What the button that was tapped needs first

interface AskProps {
  title?: ComponentChildren
  lead?: ComponentChildren // Small, above the title
  why?: ComponentChildren // One line below it
  children?: ComponentChildren
  bare?: boolean // Without a card around the children
  answers: ComponentChildren
}

export function Ask({ title, lead, why, children, bare, answers }: AskProps) {
  const { back, count, note } = useContext(Way)
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    lacks.value = ''
    heading.current!.focus({ preventScroll: true })
  }, [])
  return (
    <>
      <section class="question" onInput={() => { lacks.value = '' }}>
        <header>
          {back && <button onClick={back}><Icon name="earlier" size={20} width={2.4} />{goingBack}</button>}
          {count && <span>{counted(...count)}</span>}
        </header>
        <h1 tabIndex={-1} ref={heading}>{lead && <span class="lead">{lead}</span>} {title && <span class="big">{title}</span>}</h1>
        {why && <p class="aside">{why}</p>}
        {children && (bare ? children : <div class="card">{children}</div>)}
      </section>
      <div class="answers"><p class="aside" role="status">{lacks.value || note}</p>{answers}</div>
    </>
  )
}

// While Clover is being asked, and there's nothing to ask anyone. The words only come if it takes a while.
export const Moment = () => <Ask title={oneMoment} answers={undefined} bare><p class="aside" role="status">{clover.state.value.link === 'away' && stillTrying}</p></Ask>

interface Typing {
  name: string // For those who can't see the question
  value: string
  onType: (words: string) => void
}
interface TypedProps extends Typing {
  onDone: () => void
  own?: boolean // It's this person's own name, which the phone may know.
  also?: Typing | undefined // A second name under it, as large as the first
  note?: string | undefined // Small, under the names
  named?: boolean // The page is about more than this name, so the field says whose it is.
}


export function TypedName({ onDone, own = false, also, note, named = !!also, ...first }: TypedProps) {
  const all = also ? [first, also] : [first]
  const next = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !also) return
    e.preventDefault() // With two of them, the phone wouldn't send the form by itself.
    const other = (e.currentTarget as HTMLElement).closest('label')!.nextElementSibling?.querySelector('input')
    if (other) other.focus()
    else onDone()
  }
  return (
    <form class="naming" onSubmit={(e) => { e.preventDefault(); if (first.value.trim()) onDone() }}>
      {all.map(({ name, value, onType }, i) => (
        <label key={i}>
          <span class={named ? '' : 'unseen'}>{name}</span>
          <input
            value={value} placeholder={named ? undefined : name} maxLength={40} enterKeyHint={i < all.length - 1 ? 'next' : 'done'} autoCapitalize="words"
            autoComplete={own ? 'given-name' : 'off'} autoCorrect="off" spellcheck={false} onInput={(e) => onType(e.currentTarget.value)} onKeyDown={next}
          />
        </label>
      ))}
      {note && <p class="hint">{note}</p>}
    </form>
  )
}
// A button that needs something first says so, and leads there.
export function startTyping(what: string, where = '.naming input') {
  lacks.value = what
  const field = document.querySelector<HTMLElement>(where)!
  field.focus()
  if (!still()) field.animate({ translate: ['0', '7px', '-5px', '3px', '0'] }, { duration: 320, easing: 'ease-out' })
}

// The two words that both phones show, as large as they'll go
export function Phrase({ words }: { words: string }) {
  const both = words.split(' ')
  return <span class="phrase" style={{ '--letters': String(Math.max(...both.map((one) => one.length))) }}>{both.map((one) => <span key={one}>{one} </span>)}</span>
}
