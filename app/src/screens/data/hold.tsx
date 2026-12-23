// A button to hold for two seconds, for what can't be taken back. Letting go before that does nothing.
import { useEffect, useRef, useState } from 'preact/hooks'
import { holdTo, startWords } from '../../words/data.ts'

const long = 2000

interface Props {
  name: string
  onStart?: () => void // When a finger comes down
  onHeld?: (held: boolean) => void
  onDone: () => void
}
export function Hold({ name, onStart, onHeld, onDone }: Props) {
  const [held, setHeld] = useState(false)
  const [plain, setPlain] = useState(false) // For somebody who can't hold it
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const hold = (on: boolean) => {
    clearTimeout(timer.current)
    if (on === held) return
    setHeld(on)
    onHeld?.(on)
    if (!on) return
    onStart?.()
    timer.current = setTimeout(onDone, long)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  if (plain) return <button class="wide chief" onClick={() => { onStart?.(); onDone() }}>{name}</button>
  return (
    <>
      <button
        class={`wide chief hold-long ${held ? 'pressed' : ''}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(true) }}
        onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onBlur={() => hold(false)}
        onKeyDown={(e) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); hold(true) } }}
        onKeyUp={() => hold(false)} onContextMenu={(e) => e.preventDefault()}
      ><span>{holdTo(name)}</span></button>
      <button class="quiet" onClick={() => setPlain(true)}>{startWords.cant}</button>
    </>
  )
}
