// What's behind the front: every part where it sits, with a number, and the same numbers with what each part says
import { useState } from 'preact/hooks'
import { address, clover, local, now } from '../../state.ts'
import { copyWords } from '../../ui/copy.ts'
import { open } from '../../ui/route.ts'
import { cloverWords, numbersInside, partsInside, type Fact } from '../../words/clover.ts'
import { lampAt, lamps } from './box.tsx'
import type { Health, PartName } from './health.ts'

// Rows of holes on the main board
const holes = Array.from({ length: 15 }, (_, i) => `M-21.4 ${68.2 + i * 2.54}h56`).join('')
const leds = [[0, 0], [0, 8], [0, -8], [6.9, 4], [6.9, -4], [-6.9, 4], [-6.9, -4]]
// Where each number stands, in the order of `partsInside`
const places = [[0, 18.9], [-36.6, 87], [15, 95], [-33, 133], [18.4, 137], [38.3, 122], [0, 155]] as const

export const boards: [PartName, string][] = [
  ['light', 'M-45.5 74.6h17.8v25.4h-17.8Z'], ['pod', 'M-44 117h22v32h-22Z'], ['clock', 'M7.9 125.5h21v22.5h-21Z'], ['voc', 'M32.8 130.3h11v13.7h-11Z'],
]

export const Drawn = ({ bad }: { bad: PartName[] }) => (
  <g class="drawn">
    <path class="board" d="M-23.6 66h60v40h-60Z" />
    <path class="holes" d={holes} />
    <path class="wires" d="M0 86C0 60-10 48 0 28.9M-22 92C-26 92-24 88-27.7 88M-12 106C-14 114-24 110-31 117M20 106C22 114 18 116 18.4 125.5M30 106C32 116 38 116 38.3 130" />
    <path d="M-20 8.9h40v20h-40ZM-8.9 84.6H8.9v21H-8.9Z" />
    {boards.map(([name, d]) => <path key={name} class={bad.includes(name) ? 'bad' : ''} d={d} />)}
    <path class="metal" d="M-6.2 88.4H6.2v10.6H-6.2ZM-4.5 100h9v7h-9ZM-6.2 107H6.2v35H-6.2ZM-38 129h10v10h-10ZM-41 85h4.5v5h-4.5Z" />
    {(['left', 'right'] as const).map((side) => (
      <g key={side} class={`glow-${side}`} transform={lampAt[side]}>
        <circle class="jewel" r="11.5" />
        {lamps().includes(side) && leds.map(([a, b]) => <rect key={`${a} ${b}`} x={a! - 2.2} y={b! - 2.2} width="4.4" height="4.4" rx=".6" />)}
      </g>
    ))}
    {places.map(([x, y], i) => <g key={i} class="tag" transform={`translate(${x} ${y})`}><circle r="6" /><text y="3.1">{i + 1}</text></g>)}
  </g>
)

const Facts = ({ all, numbered }: { all: Fact[]; numbered?: boolean }) => (
  <dl class={`measures ${numbered ? 'numbered' : ''}`}>
    {all.map(({ name, part, value, note }) => (
      <div key={name}>
        <dt>{name}{part && <small>{part}</small>}</dt>
        <dd>{value}{note && <small>{note}</small>}</dd>
      </div>
    ))}
  </dl>
)

export function Inside({ health }: { health: Health }) {
  const [copied, setCopied] = useState<boolean>()
  const all = JSON.stringify(health, null, 1)
  return (
    <>
      <Facts all={partsInside(health, clover.state.value.now?.room, now.value, local.value, lamps().length > 0)} numbered />
      <Facts all={numbersInside(health, now.value, local.value, address)} />
      <p class="tells">{cloverWords.forHelp}</p>
      <div class="halves">
        <button class="wide" onClick={() => open('clover/update')}>{cloverWords.update}</button>
        <button class="wide" onClick={() => setCopied(copyWords(all))}>{copied ? cloverWords.copied : cloverWords.copy}</button>
      </div>
      {copied === false && <code class="copied">{all}</code>}
    </>
  )
}
