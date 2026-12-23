// Everyone's own flower, on the screen and on the wall. Wherever `data-flower` names a colour, `--petal` holds it.
import { useId } from 'preact/hooks'
import type { Flower, FlowerColour, FlowerShape } from '../core/index.ts'
import { Petals } from './icons.tsx'

// Red, green, blue and warm white for the lights behind the petals. [UNTESTED] They're to be tuned by eye on the wall.
export const lamps: Record<FlowerColour, Flower['colour']> = {
  marigold: [255, 74, 0, 10], peony: [255, 12, 78, 8], iris: [96, 28, 255, 6], cornflower: [0, 86, 255, 14], buttercup: [255, 150, 0, 40], sage: [0, 210, 110, 16],
}
export const amber: Flower['colour'] = [255, 120, 0, 0]

// A large one, lit from behind like the one on the wall
export function Lamp({ shape }: { shape: FlowerShape }) {
  const id = useId()
  return (
    <svg class="lamp" viewBox="-16 -16 32 32" aria-hidden="true">
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="15.6"><stop offset=".18" /><stop offset=".56" /><stop offset="1" /></radialGradient>
      <g fill={`url(#${id})`}><Petals shape={shape} /></g>
      <circle r="3.2" />
    </svg>
  )
}

// Clover's mark: one flower, half of it the round one on the wall and half the pointed one
export function Mark() {
  const id = useId()
  return (
    <svg class="clover" viewBox="-21.3 -21.3 42.6 42.6" aria-hidden="true">
      <radialGradient id={`${id}l`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="15.5"><stop offset=".2" stop-color="#fff3df" /><stop offset=".6" stop-color="#ffc48c" /><stop offset="1" stop-color="#ff9a52" /></radialGradient>
      <clipPath id={`${id}a`}><path d="M-20-20H-.45V20H-20Z" /></clipPath><clipPath id={`${id}b`}><path d="M.45-20H20V20H.45Z" /></clipPath>
      <g fill={`url(#${id}l)`}><g clip-path={`url(#${id}a)`}><Petals shape="round" /></g><g clip-path={`url(#${id}b)`}><Petals shape="pointed" /></g></g>
      <circle r="3.2" fill="#fff3df" />
    </svg>
  )
}
