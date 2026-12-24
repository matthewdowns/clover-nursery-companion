// A list that someone fills in, one after the other. Whatever is taken out of it can be put back.
import { Fragment, type ComponentChildren } from 'preact'
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { Outcome } from '../../core/index.ts'
import { Icon } from '../../ui/icons.tsx'
import { rest } from '../../ui/press.ts'
import { putBack, removedSay, removeSay } from '../../words/settings.ts'
import { Kept } from './line.tsx'
import { includes, putBackAt, swapped } from './sums.ts'

interface RowProps<T> {
  line: string
  one: T
  name: string
  children: (change: (some: Partial<T>) => void) => ComponentChildren
  onChange: (was: T, is: T) => void
  onRemove: (one: T) => void
}
function Row<T extends object>({ line, one, name, children, onChange, onRemove }: RowProps<T>) {
  const box = useRef<HTMLElement>(null)
  const about = useRef(one)
  // While someone writes here, it stays about the same one, even if that has moved.
  if (!box.current?.contains(document.activeElement)) about.current = one
  const change = (some: Partial<T>) => {
    const was = about.current
    about.current = { ...was, ...some }
    onChange(was, about.current)
  }
  return (
    <section class="removable" ref={box}>
      {children(change)}
      <button class="shut" aria-label={removeSay(name)} onClick={(e) => { rest(e.currentTarget); onRemove(about.current) }}><Icon name="close" /></button>
      <Kept of={line} />
    </section>
  )
}

// The button that removed it is gone, so this one takes the focus.
export function Removed({ name, note, onBack }: { name: string; note?: string | undefined; onBack: () => void }) {
  const back = useRef<HTMLButtonElement>(null)
  const id = useId()
  useLayoutEffect(() => back.current!.focus(), [])
  return <p class="went"><span id={id}>{removedSay(name, note)}</span> <button class="word" ref={back} aria-describedby={id} onClick={(e) => { rest(e.currentTarget); onBack() }}>{putBack}</button></p>
}

interface ListProps<T> {
  line: string // What it calls its changes
  list: readonly T[]
  blank: T | undefined // One more, until something is written there
  name: (one: T) => string
  note?: (one: T) => string // What stays when it's taken out
  children: (one: T, change: (some: Partial<T>) => void) => ComponentChildren
  onBlank: (blank?: T) => void
  put: (line: string, change: (now: readonly T[]) => T[]) => Promise<Outcome>
}
export function List<T extends object>({ line, list, blank, name, note, children, onBlank, put }: ListProps<T>) {
  const [gone, setGone] = useState<{ at: number; one: T }>()
  const all = blank && !includes(list, blank) ? [...list, blank] : list
  const change = async (at: number, was: T, is: T) => {
    setGone(undefined)
    if (was === blank) onBlank(is)
    const done = await put(line + at, (now) => swapped(now, was, is))
    if (was === blank && done.ok) onBlank()
  }
  const remove = (at: number, one: T) => {
    if (one === blank) return onBlank()
    setGone({ at, one })
    void put(line, (now) => swapped(now, one))
  }
  const restore = ({ at, one }: { at: number; one: T }) => {
    setGone(undefined)
    void put(line + at, (now) => putBackAt(now, at, one))
  }
  const removed = gone && !includes(list, gone.one) && <Removed name={name(gone.one)} note={note?.(gone.one)} onBack={() => restore(gone)} />
  return (
    <>
      {all.map((one, i) => (
        <Fragment key={i}>
          {gone?.at === i && removed}
          <Row line={line + i} one={one} name={name(one)} onChange={(was, is) => void change(i, was, is)} onRemove={(it) => remove(i, it)}>{(change) => children(one, change)}</Row>
        </Fragment>
      ))}
      {gone && gone.at >= all.length && removed}
      <Kept of={line} told={!!removed} />
    </>
  )
}
