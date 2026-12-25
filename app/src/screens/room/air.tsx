// The picture of the air: three figures, and how the picked one was
import { clover, family, local } from '../../state.ts'
import { open } from '../../ui/route.ts'
import { bandSay, changeRange, endsSay, graphSay, measures, measureWords, noReading, waking } from '../../words/room.ts'
import { Graph } from './graph.tsx'
import { ends, firstDay, freshness, heard, picked, pieceOf, range, reading, whose } from './reading.ts'
import { bands } from './sums.ts'

export const Air = () => (
  <div class={`air ${reading.value === undefined ? '' : 'reading'}`}>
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
    <p class="graphname">
      <b>{graphSay(picked.value, range.value, local.value, firstDay.value)}</b> {ends.value && <span>{endsSay(picked.value, ends.value, range.value, local.value)}</span>} {bandSay(picked.value, bands(family.value.room)[picked.value], local.value, whose.value)}
      {picked.value === 'temperatureC' && clover.state.value.you?.role === 'parent' && <> <button class="word" onClick={() => open('settings/sensor')}>{changeRange}</button></>}
    </p>
    <Graph />
  </div>
)
