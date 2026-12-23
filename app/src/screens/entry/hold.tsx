// A line with knobs to take hold of. Each knob is a slider too, for keys and screen readers.
import type { ComponentChildren, CSSProperties } from 'preact'
import { useRef, useState } from 'preact/hooks'
import { clamp } from '../../look/day.ts'

export interface Knob {
  value: number
  min: number
  max: number
  name: string
  text: string // Where it is, in words
}
type Scale = readonly [number, number]

interface Props {
  scale: Scale
  step: number
  knobs: readonly Knob[]
  onMove: (knob: number, value: number) => void // With every step on the way
  onDone: (keep: boolean) => void // Once it's let go. False if the phone took the finger for something else.
  onTap?: (value: number) => void
  whole?: Knob // What a finger moves that takes it between the knobs. Its number is the one after theirs.
  children: (place: (from: number, to?: number) => CSSProperties) => ComponentChildren
}

const reach = 34 // How far from a knob a finger still takes it, in px
const pause = 800 // How long after the last key, in ms

export function Hold({ scale, step, knobs, onMove, onDone, onTap, whole, children }: Props) {
  const box = useRef<HTMLDivElement>(null)
  // The line keeps its scale while it's held, or it would run away from the finger.
  const [held, setHeld] = useState<{ knob: number; scale: Scale; x: number; value: number; far: number }>()
  const latest = useRef(onDone)
  latest.current = onDone
  const timer = useRef(0)
  const [low, high] = held?.scale ?? scale
  const all = whole ? [...knobs, whole] : knobs
  const at = (value: number) => clamp((value - low) / (high - low)) * 100
  const place = (from: number, to = from) => ({ left: `${at(from).toFixed(3)}%`, width: `${(at(to) - at(from)).toFixed(3)}%` })

  const down = (e: PointerEvent) => {
    if (held || e.button) return
    const { left, width } = box.current!.getBoundingClientRect()
    const far = (one: Knob) => Math.abs(left + (at(one.value) / 100) * width - e.clientX)
    let knob = knobs.reduce((best, one, i) => (far(one) < far(knobs[best]!) ? i : best), 0)
    let { value } = knobs[knob]!
    if (far(knobs[knob]!) > reach) {
      const x = low + ((e.clientX - left) / width) * (high - low)
      if (knobs.length === 1) value = x // A knob on its own comes to the finger.
      else if (!whole || x < knobs[0]!.value || x > knobs.at(-1)!.value) return
      else [knob, value] = [knobs.length, whole.value]
    }
    settle()
    box.current!.setPointerCapture(e.pointerId)
    setHeld({ knob, scale: [low, high], x: e.clientX, value, far: 0 })
  }
  const move = (e: PointerEvent) => {
    if (!held) return
    const { width } = box.current!.getBoundingClientRect()
    const dx = e.clientX - held.x
    held.far = Math.max(held.far, Math.abs(dx))
    const { min, max } = all[held.knob]!
    if (held.far > 3) onMove(held.knob, clamp(held.value + (dx / width) * (high - low), min, max))
  }
  const up = (e: PointerEvent) => {
    if (!held) return
    setHeld(undefined)
    if (held.far > 3) return onDone(e.type === 'pointerup')
    const { left, width } = box.current!.getBoundingClientRect()
    onTap?.(low + ((e.clientX - left) / width) * (high - low))
  }

  // Keys come one by one, and only the last one counts.
  const settle = () => {
    if (!timer.current) return
    clearTimeout(timer.current)
    timer.current = 0
    latest.current(true)
  }
  const typed = (knob: number, value: number) => {
    onMove(knob, value)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(settle, pause)
  }

  return (
    <div class={`hold ${held ? 'held' : ''}`} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {children(place)}
      {knobs.map(({ value, min, max, name, text }, i) => (
        <div key={i} class={`knob ${held?.knob === i ? 'on' : ''}`} style={{ left: `${at(value)}%` }}>
          {/* Its steps count from the lowest value, so that one is moved to fit. */}
          <input
            type="range" aria-label={name} aria-valuetext={text} step={step} min={value - Math.floor((value - min) / step) * step} max={max} value={value}
            onInput={(e) => typed(i, e.currentTarget.valueAsNumber)} onBlur={settle}
          />
          <i />
        </div>
      ))}
    </div>
  )
}
