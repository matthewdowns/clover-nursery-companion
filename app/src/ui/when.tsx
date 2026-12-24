// When something was: a few chips, or digits. "215" is 2:15, whichever one was last.
import { useEffect, useRef, useState } from 'preact/hooks'
import { civil, typedTime, utcOf } from '../core/index.ts'
import { still } from '../look/canvas.ts'
import { local, now } from '../state.ts'
import { ago, begun, clockPiece, clockTime, longDate, saysNothing, since } from '../words/time.ts'
import { controls } from '../words/controls.ts'
import { Icon } from './icons.tsx'
import { Pad, useTyped } from './pad.tsx'

const chips = [[0, 'Now'], [10, '10 min ago'], [30, '30 min ago'], [60, '1 h ago']] as const

interface Props {
  at: number
  onChange: (at: number) => void
  most?: number // It can't be later than this. Usually that's now.
  title?: string
}

export function When({ at, onChange, most = now.value, title = controls.when }: Props) {
  const [typing, setTyping] = useState(false)
  const [typed, press, setTyped] = useTyped(/^\d{0,4}$/)
  const { zone } = local.value
  const box = useRef<HTMLFieldSetElement>(null)
  useEffect(() => { if (typing) box.current!.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }) }, [typing]) // With all of its keys

  // The same time on the wall, some days or half a day away. One that's still to come goes to the day before.
  const moved = (days: number, half = 0) => {
    const { year, month, day, hour, minute } = civil(at, zone)
    const to = utcOf(zone, year, month, day + days, (((hour + half) % 24) * 60 + minute) * 60)
    return half && to > most ? utcOf(zone, year, month, day + days - 1, (((hour + half) % 24) * 60 + minute) * 60) : to
  }
  const type = (key: string) => {
    press(key)
    const next = key === 'erase' ? typed.slice(0, -1) : typed.length < 4 ? typed + key : typed
    const found = saysNothing(next, local.value.twelve) ? null : typedTime(next, most, zone)
    if (found !== null) onChange(found)
  }
  const { n, unit } = clockPiece(at, local.value)
  const minutes = since(at, now.value)
  const chosen = typing ? undefined : chips.find(([back]) => Math.abs(now.value - back * 60 - at) < 45)?.[0]
  const shown = typed.length > 2 ? `${typed.slice(0, -2)}:${typed.slice(-2)}` : typed
  const part = typing && (begun(typed) || (!!typed && typedTime(typed, most, zone) === null))

  return (
    <fieldset class="when" ref={box}>
      <legend>{title}</legend>
      <p class="time" aria-live="polite">
        <span class="typed">{part ? shown : n}{unit && !part && (typing ? <button class="half" aria-label={unit === 'am' ? controls.toPm : controls.toAm} onClick={() => onChange(moved(0, 12))}>{unit}<Icon name="switch" size={16} width={2.2} /></button> : <small>{unit}</small>)}</span>
        <span class="aside">{part && `${clockTime(at, local.value)}, `}{minutes === undefined ? longDate(at, local.value) : ago(minutes)}</span>
      </p>
      <div class="chips">
        {chips.map(([back, name]) => (
          <button key={back} aria-pressed={chosen === back} onClick={() => { setTyping(false); onChange(Math.min(most, now.value - back * 60)) }}>{name}</button>
        ))}
        <button aria-pressed={typing} onClick={() => { setTyping(!typing); setTyped('') }}>{controls.typeTime}</button>
      </div>
      {typing && (
        <>
          <div class="turns">
            <button aria-label={controls.dayBefore} onClick={() => onChange(moved(-1))}><Icon name="earlier" /></button>
            <span>{longDate(at, local.value)}</span>
            <button aria-label={controls.dayAfter} disabled={moved(1) > most} onClick={() => onChange(moved(1))}><Icon name="later" /></button>
          </div>
          <Pad press={type} />
        </>
      )}
    </fieldset>
  )
}
