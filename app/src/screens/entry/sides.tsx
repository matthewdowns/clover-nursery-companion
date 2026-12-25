// Which side a feed was on, and for how long each: the same choice as when it was logged
import { useRef } from 'preact/hooks'
import type { Entry, EntrySet, Side } from '../../core/index.ts'
import { now } from '../../state.ts'
import { Choice } from '../../ui/kit.tsx'
import { sideName, sides as words } from '../../words/entry.ts'
import { form } from '../../words/log.ts'
import { long } from '../../words/time.ts'
import { Stepper } from '../log.tsx'
import { between, flipped, knobsOf, minutesOn, moved, onSide, setOf, sideToo, spanOf, tidy, type Span } from './spells.ts'

export function Sides({ entry, edit, minutes = false }: { entry: Entry<'breast'>; edit: (set: EntrySet) => void; minutes?: boolean }) {
  const span = spanOf(entry, now.value)
  const had = useRef<Span | undefined>(undefined)
  if (!span) return null
  const { sides, running } = span
  const keep = (next: Span) => edit({ d: { sides: setOf(tidy(next)).d!.sides! } })
  const both = new Set(sides.map(({ side }) => side)).size > 1
  // Its minutes on each side, for whoever taps on one side by mistake and goes back to both
  if (both) had.current = span
  if (!minutes) {
    const more = !running && sideToo(sides.length ? span : onSide(span, 'left'))
    const choose = (to: Side | 'both') => {
      if (to !== 'both') return keep(onSide(span, to))
      const again = had.current && tidy(between(had.current, span.at, span.end, running))
      if (!both) keep(again && new Set(again.sides.map(({ side }) => side)).size > 1 ? again : more as Span)
    }
    return <Choice title={form.side} options={(['left', 'right', ...(both || more ? ['both' as const] : [])] as const).map((value) => ({ value, name: form.sides[value] }))} value={both ? 'both' : sides[0]?.side} onChange={choose} />
  }
  if (!both) return null
  const all = minutesOn(span)
  const last = sides.length - 1
  // What one side gets, the one beside it gives.
  const step = (i: number, by: number) => {
    const knob = i < last ? i + 1 : i
    keep(moved(span, knob, knobsOf(span)[knob]! + (i < last ? by : -by) * 60, now.value))
  }
  return (
    <>
      <Choice title={words.first} options={(['left', 'right'] as const).map((value) => ({ value, name: form.sides[value] }))} value={sides[0]!.side} onChange={(side) => { if (side !== sides[0]!.side) keep(flipped(span)) }} />
      {sides.map((one, i) => (
        <Stepper key={i} name={sideName[one.side]} less={words.less(sideName[one.side])} more={words.more(sideName[one.side])} least={all[i]! < 2} most={all[i < last ? i + 1 : i - 1]! < 2 || (running && i === last)} onLess={() => step(i, -1)} onMore={() => step(i, 1)}>
          <output class="much"><b>{long(all[i]!)}</b></output>
        </Stepper>
      ))}
    </>
  )
}
