// The same air as a list: each hour of the last day, each day of the week, or every four weeks of the year
import { useEffect } from 'preact/hooks'
import { clover, local, now } from '../../state.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { figure, listTitle, measures, measureWords, noReading, onAverage, stretchSay, type Range } from '../../words/room.ts'
import { ask, pasts } from './history.ts'
import { firstDay, range } from './reading.ts'
import { DAY, partsOf } from './sums.ts'

const stretches: Record<Range, readonly [long: number, count: number]> = { day: [3600, 24], week: [DAY, 7], year: [28 * DAY, 13] }

export function AirList() {
  const which = range.value
  useEffect(() => void ask(which), [which])
  const past = pasts.value[which]
  const [long, count] = stretches[which]
  const off = clover.zone.value.offsetAt(now.value)
  const whole = Math.min(long, DAY)
  const end = (Math.floor((now.value + off) / whole) + 1) * whole - off
  const start = end - count * long
  const rows = past ? measures.map((one) => partsOf(past[one], past, start, end, count)) : []
  const first = Math.max(0, rows[0]?.findIndex((one) => one) ?? 0) // There's nothing from before Clover was there.
  const title = listTitle(which, local.value, firstDay.value)
  return (
    <Sheet title={title} kind="airlist">
      <table aria-label={title}>
        <thead>
          <tr><th scope="col">{onAverage[which]}</th>{measures.map((one) => <th key={one} scope="col">{measureWords[one].replace('erat', 'er\u00adat')}</th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: rows.length ? count - first : 0 }, (_, i) => count - 1 - i).map((i) => {
            const from = start + i * long
            const known = rows[0]![i]
            return (
              <tr key={from}>
                <th scope="row">{stretchSay(from, from + long, which, local.value)}</th>
                {known ? measures.map((one, j) => {
                  const part = rows[j]![i]
                  if (!part) return <td key={one}>–</td>
                  const { n, unit } = figure(one, part.mean, local.value)
                  return <td key={one}>{n}<small> {unit}</small></td>
                }) : <td colSpan={3} class="silent">{noReading}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </Sheet>
  )
}
