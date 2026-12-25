// How the air was, in numbers: each hour of the last day, each day of the week, or every four weeks of the year. The same as a
// graph is one tap away.
import { useEffect, useState } from 'preact/hooks'
import { clover, local, now } from '../../state.ts'
import { Card, Choice } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { asGraph, asList, figure, listTitle, measures, measureWords, noHistory, noReading, onAverage, ranges, rangeWords, stretchSay, type Range } from '../../words/room.ts'
import { Air } from './air.tsx'
import { ask, failed, pasts } from './history.ts'
import { firstDay, range, reached, reading } from './reading.ts'
import { DAY, partsOf } from './sums.ts'

const stretches: Record<Range, readonly [long: number, count: number]> = { day: [3600, 24], week: [DAY, 7], year: [28 * DAY, 13] }

function Numbers() {
  const which = range.value
  const past = pasts.value[which]
  const [long, count] = stretches[which]
  const off = clover.zone.value.offsetAt(now.value)
  const whole = Math.min(long, DAY)
  const end = (Math.floor((now.value + off) / whole) + 1) * whole - off
  const start = end - count * long
  const rows = past ? measures.map((one) => partsOf(past[one], past, start, end, count)) : []
  const first = Math.max(0, rows[0]?.findIndex((one) => one) ?? 0) // There's nothing from before Clover was there.
  return (
    <table>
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
  )
}

export function AirPage({ id }: { id: string }) {
  const [drawn, setDrawn] = useState(id === 'graph')
  const minute = Math.floor(now.value / 60)
  useEffect(() => () => { range.value = 'day'; reading.value = undefined }, [])
  useEffect(() => { if (reached.value) void ask(range.value) }, [reached.value, minute, range.value])
  const gone = !pasts.value[range.value] && (failed.value || !reached.value)
  return (
    <Sheet page title={listTitle(range.value, local.value, firstDay.value)} kind="airlist">
      <Choice
        options={ranges.map((value) => ({ value, name: rangeWords[value] }))} value={range.value}
        onChange={(value) => { reading.value = undefined; range.value = value }}
      />
      {!gone && <button class="quiet" onClick={() => setDrawn(!drawn)}>{drawn ? asList : asGraph}</button>}
      <Card>{gone ? <p>{noHistory(reached.value)}</p> : drawn ? <Air /> : <Numbers />}</Card>
    </Sheet>
  )
}
