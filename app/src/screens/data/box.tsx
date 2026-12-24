// Clover as it hangs on the wall. The numbers are millimetres, as in hardware/v2/enclosure.py, so what's drawn here
// is where it is on the real one. The flowers show what they show there when someone presses the button.
import type { ComponentChildren } from 'preact'
import { useId } from 'preact/hooks'
import type { FlowerName } from '../../core/index.ts'
import { children, clover, family } from '../../state.ts'
import { Flower } from '../../ui/icons.tsx'

export type Glow = 'fine' | 'off' | 'unplugged' | 'power' | 'part' | 'wifi' | 'clock' | 'hotspot'

const wave = (r: number) => {
  const [x, y] = [r * 0.44, 48 - r * 0.898]
  return `M${-x} ${y}A${r} ${r} 0 0 1 ${x} ${y}`
}
// Three waves over the top of the arch, for how well Clover hears the Wi-Fi
export const Waves = ({ lit }: { lit: number }) => <>{[57, 65, 73].map((r, i) => <path key={r} class={`wave ${i < lit ? 'heard' : ''}`} d={wave(r)} />)}</>

const leaf = 'M0 0C4.4-4.6 4.6-10.6 0-17.5-4.6-10.6-4.4-4.6 0 0Z'
const heart = 'M0 0C1.5-2.4 4.2-4.6 4.2-6.6 4.2-9.4 1-9.4 0-7.3-1-9.4-4.2-9.4-4.2-6.6-4.2-4.6-1.5-2.4 0 0Z'

// Some are built with the left one only. Until Clover has said so, it's both.
export const lamps = (): readonly FlowerName[] => {
  if (!family.value.flowers) return []
  const fitted = clover.state.value.now?.lights?.flowers
  return (['left', 'right'] as const).filter((side) => !fitted || fitted[side])
}
export const lampAt = { left: 'translate(-22.6 46.5)', right: 'translate(22.6 46.5)' } as const

const isOff = (side: FlowerName) => clover.state.value.now?.lights?.flowers[side]?.scene === 'off'
const Lamp = ({ side, light, dark }: { side: FlowerName; light: string; dark: boolean }) => (
  <g class={`glow glow-${side} ${dark || !lamps().includes(side) ? 'dark' : ''}`} transform={lampAt[side]}>
    <radialGradient id={light}><stop stop-color="currentColor" stop-opacity=".62" /><stop offset="1" stop-color="currentColor" stop-opacity="0" /></radialGradient>
    <circle r="31" fill={`url(#${light})`} />
    <g transform="translate(-15 -15)"><Flower shape={side === 'left' ? 'round' : 'pointed'} size={30} /></g>
  </g>
)

// On the planter there's room for a dozen letters: one word, or two short ones.
const nameOn = () => {
  const all = children.value.map(({ name }) => name.trim().split(/\s+/)[0]).filter(Boolean).join(' & ')
  return all.length > 12 ? '' : all
}

interface Props {
  glow?: Glow
  waves?: number // Of three. Without a number there are none.
  view?: string // The part of the wall to show
  planter?: number // How far it has slid down, and what that uncovers
  under?: ComponentChildren
  opened?: boolean // The front is off.
  named?: boolean
  children?: ComponentChildren // Drawn on top
}
// The styles move closer to whatever `glow` is about. For its power, the cable is drawn all the way to the outlet.
export function Box({ glow = 'fine', waves, view = '-60 -10 120 172', planter = 0, under, opened = false, named = true, children }: Props) {
  const id = useId()
  const plugged = glow === 'power' || glow === 'unplugged'
  return (
    <svg class={`clover-box ${opened ? 'opened' : ''}`} data-glow={glow} viewBox={view} aria-hidden="true">
      <g class="scene">
        {waves !== undefined && <Waves lit={waves} />}
        <path class="cable" d={plugged ? 'M0 150C0 167 88 167 88 110' : 'M0 111V206'} />
        {plugged && <><rect class="outlet" x="69" y="62" width="38" height="58" rx="5" /><rect class="charger" x="76" y="78" width="24" height="34" rx="5" /></>}
        {under}
        <path class="arch" d="M-48 110.4V48a48 48 0 0 1 96 0v62.4Z" />
        <g class="garden">
          {[-1, 1].map((side) => (
            <g key={side} transform={`scale(${side} 1)`}>
              <path class="stem" d="M7 110.4C8.5 90 22.6 86 22.6 60" />
              <path d={leaf} transform="translate(11.5 94.3)rotate(78)" />
              <path d={leaf} transform="translate(17.7 83.1)rotate(62)scale(.84)" />
            </g>
          ))}
          <path class="stem" d="M0 110.4V85" />
          {[0, 112, -112].map((turn) => <path key={turn} d={heart} transform={`translate(0 85)rotate(${turn})`} />)}
        </g>
        <Lamp side="left" light={`${id}l`} dark={glow === 'fine' && isOff('left')} />
        <Lamp side="right" light={`${id}r`} dark={glow === 'fine' && isOff('right')} />
        <g class="planter" transform={`translate(0 ${planter})`}>
          <path d="M-48 112h96v34a6 6 0 0 1-6 6h-84a6 6 0 0 1-6-6Z" />
          {named && <text y="136.5">{nameOn()}</text>}
        </g>
        {children}
      </g>
    </svg>
  )
}

// With nothing to say: it's empty, or nobody knows how it's doing.
export const Unlit = () => <div class="clover-wall"><Box glow="off" named={false} /></div>
