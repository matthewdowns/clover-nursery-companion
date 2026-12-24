// A button to hold for two seconds, for what can't be taken back. Letting go before that does nothing.
import { useEffect, useRef, useState } from 'preact/hooks'
import { holdTo, restoreWords, startWords } from '../../words/data.ts'

const long = 2000

interface Props {
  name: string
  onStart?: () => void // When a finger comes down
  onHeld?: (held: boolean) => void
  plain: boolean // To be tapped, for somebody who can't hold it
  onPlain: (plain: boolean) => void
  onDone: () => void
}
export function Hold({ name, plain, onPlain, onStart, onHeld, onDone }: Props) {
  const [held, setHeld] = useState(false)
  const came = useRef(performance.now()) // When the button did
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
  // Two quick taps never do it, and never take it back either. What has just come is deaf at first.
  const isNew = (time: number) => performance.now() - came.current < time
  const once = () => {
    if (isNew(800)) return
    onStart?.()
    onDone()
  }
  const change = () => {
    if (plain && isNew(400)) return
    came.current = performance.now()
    onPlain(!plain)
  }
  return (
    <>
      {plain ? <button class="wide chief" key="plain" onClick={once}>{name}</button> : <button
        class={`wide chief hold-long ${held ? 'pressed' : ''}`} key="hold"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold(true) }}
        onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onBlur={() => hold(false)}
        onKeyDown={(e) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); hold(true) } }}
        onKeyUp={() => hold(false)} onContextMenu={(e) => e.preventDefault()}
      ><span>{holdTo(name)}</span></button>}
      <button class="quiet" onClick={change}>{plain ? restoreWords.notNow : startWords.cant}</button>
    </>
  )
}
