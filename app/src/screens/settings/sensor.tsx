// What the room sensor needs to know, and the temperatures that the family wants
import { clover, family, local } from '../../state.ts'
import { rest } from '../../ui/press.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { besideSay, itself, needsClover, odd, pages, sensor as words } from '../../words/settings.ts'
import { air, reached } from '../room/reading.ts'
import { last, set, settings, share } from './keep.ts'
import { Digits, Kept } from './line.tsx'
import { inC, inF, inFeet, inMeters, offsetFor } from './sums.ts'

// Clover's thermometer hangs close to warm electronics, so another one may know better.
function Beside({ says, offset }: { says: number; offset: number }) {
  const { units } = local.value
  const goBy = (typed: number) => {
    const is = offsetFor(offset, says, units.temperature === 'F' ? (typed - 32) / 1.8 : typed)
    if (Math.abs(is) > 10) last.value = { line: 'beside', wrong: odd }
    else void set('beside', { temperatureOffsetC: is })
  }
  return (
    <section>
      <p class="say"><small>{words.other}</small> <span><Digits name={words.other} point onSave={goBy} /> °{units.temperature}</span></p>
      <p class="aside">{besideSay(says, offset, local.value)}</p>
      {offset !== 0 && <button class="quiet" onClick={(e) => { rest(e.currentTarget); void set('beside', { temperatureOffsetC: 0 }) }}>{words.own}</button>}
      <Kept of="beside" />
    </section>
  )
}

export function Sensor() {
  const { altitudeM = 0, temperatureOffsetC = 0 } = settings.value ?? {}
  const isMetric = local.value.units.length === 'cm'
  const [low, hot] = family.value.room
  const { temperature } = local.value.units
  const shown = (celsius: number) => (temperature === 'F' ? inF(celsius) : celsius)
  const kept = (typed: number) => (temperature === 'F' ? inC(typed) : typed)
  const like = (...both: number[]) => {
    const room = both.sort((a, b) => a - b)
    if (room[0]! < 5 || room[1]! > 40) last.value = { line: 'likes', wrong: odd }
    else void share('likes', 'family', { room })
  }
  const coolest = <Digits name={words.coolest} value={shown(low)} point={temperature === 'C'} onSave={(is) => like(kept(is), hot)} />
  const warmest = <Digits name={words.warmest} value={shown(hot)} point={temperature === 'C'} onSave={(is) => like(low, kept(is))} />
  const high = <Digits name={words.high} value={isMetric ? altitudeM : inFeet(altitudeM)} onSave={(is) => void set('high', { altitudeM: isMetric ? Math.round(is) : inMeters(is) })} />
  return (
    <Sheet title={pages.sensor} kind="settings">
      <p class="aside">{itself}</p>
      <section>
        <p class="say"><small>{words.likes}</small> {coolest} {words.and} <span>{warmest} °{temperature}</span></p>
        <p class="aside">{words.likesWhy}</p>
        <Kept of="likes" />
      </section>
      {!reached.value && <p class="aside">{needsClover}</p>}
      <fieldset class="needs" disabled={!reached.value}>
        {air.value.is === 'now' && <Beside says={clover.state.value.now!.room!.temperatureC.value!} offset={temperatureOffsetC} />}
        <section>
          <p class="say"><small>{words.high}</small> <span>{high} {isMetric ? 'm' : 'ft'}</span></p>
          <p class="aside">{words.highWhy}</p>
          <Kept of="high" />
        </section>
      </fieldset>
    </Sheet>
  )
}
