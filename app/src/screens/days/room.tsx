// How warm and how fresh the room was on the day in view. Nothing links that to what was logged.
import { signal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { ApiError, type RoomHistory } from '../../core/index.ts'
import { clover, local, now, unmeasured } from '../../state.ts'
import { noRoom, roomRanges } from '../../words/days.ts'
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
    if (!(error instanceof ApiError)) throw error // Out of reach, there's just no line.
  }
}

export function RoomLine({ n }: { n: number }) {
  useEffect(() => {
    const timer = setTimeout(() => void ask(n), 150) // Not for each day that someone only passes
    return () => clearTimeout(timer)
  }, [n, Math.floor(now.value / step)])
  const history = readings.value.get(n)
  if (unmeasured.value || !history) return null
  const words = roomRanges(history, local.value).filter(Boolean)
  return words.length ? <>{words.map((one) => <p key={one}>{one}</p>)}</> : <p>{noRoom}</p>
}
