// The room's history: what Clover kept of the last day, week and year
import { signal } from '@preact/signals'
import { clover } from '../../state.ts'
import type { Range } from '../../words/room.ts'
import { DAY, mean, spanAt, type Past, type Row } from './sums.ts'

export const pasts = signal<Partial<Record<Range, Past>>>({})
export const failed = signal(false)

const measured = ['temperatureC', 'humidityPercent', 'co2Ppm', 'vocIndex'] as const
const rowsOf = (make: (one: (typeof measured)[number]) => Row) => Object.fromEntries(measured.map((one) => [one, make(one)])) as Record<(typeof measured)[number], Row>

const asking = new Set<Range>()
// Only for what isn't here yet: all of it at first, and then a minute at a time
export async function ask(range: Range) {
  if (asking.has(range)) return
  const now = clover.now()
  const { from, to } = spanAt(range, now, clover.zone.value)
  const had = pasts.peek()[range]
  const since = had && had.from + had.co2Ppm.length * had.step > from ? had.from + had.co2Ppm.length * had.step : from
  if (had && now < since + had.step) return
  asking.add(range)
  const keep = (past: Past) => { pasts.value = { ...pasts.value, [range]: past } }
  try {
    if (range === 'year') await askYear(from, to, keep)
    else {
      const part = await clover.api.roomHistory({ from: since, to: now, step: range === 'day' ? 60 : 900 })
      keep(since > from && had ? { ...had, ...rowsOf((one) => [...had[one], ...part[one]]) } : part)
    }
    failed.value = false
  } catch {
    failed.value = true
  }
  asking.delete(range)
}

// Clover only has quarters of an hour from so long ago, and gives a fortnight at a time. Each day becomes its mean, and
// the newest come first, so there's something to see at once.
async function askYear(from: number, to: number, keep: (past: Past) => void) {
  const days = Math.round((to - from) / DAY)
  let rows = rowsOf(() => Array<null>(days).fill(null))
  for (let end = days, empty = 0; end > 0 && empty < 2; end -= 14) {
    const part = await clover.api.roomHistory({ from: from + (end - 14) * DAY, to: from + end * DAY, step: 900 })
    const found = rowsOf((one) => Array.from({ length: 14 }, (_, day) => mean(part[one].slice(day * 96, (day + 1) * 96))))
    empty = found.temperatureC.some((one) => one !== null) ? 0 : empty + 1
    rows = rowsOf((one) => rows[one].toSpliced(end - 14, 14, ...found[one]))
    keep({ ...rows, from, step: DAY, part: end > 14 && empty < 2 })
  }
}
