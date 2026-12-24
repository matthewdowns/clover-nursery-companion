// The picture of the air, and the marker that a finger, a mouse or a key moves along it
import { computed } from '@preact/signals'
import { useRef } from 'preact/hooks'
import { ease, Moves, still } from '../../look/canvas.ts'
import { clamp, lerp } from '../../look/day.ts'
import { clover, family, local, look, night, now, time as light } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { usePicture, type Paint } from '../../ui/picture.ts'
import { firstHeard, lastHeard, markSay, measureWords, noneYet, readingSay, type Band, type Range } from '../../words/room.ts'
import { drawAir } from './draw.ts'
import { pasts } from './history.ts'
import { air, began, picked, pieceOf, range, reading, rest, span, timeOf } from './reading.ts'
import { bands, DAY, marksIn, partsOf, scaleOf, type Row } from './sums.ts'

interface Shape {
  key: string
  curve: Row
  parts: readonly (Band | null)[]
  before: readonly Row[]
  band: Band
}
const shape = computed((): Shape => {
  const { from, to, count } = span.value
  const [past, week] = [pasts.value[range.value], pasts.value.week]
  const measure = picked.value
  const band = bands(family.value.room)[measure]
  const parts = past ? partsOf(past[measure], past, from, to, count) : []
  const [low, high] = scaleOf(measure, band, parts)
  const k = (value: number) => clamp((value - low) / (high - low))
  const curveOf = (one: typeof past, back: number, n: number) => (one ? partsOf(one[measure], one, from - back * DAY, to - back * DAY, n).map((part) => part && k(part.mean)) : [])
  return {
    key: `${range.value} ${measure} ${past?.part ?? !past}`, band: [k(band[0]), k(band[1])], parts: parts.map((part) => part && [k(part.low), k(part.high)]),
    curve: curveOf(past, 0, count * 6), before: range.value === 'day' && week ? [3, 2, 1].map((back) => curveOf(week, back, count * 4)) : [],
  }
})

// On its way from one picture to another, whatever their lengths
function between(a: Shape, b: Shape, k: number): Shape {
  const other = <T,>(row: readonly T[] | undefined, i: number, n: number) => row?.[Math.floor((i * row.length) / n)] ?? undefined
  const row = (from: Row | undefined, to: Row) => to.map((v, i) => (v === null ? v : lerp(other(from, i, to.length) ?? 0, v, k)))
  const pair = (from: Band | undefined, to: Band): Band => [lerp(from?.[0] ?? 0, to[0], k), lerp(from?.[1] ?? 0, to[1], k)]
  return {
    ...b, curve: row(a.curve, b.curve), before: b.before.map((one, i) => row(a.before[i], one)), band: pair(a.band, b.band),
    parts: b.parts.map((one, i) => one && pair(other(a.parts, i, b.parts.length) ?? undefined, one)),
  }
}

const margin = 18 // What's right of now
function paint(canvas: HTMLCanvasElement): Paint {
  const moves = new Moves()
  let [from, shown] = [shape.peek(), shape.peek()]
  let key = ''
  return (ctx, w, h, time) => {
    const next = shape.value
    if (next.key !== key) {
      from = key ? shown : { ...next, curve: [], parts: [], before: [] }
      key = next.key
      moves.go('shape', 0, 1, 420, ease.both)
    }
    const k = moves.at('shape', time, 1)
    shown = k < 1 ? between(from, next, k) : next
    const { from: start, to } = span.value
    const zone = clover.zone.value
    drawAir(ctx, look.value, {
      ...shown, w, h, wide: w - margin, top: 36, base: h - 34, at: ((reading.value ?? rest.value) - start) / (to - start), dusk: light.value !== 'day',
      reads: moves.follow('reads', reading.value === undefined ? 0 : 1, time, 180),
      paper: getComputedStyle(canvas).color,
      hours: `${range.value} ${start} ${to} ${zone.offsetAt(to)}`,
      hour: (x) => { const utc = start + x * (to - start); return range.value === 'year' ? 10 : ((((utc + zone.offsetAt(utc)) / 3600) % 24) + 24) % 24 },
    }, night.value ? (choices.value.night === 'red' ? 'red' : 'amber') : 'no')
    return moves.busy(time)
  }
}

let moving = 0
function home(wait = 0) {
  cancelAnimationFrame(moving)
  const from = reading.value
  if (from === undefined) return
  const start = performance.now() + wait
  moving = requestAnimationFrame(function step(time) {
    const k = still() ? (time >= start ? 1 : 0) : clamp((time - start) / 480)
    reading.value = k < 1 ? lerp(from, rest.value, ease.both(k)) : undefined
    if (k < 1) moving = requestAnimationFrame(step)
  })
}
function read(at: number) {
  cancelAnimationFrame(moving)
  reading.value = clamp(at, span.value.from, now.value)
}

const strides: Record<Range, readonly [step: number, leap: number]> = { day: [900, 3600], week: [3 * 3600, DAY], year: [DAY, 14 * DAY] }
export function Graph() {
  const canvas = usePicture(paint, { watch: () => [shape.value, span.value, reading.value, rest.value, look.value] })
  const from = useRef<number | undefined>(undefined)
  const { from: start, to } = span.value
  const at = (e: PointerEvent) => {
    const box = (e.currentTarget as Element).getBoundingClientRect()
    return start + ((e.clientX - box.left) / (box.width - margin)) * (to - start)
  }
  const key = (e: KeyboardEvent) => {
    const [step, leap] = strides[range.value]
    const by = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, PageDown: -leap, PageUp: leap, Home: -Infinity }[e.key]
    if (by !== undefined) read((reading.value ?? rest.value) + by)
    else if (e.key === 'End' || (e.key === 'Escape' && reading.value !== undefined)) home()
    else return
    e.preventDefault()
  }
  const k = (utc: number) => ((utc - start) / (to - start)) * 100
  const marker = reading.value ?? rest.value
  const piece = pieceOf(picked.value)
  const note = reading.value !== undefined ? timeOf(marker)
  : air.value.is === 'silent' || air.value.is === 'old' ? lastHeard(marker, now.value, local.value)
  : pasts.value[range.value]?.temperatureC.every((value) => value === null) ? noneYet : undefined
  const noted = note ? marker : began.value ?? marker
  return (
    <div class="aircurve">
      <canvas
        ref={canvas} role="slider" tabIndex={0} aria-label={measureWords[picked.value]} aria-valuemin={Math.round((start - to) / 60)} aria-valuemax={0}
        aria-valuenow={Math.round((marker - to) / 60)} aria-valuetext={readingSay(timeOf(marker), piece)}
        onPointerDown={(e) => { if (e.button) return; from.current = e.clientX; read(at(e)) }}
        onPointerMove={(e) => { if (from.current !== undefined || e.pointerType === 'mouse') read(at(e)) }}
        onPointerUp={(e) => { if (e.pointerType !== 'mouse') home(Math.abs(e.clientX - (from.current ?? 0)) < 6 ? 2800 : 0); from.current = undefined }}
        onPointerCancel={() => { from.current = undefined; home() }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') home() }}
        onKeyDown={key} onBlur={() => home()}
      />
      {(note || began.value) && (
        <p class="readat"><b style={{ left: `${k(noted)}%`, translate: `${-k(noted)}%` }}>{note ?? firstHeard(noted, range.value, local.value)}</b></p>
      )}
      <p class="axis" aria-hidden="true">
        {marksIn(span.value, range.value, clover.zone.value).filter((utc) => k(utc) > 7 && k(utc) < 93).map((utc) => (
          <span key={utc} style={{ left: `${k(utc)}%` }}>{markSay(utc, range.value, local.value)}</span>
        ))}
      </p>
    </div>
  )
}
