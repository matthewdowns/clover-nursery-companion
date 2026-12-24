// One plain graph: the family's own points, joined by a line. It's drawn as each look draws, and the Book prints it.
import type { ComponentChildren } from 'preact'
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { utcOf } from '../../core/index.ts'
import { child, local, look } from '../../state.ts'
import type { LookName } from '../../ui/choices.ts'
import { apartFrom, atHome, atVisit, bornMark, graphLabel, readPoint, sizeWords } from '../../words/care.ts'
import { shortDate } from '../../words/time.ts'
import { agesOf, scaleOf, type Measure, type Point } from './points.ts'

interface Spot extends Point {
  x: number
  y: number
}

const n = (value: number) => Math.round(value * 10) / 10
const straight = (all: readonly Spot[]) => all.map(({ x, y }, i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('')

// A line that bends, but never past the points it joins, so it says nothing that wasn't measured
function bending(all: readonly Spot[]): string {
  const slope = all.slice(1).map((one, i) => (one.y - all[i]!.y) / (one.x - all[i]!.x || 1))
  const turn = all.map((_, i) => {
    const [a, b] = [slope[i - 1], slope[i]]
    if (a === undefined || b === undefined) return a ?? b ?? 0
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  return all.map((one, i) => {
    const was = all[i - 1]
    if (!was) return `M${n(one.x)} ${n(one.y)}`
    const third = (one.x - was.x) / 3
    return `C${n(was.x + third)} ${n(was.y + turn[i - 1]! * third)} ${n(one.x - third)} ${n(one.y - turn[i]! * third)} ${n(one.x)} ${n(one.y)}`
  }).join('')
}

const petals = Array.from({ length: 6 }, (_, i) => <ellipse key={i} rx="3.1" ry="4.6" cy="-6.2" transform={`rotate(${i * 60})`} />)

// A weight from a visit is a full sign, and one from home an open one.
interface Drawing {
  path: (all: readonly Spot[]) => string
  mark: (home: boolean) => ComponentChildren // About 12 across
}
const drawings: Record<LookName, Drawing> = {
  hills: { path: bending, mark: () => <circle r="5.5" /> },
  bloom: { path: bending, mark: (home) => <>{petals}<circle class="eye" r={home ? 0 : 3} /></> },
  blocks: { path: straight, mark: () => <rect x="-5.5" y="-5.5" width="11" height="11" /> },
}

export function Mark({ home, size = 18 }: { home: boolean; size?: number }) {
  return <svg class="graph-mark" width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true"><g class={home ? 'open' : 'full'}>{drawings[look.value].mark(home)}</g></svg>
}

interface Props {
  points: readonly Point[]
  measure: Measure
  chosen?: string | undefined // The ID of a point
  onChoose?: (id: string) => void
  width?: number // On paper. On a screen it takes the room there is.
}

export function Graph({ points, measure, chosen, onChoose, width: given }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const id = useId()
  const [room, setRoom] = useState({ width: given ?? 340, em: 14 })
  useLayoutEffect(() => {
    const el = box.current!
    const fit = () => {
      const [width, em] = [given ?? el.clientWidth, parseFloat(getComputedStyle(el).fontSize)]
      if (width) setRoom((was) => (was.width === width && was.em === em ? was : { width, em }))
    }
    fit()
    const sized = new ResizeObserver(fit)
    sized.observe(el)
    return () => sized.disconnect()
  }, [given])

  const { width, em } = room
  const { units, zone } = local.value
  const drawing = drawings[look.value]
  const scale = scaleOf(points, measure, units)
  const height = Math.round(Math.min(300, Math.max(210, width * 0.62)) + em * 1.5)
  const [top, ground] = [em * 1.1, height - em * 2.5]
  const [left, right] = [em * 3.9, width - em * 1.5]
  const [from, to] = [points[0]!.at, points.at(-1)!.at]
  const across = (at: number) => left + ((at - from) / (to - from || 1)) * (right - left)
  const up = (value: number) => ground - ((value - scale.low) / (scale.high - scale.low)) * (ground - top)

  const spots: Spot[] = points.map((one) => ({ ...one, x: across(one.at), y: up(one.value) }))
  const lines = [spots.filter((one) => !one.home), spots.filter((one) => one.home)] as const
  const land = lines[0].length > 1 ? lines[0] : lines[1]
  const picked = spots.find((one) => one.id === chosen) ?? spots.at(-1)!
  const size = Math.min(1, Math.max(0.42, (right - left) / spots.length / 20))

  // The ages below, as long as each has room
  const { born } = child.value ?? {}
  const [year = 0, month = 0, day = 0] = born?.split('-').map(Number) ?? []
  const atBirth = !!born && Math.abs(from - utcOf(zone, year, month, day, 43200)) < 86400
  const ages = born ? agesOf(born, from, to, zone, Math.max(2, Math.floor((right - left) / (em * 5)))) : [{ at: from, text: shortDate(from, local.value) }, { at: to, text: shortDate(to, local.value) }]
  let taken = atBirth ? left + em * 2.4 : 0
  const below = ages.map((one) => ({ ...one, x: Math.min(across(one.at), width - em * 0.8 - one.text.length * em * 0.27) })).filter((one) => {
    const half = one.text.length * em * 0.27
    if (one.x - half < taken) return false
    taken = one.x + half + em * 0.6
    return true
  })

  const choose = (e: PointerEvent) => {
    if (e.type === 'pointermove' && !e.buttons) return
    const x = e.clientX - box.current!.getBoundingClientRect().left
    const near = spots.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a))
    if (near.id !== picked.id) onChoose?.(near.id)
  }

  return (
    <div class="graph" ref={box} style={given ? { width: given } : undefined} onPointerDown={onChoose && choose} onPointerMove={onChoose && choose}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={graphLabel(measure, points, local.value)}>
        <defs>
          <linearGradient id={`${id}land`} x1="0" y1="0" x2="0" y2="1"><stop class="land-top" offset="0" /><stop class="land-foot" offset="1" /></linearGradient>
          <linearGradient id={`${id}edge`}><stop offset=".84" stop-color="#fff" /><stop class="land-edge" offset="1" stop-color="#fff" /></linearGradient>
          <mask id={`${id}fade`} maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill={`url(#${id}edge)`} /></mask>
        </defs>
        {land.length > 1 && <path class="land" fill={`url(#${id}land)`} mask={`url(#${id}fade)`} d={`${drawing.path(land)}L${n(land.at(-1)!.x)} ${n(ground)}L${n(land[0]!.x)} ${n(ground)}Z`} />}
        <g class="lines">
          {scale.marks.map(({ value, text }) => (
            <g key={text} transform={`translate(0 ${n(up(value))})`}><path d={`M${n(left)} 0H${width}`} /><text x={em} y={em * 0.35}>{text}</text></g>
          ))}
        </g>
        <path class="now" d={`M${n(picked.x)} ${n(picked.y)}V${n(ground)}`} />
        {lines.map((all, i) => all.length > 1 && <path key={i} class={i ? 'line home' : 'line'} pathLength="1" d={drawing.path(all)} />)}
        <g class="ages">
          {atBirth && <text x={left} y={height - em * 0.9}>{bornMark}</text>}
          {below.map((one) => <text key={one.text} x={n(one.x)} y={height - em * 0.9}>{one.text}</text>)}
        </g>
        {spots.map((one) => (
          <g key={one.id} transform={`translate(${n(one.x)} ${n(one.y)}) scale(${one === picked ? 1.35 : n(size)})`}>
            <g class={`${one.home ? 'open' : 'full'} ${one === picked ? 'picked' : ''}`} style={{ animationDelay: `${Math.round(((one.x - left) / (right - left || 1)) * 700)}ms` }}><g class="ring">{drawing.mark(one.home)}</g>{drawing.mark(one.home)}</g>
          </g>
        ))}
      </svg>
      {onChoose && spots.length > 1 && (
        <input
          type="range" min={0} max={spots.length - 1} value={spots.indexOf(picked)} aria-label={sizeWords[measure]} aria-valuetext={readPoint(picked, measure, child.value, local.value)}
          onInput={(e) => onChoose(spots[Number(e.currentTarget.value)]!.id)}
        />
      )}
    </div>
  )
}

// Which sign is which, once there are both
export function Signs({ measure, points }: { measure: Measure; points: readonly Point[] }) {
  const visits = points.filter((one) => !one.home).length
  const homes = points.length - visits
  if (!visits || !homes) return null
  return (
    <p class="signs">
      <span><Mark home={false} />{atVisit}</span><span><Mark home />{atHome}</span>
      {points.length > 2 && <small>{apartFrom(measure, visits, homes)}</small>}
    </p>
  )
}
