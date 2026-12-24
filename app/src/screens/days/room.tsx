// How warm and how fresh the room was on the picked day, as two thin lines on the same hours. Nothing links them to
// what was logged.
import { signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useEffect } from 'preact/hooks'
import { ApiError, type RoomHistory } from '../../core/index.ts'
import { clover, local, now, unmeasured } from '../../state.ts'
import { caption, noRoom, roomRanges } from '../../words/days.ts'
import { hourOn } from './calendar.ts'
import { dayOf, today } from './model.ts'

const step = 900
const readings = signal<ReadonlyMap<number, RoomHistory>>(new Map())

async function ask(n: number) {
  const had = readings.value.get(n)
  const day = dayOf(n)
  if (had && (n !== today.value || now.value - had.from - had.co2Ppm.length * step < step * 2)) return
  try {
    const history = await clover.api.roomHistory({ from: day.from, to: Math.min(day.to, Math.floor(now.value)), step })
    readings.value = new Map(readings.value).set(n, history)
  } catch (error) {
    if (!(error instanceof ApiError)) throw error // Out of reach, there's just no lane.
  }
}

// A missing reading leaves a gap, and one between two gaps is a dot. The scale is at least `least` wide, so that small changes stay small.
function pathOf(all: readonly (number | null)[], least: number, x: (i: number) => number) {
  const known = all.filter((one) => one !== null)
  if (known.length < 2) return '' // The day's first one alone would look like dust.
  const [low, high] = [Math.min(...known), Math.max(...known)]
  const wide = Math.max(least, high - low)
  const foot = (low + high - wide) / 2
  return all.map((one, i) => (one === null ? '' : `${all[i - 1] == null ? 'M' : 'L'}${x(i).toFixed(2)} ${(19 - ((one - foot) / wide) * 18).toFixed(1)}h0`)).join('')
}

// The hours go under both lines. Their place is kept from the start, so that the list below never moves under a finger.
export function RoomLane({ n, children }: { n: number; children: ComponentChildren }) {
  useEffect(() => {
    const timer = setTimeout(() => void ask(n), 150) // Not for each day that someone only passes
    return () => clearTimeout(timer)
  }, [n, Math.floor(now.value / step)])
  const history = readings.value.get(n)
  if (unmeasured.value || (!history && clover.state.value.link === 'away')) return <>{children}</>
  const words = history ? roomRanges(history, local.value) : []
  const known = words.some(Boolean)
  const day = dayOf(n)
  const x = (i: number) => hourOn(day, history!.from + (i + 0.5) * step)
  return (
    <>
      <svg class={`room-lines ${known ? '' : 'to-come'}`} viewBox="0 0 24 40" preserveAspectRatio="none" aria-hidden="true">
        {known && <><path d={pathOf(history!.temperatureC, 5, x)} /><path d={pathOf(history!.co2Ppm, 900, x)} transform="translate(0 20)" /></>}
      </svg>
      {children}
      <p class={`room-words ${history ? '' : 'to-come'}`}>
        {known || !history ? caption : noRoom}<br />{known ? words.map((one, i) => one && <span key={i} class={i ? 'air' : ''}>{one}</span>) : '\u00a0'}
      </p>
    </>
  )
}
