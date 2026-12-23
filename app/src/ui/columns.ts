// How many columns there's room for. A phone has one. A tablet keeps Today on the left with Days or the Book beside it,
// and the widest screens show the room too. `frame.css` has the same limits.
import { signal } from '@preact/signals'

export const columns = signal(1)

export function followColumns() {
  const [two, three] = [744, 1100].map((width) => window.matchMedia(`(min-width: ${width}px) and (min-height: 501px)`)) as [MediaQueryList, MediaQueryList]
  const look = () => { columns.value = three.matches ? 3 : two.matches ? 2 : 1 }
  for (const one of [two, three]) one.addEventListener('change', look)
  look()
}
