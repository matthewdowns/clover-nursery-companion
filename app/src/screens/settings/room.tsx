// What the room sensor and the lights go by: the family's temperatures, quiet hours, what the lights do by themselves, and
// what puts the sensor right
import { useState } from 'preact/hooks'
import { breastfeeds, clover, family, flowers, keep, local, quiet, recall } from '../../state.ts'
import { Card, Toggle } from '../../ui/kit.tsx'
import { rest } from '../../ui/press.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { glowWhy } from '../../words/join.ts'
import { besideSay, lights as words, needsClover, odd, pages, quietWhy, sensor } from '../../words/settings.ts'
import { hourSay } from '../../words/time.ts'
import { air, airless, reached } from '../room/reading.ts'
import { last, set, settings, share } from './keep.ts'
import { Blank, Digits, Kept } from './line.tsx'
import { clockOf, inC, inF, inFeet, inMeters, minutesOf, offsetFor } from './sums.ts'

function Limits() {
  const { temperature } = local.value.units
  const isF = temperature === 'F'
  const like = (...both: number[]) => {
    const room = both.sort((a, b) => a - b)
    if (room[0]! < 5 || room[1]! > 40) last.value = { line: 'likes', wrong: odd }
    else void share('likes', 'family', { room })
  }
  const [low, hot] = family.value.room
  const one = (name: string, is: number, other: number) => <Digits name={name} unit={`°${temperature}`} value={isF ? inF(is) : is} point={!isF} onSave={(typed) => like(isF ? inC(typed) : typed, other)} />
  return (
    <Card title={sensor.likes}>
      {one(sensor.coolest, low, hot)}
      {one(sensor.warmest, hot, low)}
      <p class="note">{sensor.likesWhy}</p>
      <Kept of="likes" />
    </Card>
  )
}

const usual = { quietStartMinute: 19 * 60, quietEndMinute: 7 * 60 }
function Quiet() {
  const { quietStartMinute: from, quietEndMinute: to } = { ...quiet.value, ...settings.value }
  const turn = (on: boolean) => {
    if (!on) keep('clover.quietHours', { quietStartMinute: from, quietEndMinute: to })
    void set('quiet', on ? recall<typeof usual>('clover.quietHours') ?? usual : { quietEndMinute: from })
  }
  const hours = (name: string, value: number, onPick: (minutes: number) => void) => (
    <Blank name={name} type="time" value={clockOf(value)} say={(at) => (at ? hourSay(minutesOf(at), local.value) : '')} onPick={(at) => { if (at) onPick(minutesOf(at)) }} />
  )
  return (
    <Card>
      <Toggle name={words.hours} note={quietWhy(flowers.value.length > 0, clover.state.value.now?.room?.lux.quality === 'good')} on={from !== to} onChange={turn} />
      {from !== to && hours(words.from, from, (at) => void set('quiet', { quietStartMinute: at }))}
      {from !== to && hours(words.to, to, (at) => void set('quiet', { quietEndMinute: at }))}
      <Kept of="quiet" />
    </Card>
  )
}

function Level({ value }: { value: number }) {
  const [held, setHeld] = useState<number>() // While a finger moves it
  const level = held ?? value
  const save = (is: number) => {
    setHeld(undefined)
    void set('night', { nightLightLevel: is })
  }
  return (
    <label class="level">
      {words.level} <small>{level}%</small>
      <input class="dimmer" type="range" min={10} max={100} step={2} value={level} style={{ '--far': (level - 10) / 90 }} onInput={(e) => setHeld(e.currentTarget.valueAsNumber)} onChange={(e) => save(e.currentTarget.valueAsNumber)} />
    </label>
  )
}

function ByThemselves() {
  const { quietStartMinute: from, quietEndMinute: to, nightLight, nightLightLevel = 16, feedingGlow } = { ...quiet.value, ...settings.value }
  const glows = breastfeeds.value || feedingGlow === 'on'
  if (from === to && !glows) return null
  return (
    <Card>
      {from !== to && <Toggle name={words.night} note={words.nightWhy} on={nightLight === 'on'} onChange={(on) => void set('night', { nightLight: on ? 'on' : 'off' })} />}
      {from !== to && nightLight === 'on' && <Level value={nightLightLevel} />}
      <Kept of="night" />
      {glows && <Toggle name={words.glow} note={glowWhy} on={feedingGlow === 'on'} onChange={(on) => void set('glow', { feedingGlow: on ? 'on' : 'off' })} />}
      <Kept of="glow" />
    </Card>
  )
}

// Clover's thermometer hangs close to warm electronics, so another one may know better.
function Beside({ says, offset }: { says: number; offset: number }) {
  const { units } = local.value
  const goBy = (typed: number) => {
    const is = offsetFor(offset, says, units.temperature === 'F' ? (typed - 32) / 1.8 : typed)
    if (Math.abs(is) > 10) last.value = { line: 'beside', wrong: odd }
    else void set('beside', { temperatureOffsetC: is })
  }
  return (
    <Card>
      <Digits name={sensor.other} unit={`°${units.temperature}`} point onSave={goBy} />
      <p class="note">{besideSay(says, offset, local.value)}</p>
      <Kept of="beside" />
      {offset !== 0 && <button class="quiet" onClick={(e) => { rest(e.currentTarget); void set('beside', { temperatureOffsetC: 0 }) }}>{sensor.own}</button>}
    </Card>
  )
}

export function RoomSettings() {
  const { altitudeM = 0, temperatureOffsetC = 0 } = settings.value
  const isMetric = local.value.units.length === 'cm'
  return (
    <Sheet page title={pages.room} kind="settings">
      {!airless.value && <Limits />}
      {!reached.value && <p class="note">{needsClover}</p>}
      <fieldset class="needs" disabled={!reached.value}>
        <Quiet />
        {flowers.value.length > 0 && <ByThemselves />}
        {air.value.is === 'now' && <Beside says={clover.state.value.now!.room!.temperatureC.value!} offset={temperatureOffsetC} />}
        {!airless.value && (
          <Card>
            <Digits name={sensor.high} note={sensor.highWhy} unit={isMetric ? 'm' : 'ft'} value={isMetric ? altitudeM : inFeet(altitudeM)} onSave={(is) => void set('high', { altitudeM: isMetric ? Math.round(is) : inMeters(is) })} />
            <Kept of="high" />
          </Card>
        )}
      </fieldset>
      <Card>
        <Toggle name={words.with} note={words.withWhy} on={family.value.flowers} onChange={(on) => void share('flowers', 'family', { flowers: on })} />
        <Kept of="flowers" />
      </Card>
    </Sheet>
  )
}
