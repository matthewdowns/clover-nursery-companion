// The two small questions about a feed: how it went, the first time, and how much it was
import { useEffect, useState } from 'preact/hooks'
import { isFeed, readVolume, showVolume, type Units } from '../core/index.ts'
import { lastMilk } from '../day/log.ts'
import { child, clover, family, log, now } from '../state.ts'
import { Icon } from '../ui/icons.tsx'
import { shut } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { feed, setAmount } from './today/acts.ts'

const ways = [['left', 'Left side'], ['right', 'Right side'], ['bottle', 'Bottle'], ['tube', 'Tube']] as const

export const FirstFeed = () => (
  <Sheet title={`How is ${child.value?.name || 'the baby'} feeding?`}>
    <div class="ways">
      {ways.map(([how, name]) => <button class="wide" key={how} onClick={() => { void feed(how); shut() }}>{name}</button>)}
    </div>
    <p class="aside">Clover remembers it for the next one.</p>
  </Sheet>
)

// The amounts used lately, the latest first
function lately(units: Units): { ml: number; words: string }[] {
  const all = new Map<string, number>()
  for (const one of [...log.value.feeds].reverse()) {
    if (one.kind === 'breast' || one.d.ml === undefined) continue
    const { text } = showVolume(one.d.ml, units)
    if (!all.has(text)) all.set(text, one.d.ml)
    if (all.size === 4) break
  }
  return [...all].map(([words, ml]) => ({ ml, words })).sort((a, b) => a.ml - b.ml)
}

const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

// `id` is the feed it's for. Without one, Done makes a new feed.
export function Amount({ id }: { id: string }) {
  const units = clover.units.value
  const entry = id ? clover.entries.value.get(id)?.entry : undefined
  const kind = entry && isFeed(entry.kind) && entry.kind !== 'breast' ? entry.kind : family.value.feeds === 'tube' ? 'tube' : 'bottle'
  const [typed, setTyped] = useState('')
  const ounces = units.volume === 'oz'
  const last = lastMilk(log.value, kind, now.value).ml
  const hint = last === undefined ? '0' : showVolume(last, units).text
  const read = typed ? readVolume(typed, units) : undefined
  const ml = read && 'value' in read ? read.value : undefined

  const save = (amount: number) => {
    void (id ? setAmount(id, amount) : feed(kind, false, amount))
    shut()
  }
  const press = (key: string) => setTyped((was) => {
    if (key === 'erase') return was.slice(0, -1)
    if (key === '.') return !ounces || was.includes('.') ? was : `${was || '0'}.`
    const next = was === '0' ? key : was + key
    return /^\d{0,3}(\.\d{0,2})?$/.test(next) ? next : was
  })
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const key = e.key === 'Backspace' ? 'erase' : e.key === ',' ? '.' : e.key
      if (e.ctrlKey || e.metaKey || !/^(\d|\.|erase)$/.test(key)) return
      e.preventDefault()
      press(key)
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [])

  return (
    <Sheet
      title={kind === 'tube' ? 'How much in the tube?' : 'How much in the bottle?'}
      foot={<button class="wide chief" disabled={ml === undefined} onClick={() => save(ml!)}>{ml === undefined ? 'Done' : `Save ${showVolume(ml, units).text} ${units.volume}`}</button>}
    >
      <p class="typed" aria-live="polite">{typed || <span class="none">{hint}</span>} <small>{units.volume}</small></p>
      {!typed && lately(units).length > 0 && (
        <div class="chips" role="group" aria-label="Lately">
          {lately(units).map((one) => <button key={one.words} onClick={() => save(one.ml)}>{one.words} {units.volume}</button>)}
        </div>
      )}
      <div class="digits-pad">
        {digits.map((one) => <button key={one} onClick={() => press(one)}>{one}</button>)}
        {ounces ? <button onClick={() => press('.')} aria-label="Point">.</button> : <span />}
        <button onClick={() => press('0')}>0</button>
        <button class="erase" aria-label="Delete the last digit" onClick={() => press('erase')}><Icon name="erase" size={28} /></button>
      </div>
    </Sheet>
  )
}
