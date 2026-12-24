// The large words in a scene: read, or written right where they'll stand
import type { TextareaHTMLAttributes } from 'preact'
import { useId, useLayoutEffect, useRef } from 'preact/hooks'
import { clover, night } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { sentWords, type Lines } from '../../words/us.ts'
import type { Sent } from './acts.ts'

const size = (words: string) => (words.length > 48 ? 'longest' : words.length > 28 ? 'long' : words.length > 16 ? '' : 'brief')
const longest = (words: string) => Math.max(...words.split(/\s+/).map((word) => word.length))

// Its last word keeps the arrow of a row that opens something.
function Leading({ words }: { words: string }) {
  const last = words.search(/\S+$/)
  return <>{words.slice(0, last)}<span class="leads">{words.slice(last)}<Icon name="later" size={15} width={2.6} /></span></>
}

export function Said({ lines: { big, small, more }, sheet }: { lines: Partial<Lines>; sheet?: string | undefined }) {
  if (!big) return <div class="spoken" />
  const words = <><b key={big} class={size(big)} style={{ '--letters': longest(big) }}><span>{big}</span></b>{small && <small>{sheet && !more ? <Leading words={small} /> : small}</small>}{more && <u>{more}</u>}</>
  return <div class="spoken" role="status">{sheet ? <button onClick={() => open(sheet)}>{words}</button> : <p>{words}</p>}</div>
}

// Where your heart is by now. A tap leads to its words.
export function OnItsWay({ sent, to }: { sent: Sent; to: string }) {
  const { entry, save } = clover.entries.value.get(sent.id) ?? {}
  return <Said lines={sentWords({ ...sent, night: night.value }, save, to, entry?.kind === 'heart' ? entry.d.text : '')} sheet={sent.id && `heart/${sent.id}`} />
}

// A field that's as high as what's in it, also where the browser can't do that by itself
export function Growing({ value, ...more }: TextareaHTMLAttributes & { value: string }) {
  const box = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = box.current!
    if (CSS.supports('field-sizing: content')) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])
  return <textarea ref={box} rows={1} value={value} {...more} />
}

interface WriteProps {
  name: string // For whoever can't see where they're writing
  hint: string
  value: string
  most: number
  small?: string | undefined
  onType: (words: string) => void
  onDone?: (() => void) | undefined // Return was pressed, the words were left, or their sheet closed.
}
export function Write({ name, hint, value, most, small, onType, onDone }: WriteProps) {
  const id = useId()
  const latest = useRef(onDone)
  latest.current = onDone
  useLayoutEffect(() => () => latest.current?.(), [])
  return (
    <div class="spoken">
      <label class="unseen" for={id}>{name}</label>
      <Growing
        id={id} class={size(value || hint)} value={value} maxLength={most} placeholder={hint} enterkeyhint="done"
        onInput={(e) => onType(e.currentTarget.value.replace(/\n/g, ' '))} onBlur={onDone}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          e.currentTarget.blur()
        }}
      />
      {small !== undefined && <small role="status">{small}</small>}
    </div>
  )
}
