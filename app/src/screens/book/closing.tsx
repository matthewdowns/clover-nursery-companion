// The day a month closes: its days come in one after another, and then there's one question. It happens once on each phone.
import { useState } from 'preact/hooks'
import { child, family, keep, night, recall } from '../../state.ts'
import { open } from '../../ui/route.ts'
import { book, closingLine } from '../../words/book.ts'
import { today } from '../days/model.ts'
import { insideOf, months } from './months.ts'
import type { Month } from './pages.ts'

const fresh = 14 // How many days it's still news

// The month that closed since the Book was last opened here. Asking also remembers it, so nothing brings it back.
export function justClosed(): number | undefined {
  const month = months.value.find((one) => one.over)
  const { number = 1 } = child.value ?? {}
  const name = `clover.closed${number > 1 ? `.${number}` : ''}` // Twins have a Book each.
  if (!month || night.value || family.value.paused || month.n <= (recall<number>(name) ?? 0)) return undefined
  keep(name, month.n)
  return today.value - month.to < fresh ? month.n : undefined
}

export function Asks({ month }: { month: Month }) {
  const [on, setOn] = useState(true)
  if (!on || insideOf(month).lines.length) return null
  return (
    <div class="closing">
      <p class="verse">{closingLine(month.n)}</p>
      <div class="pair-up">
        <button class="wide" onClick={() => open(`month/${month.n}/line`)}>{book.write}</button>
        <button class="wide" onClick={() => setOn(false)}>{book.notNow}</button>
      </div>
    </div>
  )
}
