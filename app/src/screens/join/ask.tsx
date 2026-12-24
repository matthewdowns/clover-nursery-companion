// One question on the look's picture, and its answers where Today has its buttons
import { signal } from '@preact/signals'
import { createContext, type ComponentChildren } from 'preact'
import { useContext, useLayoutEffect, useRef } from 'preact/hooks'
import { still } from '../../look/canvas.ts'
import { clover } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { back as goingBack, counted, oneMoment, stillTrying } from '../../words/join.ts'
import { answers as given, most, room } from './picture.tsx'

interface Path {
  back?: (() => void) | undefined
  count?: readonly [nth: number, of: number] | undefined // Left out where it isn't one of the questions
  note?: string | undefined // What stands in the way, above the answers
}
export const Way = createContext<Path>({})
const lacks = signal('') // What the button that was tapped needs first

interface AskProps {
  title?: ComponentChildren
  lead?: ComponentChildren // Small, above the question
  why?: ComponentChildren // What it's asked for, below it
  children?: ComponentChildren
  answers: ComponentChildren
}

export function Ask({ title, lead, why, children, answers }: AskProps) {
  const { back, count, note } = useContext(Way)
  const question = useRef<HTMLElement>(null)
  const below = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    lacks.value = ''
    heading.current!.focus({ preventScroll: true })
  }, [])
  // After each change: an answer can bring new words, like the day that was picked and how old that makes the baby.
  useLayoutEffect(() => {
    const [top, foot] = [question.current!, below.current!]
    const look = () => {
      const last = top.lastElementChild as HTMLElement
      // On its side, a phone has the answers beside the question, and the picture reaches the edge.
      room.value = { top: (top.firstElementChild as HTMLElement).offsetTop, words: last.offsetTop + last.offsetHeight, floor: foot.offsetTop || foot.offsetHeight }
    }
    look()
    const sized = new ResizeObserver(look)
    for (const one of [top, ...top.children, foot]) sized.observe(one)
    return () => sized.disconnect()
  })
  return (
    <>
      <section class="question" ref={question} onInput={() => { lacks.value = '' }}>
        <div class="head">
          <header>
            {back && <button onClick={back}><Icon name="earlier" size={20} width={2.4} />{goingBack}</button>}
            {count && <span>{counted(...count)}</span>}
          </header>
          <h1 tabIndex={-1} ref={heading}>{lead && <span class="lead">{lead}</span>} {title && <span class="big">{title}</span>}</h1>
          {why && <p class="aside">{why}</p>}
          {/* What the lights and the petals are to the other looks */}
          {count && <p class="marks" aria-hidden="true">{Array.from({ length: most.value }, (_, i) => <i key={i} class={i < given.value ? 'given' : ''} />)}</p>}
        </div>
        {children}
      </section>
      <div class="answers" ref={below}>{(lacks.value || note) && <p class="aside" role="status">{lacks.value || note}</p>}{answers}</div>
    </>
  )
}

// While Clover is being asked, and there's nothing to ask anyone. The words only come if it takes a while.
export const Moment = () => <Ask title={oneMoment} answers={undefined}>{clover.state.value.link === 'away' && <p class="aside" role="status">{stillTrying}</p>}</Ask>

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
}

// A name in the look's largest letters. They get smaller as it gets longer.
export function TypedName({ onDone, own = false, also, note, ...first }: TypedProps) {
  const all = also ? [first, also] : [first]
  const next = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !also) return
    e.preventDefault() // With two of them, the phone wouldn't send the form by itself.
    const other = (e.currentTarget as HTMLElement).nextElementSibling as HTMLElement | null
    if (other) other.focus()
    else onDone()
  }
  return (
    <form class={also ? 'naming twain' : 'naming'} onSubmit={(e) => { e.preventDefault(); if (first.value.trim()) onDone() }} style={{ '--letters': String(Math.max(...all.map((one) => (one.value || one.name).length), 5)) }}>
      {all.map(({ name, value, onType }, i) => (
        <input
          key={i} value={value} aria-label={name} placeholder={name} maxLength={40} enterKeyHint={i < all.length - 1 ? 'next' : 'done'} autoCapitalize="words"
          autoComplete={own ? 'given-name' : 'off'} autoCorrect="off" spellcheck={false} onInput={(e) => onType(e.currentTarget.value)} onKeyDown={next}
        />
      ))}
      {note && <p class="aside">{note}</p>}
    </form>
  )
}
// A button that needs something typed first says so, and leads there.
export function startTyping(what: string) {
  lacks.value = what
  const field = document.querySelector<HTMLElement>('.naming input')!
  field.focus()
  if (!still()) field.animate({ translate: ['0', '7px', '-5px', '3px', '0'] }, { duration: 320, easing: 'ease-out' })
}

// The two words that both phones show, as large as they'll go
export function Phrase({ words }: { words: string }) {
  const both = words.split(' ')
  return <span class="phrase" style={{ '--letters': String(Math.max(...both.map((one) => one.length))) }}>{both.map((one) => <span key={one}>{one} </span>)}</span>
}
