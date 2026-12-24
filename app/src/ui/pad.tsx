// Digits, without the phone's own keyboard, which is bright at night and slow to come. A real keyboard works too.
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { controls } from '../words/controls.ts'
import { Icon } from './icons.tsx'

const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

// What stands there after a key, as long as `fits` takes it
export function after(was: string, key: string, fits: RegExp): string {
  if (key === 'erase') return was.slice(0, -1)
  const next = key === '.' && !was ? '0.' : was === '0' && key !== '.' ? key : was + key
  return fits.test(next) ? next : was
}

export function useTyped(fits: RegExp, first = '') {
  const [typed, setTyped] = useState(first)
  const press = (key: string) => setTyped((was) => after(was, key, fits))
  return [typed, press, setTyped] as const
}

// What it was the last few times, for one tap. It makes way for the digits, once there are some.
export const Lately = ({ typed, title, children }: { typed: string; title: string; children: ComponentChildren[] }) => (children.length > 0 ? (
  <fieldset class={typed ? 'lately gone' : 'lately'}>
    <legend>{title}</legend>
    <div class="chips">{children}</div>
  </fieldset>
) : null)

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
  // A key counts as the thumb lands. Two thumbs that overlap would lose their clicks. A screen reader or a keyboard only
  // clicks. The click that ends a touch writes nothing, and it can come from another key if the page moved under the thumb.
  const touched = useRef(-Infinity)
  useEffect(() => {
    const up = () => { if (touched.current === Infinity) touched.current = performance.now() }
    const ends = ['pointerup', 'pointercancel'] as const
    for (const one of ends) window.addEventListener(one, up)
    return () => { for (const one of ends) window.removeEventListener(one, up) }
  }, [])
  const on = (key: string) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button) return
      touched.current = Infinity
      press(key)
    },
    onClick: () => { if (performance.now() - touched.current > 400) press(key) },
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
