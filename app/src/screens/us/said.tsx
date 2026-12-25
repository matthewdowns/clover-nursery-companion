// Large words that are written right where they'll stand
import type { TextareaHTMLAttributes } from 'preact'
import { useId, useLayoutEffect, useRef } from 'preact/hooks'

const size = (words: string) => (words.length > 48 ? 'longest' : words.length > 28 ? 'long' : words.length > 16 ? '' : 'brief')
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
