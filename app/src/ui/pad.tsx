// Digits, without the phone's own keyboard, which is bright at night and slow to come. A real keyboard works too.
import { useEffect, useState } from 'preact/hooks'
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
  return (
    <div class="digits-pad">
      {digits.map((one) => <button key={one} onClick={() => press(one)}>{one}</button>)}
      {point ? <button onClick={() => press('.')} aria-label={controls.point}>.</button> : <span />}
      <button onClick={() => press('0')}>0</button>
      <button class="erase" aria-label={controls.erase} onClick={() => press('erase')}><Icon name="erase" size={28} /></button>
    </div>
  )
}
