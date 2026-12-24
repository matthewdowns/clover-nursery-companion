// The air: one sentence, three figures, and the last day of whichever is picked
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { children, clover, expecting, family, local, now } from '../../state.ts'
import { Choice } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { asList, bandSay, behindSay, changeRange, endsSay, graphSay, longer, measures, measureWords, noHistory, noReading, notDetected, ranges, rangeWords, waking } from '../../words/room.ts'
import { feelForWarmth } from '../../words/health.ts'
import { Graph } from './graph.tsx'
import { ask, failed, pasts } from './history.ts'
import { airSentence, daysBehind, ends, firstDay, freshness, heard, picked, pieceOf, range, reached, reading, whose } from './reading.ts'
import { bands } from './sums.ts'

export function Air() {
  const { more, outside } = airSentence.value
  const [isLong, setLong] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (isLong) row.current!.querySelector<HTMLElement>(':checked')?.focus() }, [isLong]) // *Longer* itself is gone then.
  const minute = Math.floor(now.value / 60)
  useEffect(() => {
    picked.value = heard.value?.room?.stuffy ? 'co2Ppm' : 'temperatureC'
    return () => { range.value = 'day'; reading.value = undefined }
  }, [])
  useEffect(() => {
    if (reached.value) void ask('day').then(() => ask('week')).then(() => (range.value === 'year' ? ask('year') : undefined))
  }, [reached.value, minute, range.value])
  const check = feelForWarmth(children.value.map((one) => one.name)).lead
  const gone = !pasts.value[range.value] && (failed.value || !reached.value)
  return (
    <div class={`air ${reading.value === undefined ? '' : 'reading'}`}>
      {more && <p class="more">{more}</p>}
      {outside === 'above' && !expecting.value && <p class="more">{check}</p>}
      <fieldset class="airnow">
        {measures.map((one) => {
          const piece = pieceOf(one)
          return (
            <label key={one}>
              <input type="radio" name="measure" checked={picked.value === one} onChange={() => (picked.value = one)} />
              {piece ? <b>{piece.n}<small>{piece.unit}</small></b>
              : <b class="silent">{reading.value === undefined && heard.value?.room?.[one].quality === 'warming' ? waking : noReading}</b>}
              <span>{measureWords[one]}{one === 'co2Ppm' && freshness() && `, ${freshness()}`}</span>
            </label>
          )
        })}
      </fieldset>
      {gone ? <p class="always">{noHistory(reached.value)}</p> : (
        <>
          <p class="graphname">
            <b>{graphSay(picked.value, range.value, local.value, firstDay.value)}</b> {ends.value && <span>{endsSay(picked.value, ends.value, range.value, local.value)}</span>} {bandSay(picked.value, bands(family.value.room)[picked.value], local.value, whose.value)}
            {picked.value === 'temperatureC' && clover.state.value.you?.role === 'parent' && <> <button class="word" onClick={() => open('settings/sensor')}>{changeRange}</button></>}
            {daysBehind.value > 0 && <> <span>{behindSay(daysBehind.value)}</span></>}
          </p>
          <Graph />
        </>
      )}
      <div class="below" ref={row}>
        {!gone && <button class="quiet" onClick={() => open('air')}>{asList}</button>}
        {isLong ? (
          <Choice
            options={ranges.map((value) => ({ value, name: rangeWords[value] }))} value={range.value}
            onChange={(value) => { reading.value = undefined; range.value = value }}
          />
        ) : !gone && <button class="quiet" onClick={() => { range.value = 'week'; setLong(true) }}>{longer}</button>}
      </div>
      {outside !== 'above' && !expecting.value && <p class="always">{check}</p>}
      <p class="always">{notDetected}</p>
    </div>
  )
}
