// A petal for each feed of the last 24 hours, spread evenly, with the newest on top. On the first days the places that are
// still free are there too, very pale, so the flower is whole from the start.
import { useRef } from 'preact/hooks'
import type { Feed } from '../../day/log.ts'

const petal = 'M0-40C.6-62 1-82 1-104C1-126 .58-136 0-136C-.58-136-1-126-1-104C-1-82-.6-62 0-40Z' // Half its width is 1.
const fewest = 8
const most = 16 // More than these can't be told apart. The oldest go.

const stops = {
  old: ['--petal-in', '--petal-out'], fresh: ['--fresh-in', '--fresh-out'],
} as const

export function Petals({ feeds, busy }: { feeds: readonly Feed[]; busy: boolean }) {
  const shown = feeds.slice(-most).reverse() // Newest first
  const n = Math.max(shown.length, fewest)
  const half = Math.min(56, 118 * Math.sin(Math.PI / n) * 1.12)
  const drawn = useRef<ReadonlySet<string>>(new Set())
  const before = drawn.current
  drawn.current = new Set(shown.map((one) => one.id))
  const at = (i: number) => ({ transform: `rotate(${(-360 * i) / n}deg)` })
  return (
    <svg class={busy ? 'busy' : undefined} viewBox="-138 -138 276 276" aria-hidden="true">
      <defs>
        {Object.entries(stops).map(([name, [from, to]]) => (
          <radialGradient key={name} id={`petal-${name}`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="138">
            <stop offset=".6" style={{ stopColor: `var(${from})` }} /><stop offset="1" style={{ stopColor: `var(${to})` }} />
          </radialGradient>
        ))}
      </defs>
      {Array.from({ length: n - shown.length }, (_, i) => i + shown.length).map((i) => (
        <g key={`free ${i}`} style={at(i)}><path class="petal free" d={petal} style={{ transform: `scale(${half}, 1)` }} /></g>
      ))}
      {shown.map((one, i) => ({ one, i })).reverse().map(({ one, i }) => (
        <g key={one.id} class="spin" style={at(i)}>
          <path class={`petal ${i ? '' : 'new'} ${before.size && !before.has(one.id) ? 'grows' : ''}`} d={petal} style={{ transform: `scale(${half}, 1)` }} />
        </g>
      ))}
    </svg>
  )
}
