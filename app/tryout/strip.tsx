// A stretch of time as a strip: bars for sleep, and marks for feeds and diapers.
import { clamp } from '../src/look/day.ts'
import type { Log } from './family.ts'
import { endOf } from './state.ts'

interface Stretch {
  day: Log
  from: number
  to: number
  until: number // nothing is known after this
  mark?: number | undefined
}

export function Strip({ day, from, to, until, mark }: Stretch) {
  const at = (t: number) => clamp((t - from) / (to - from)) * 100
  const place = (a: number, b = a) => ({ left: `${at(a).toFixed(2)}%`, width: `${(at(Math.min(b, until)) - at(a)).toFixed(2)}%` })
  const inside = (a: number, b = a) => b >= from && a <= Math.min(to, until)
  return (
    <div class="strip" aria-hidden="true">
      <i class="track" style={place(from, to)} />
      {day.sleeps.filter((one) => inside(one.from, one.to)).map((one) => <i key={one.id} class="slept" style={place(one.from, one.to)} />)}
      {day.feeds.filter((one) => inside(one.t)).map((one) => <i key={one.id} class={`fed ${one.who}`} style={place(one.t, endOf(one))} />)}
      {day.diapers.filter((one) => inside(one.t)).map((one) => <i key={one.id} class="changed" style={place(one.t)} />)}
      {mark !== undefined && <i class="mark" style={place(mark)} />}
    </div>
  )
}
