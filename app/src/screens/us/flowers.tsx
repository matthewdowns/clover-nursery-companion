// Everyone's own flower, beside what they added
import { useId } from 'preact/hooks'
import type { Person } from '../../core/index.ts'
import { petals } from '../../ui/icons.tsx'

export function Blossom({ of: { colour, shape } }: { of: Pick<Person, 'colour' | 'shape'> }) {
  const id = useId()
  const { count, d } = petals[shape]
  return (
    <svg class="blossom" data-flower={colour} viewBox="-16 -16 32 32" aria-hidden="true">
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="15.7"><stop offset=".2" /><stop offset=".58" /><stop offset="1" /></radialGradient>
      {Array.from({ length: count }, (_, i) => <path key={i} d={d} fill={`url(#${id})`} style={{ '--i': i, '--turn': `${(360 * i) / count}deg` }} />)}
      <circle class="eye" />
    </svg>
  )
}
