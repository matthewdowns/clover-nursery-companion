// Everyone's own flower, large: the one on the wall, lit from behind. Each look paints it in its own way, and a letter
// folds its petals.
import { useId } from 'preact/hooks'
import type { Person } from '../../core/index.ts'
import { look } from '../../state.ts'
import { petals } from '../../ui/icons.tsx'

// Where its petals meet, on the page
export function middleOf(flower: Element): [x: number, y: number] {
  const { left, top, width, height } = flower.querySelector('circle')!.getBoundingClientRect()
  return [left + width / 2, top + height / 2]
}

interface Props {
  of: Pick<Person, 'colour' | 'shape'>
  to?: boolean // A heart flies to this one.
  lit?: boolean
  closed?: boolean // Its petals are folded.
}
export function Blossom({ of: { colour, shape }, to = false, lit = false, closed = false }: Props) {
  const id = useId()
  const { count, d } = petals[shape]
  return (
    <svg
      class={['blossom', to && 'to', lit && 'lit', closed && 'closed'].filter(Boolean).join(' ')} data-flower={colour}
      viewBox="-16 -16 32 32" preserveAspectRatio={look.value === 'hills' ? 'xMidYMax' : undefined} aria-hidden="true"
    >
      <radialGradient id={`${id}s`} class="shine" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="29.5">
        <stop offset=".08" /><stop offset=".5" /><stop offset=".7" /><stop offset="1" />
      </radialGradient>
      <radialGradient id={`${id}p`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="15.7"><stop offset=".2" /><stop offset=".58" /><stop offset="1" /></radialGradient>
      <circle class="shine" r="29.5" fill={`url(#${id}s)`} />
      {Array.from({ length: count }, (_, i) => <path key={i} d={d} fill={`url(#${id}p)`} style={{ '--i': i, '--turn': `${(360 * i) / count}deg` }} />)}
      <circle class="eye" />
    </svg>
  )
}
