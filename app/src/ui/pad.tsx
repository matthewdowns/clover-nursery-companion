// Digits, without the phone's own keyboard, which is bright at night and slow to come. A real keyboard works too.
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { controls } from '../words/controls.ts'
import { Icon } from './icons.tsx'

const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

// What was typed, as long as `fits` takes it
export function useTyped(fits: RegExp, first = '') {
  const [typed, setTyped] = useState(first)
  const press = (key: string) => setTyped((was) => {
    if (key === 'erase') return was.slice(0, -1)
    const next = key === '.' && !was ? '0.' : was === '0' && key !== '.' ? key : was + key
    return fits.test(next) ? next : was
  })
  return [typed, press, setTyped] as const
}

// Amounts that need no digits
export const Quick = ({ name, children }: { name: string; children: ComponentChildren }) => <fieldset class="quick"><legend>{name}</legend><div class="chips">{children}</div></fieldset>

export function Pad({ press, point = false }: { press: (key: string) => void; point?: boolean }) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const key = e.key === 'Backspace' ? 'erase' : e.key === ',' ? '.' : e.key
      if (e.ctrlKey || e.metaKey || !/^(\d|\.|erase)$/.test(key) || (e.target as Element).closest('input:not([type=radio], [type=checkbox]), textarea')) return
      e.preventDefault()
      press(key)
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [press])
  // A key counts as the thumb lands. Two thumbs that overlap would lose their clicks. A screen reader or a keyboard only clicks.
  const landed = useRef({ key: '', at: 0 })
  const on = (key: string) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button) return
      landed.current = { key, at: performance.now() }
      press(key)
    },
    onClick: () => {
      const { key: was, at } = landed.current
      landed.current = { key: '', at: 0 }
      if (was !== key || performance.now() - at > 1000) press(key)
    },
  })
  return (
    <div class="digits-pad">
      {digits.map((one) => <button key={one} {...on(one)}>{one}</button>)}
      {point ? <button {...on('.')} aria-label={controls.point}>.</button> : <span />}
      <button {...on('0')}>0</button>
      <button class="erase" aria-label={controls.erase} {...on('erase')}><Icon name="erase" size={28} /></button>
    </div>
  )
}
