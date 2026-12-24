// Quiet hours, what the flowers do by themselves, and what the air sensor needs to know
import { useState } from 'preact/hooks'
import { civil } from '../../core/index.ts'
import { clover, family, flowers, local, now, quiet } from '../../state.ts'
import { Toggle } from '../../ui/kit.tsx'
import { rest } from '../../ui/press.ts'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Strip } from '../../ui/strip.tsx'
import { besideSay, lights as words, needsClover, odd, pages, quietWhy } from '../../words/settings.ts'
import { lampSay } from '../../words/room.ts'
import { hourSay } from '../../words/time.ts'
import { air, airless, reached } from '../room/reading.ts'
import { last, set, settings, share } from './keep.ts'
import { Blank, Digits, Kept, Line } from './line.tsx'
import { afterNoon, clockOf, inC, inF, inFeet, inMeters, minutesOf, offsetFor, quietIn } from './sums.ts'

const usual = { quietStartMinute: 19 * 60, quietEndMinute: 7 * 60 }

// A day from noon to noon, so the night is in the middle. The mark is now.
function Night({ from, to }: { from: number; to: number }) {
  const { hour, minute } = civil(now.value, local.value.zone)
  const sleeps = quietIn(from, to).map(([from, to]) => ({ id: String(from), from, to }))
  return <div class="nightly"><Strip day={{ feeds: [], diapers: [], sleeps }} from={0} to={24} until={24} mark={afterNoon(hour * 60 + minute)} /></div>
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

export function Lights() {
  const { quietStartMinute: from, quietEndMinute: to, nightLight, nightLightLevel = 16, feedingGlow, altitudeM = 0, temperatureOffsetC = 0 } = { ...quiet.value, ...settings.value }
  const say = (at: string) => (at ? hourSay(minutesOf(at), local.value) : '')
  const hours = (name: string, value: number, onPick: (minutes: number) => void) => (
    <Blank name={name} type="time" value={clockOf(value)} say={say} onPick={(at) => { if (at) onPick(minutesOf(at)) }} />
  )
  const starts = (at: number) => void set('quiet', { quietStartMinute: at })
  const ends = (at: number) => void set('quiet', { quietEndMinute: at })
  const heard = clover.state.value.now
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
  const high = <Digits name={words.high} value={isMetric ? altitudeM : inFeet(altitudeM)} onSave={(is) => void set('high', { altitudeM: isMetric ? Math.round(is) : inMeters(is) })} />
  const coolest = <Digits name={words.coolest} value={shown(low)} point={temperature === 'C'} onSave={(is) => like(kept(is), hot)} />
  const warmest = <Digits name={words.warmest} value={shown(hot)} point={temperature === 'C'} onSave={(is) => like(low, kept(is))} />
  return (
    <Sheet title={flowers.value.length ? pages.lights : pages.quiet} kind="settings">
      {!reached.value && <p class="aside">{needsClover}</p>}
      <fieldset class="needs" disabled={!reached.value}>
        <p class="say"><small>{words.hours}</small> {from === to ? words.none : <>{words.from} {hours(words.from, from, starts)} {words.to} {hours(words.to, to, ends)}</>}</p>
        {from !== to && <Night from={from} to={to} />}
        {from !== to && <p class="aside">{quietWhy(flowers.value.length > 0, heard?.room?.lux.quality === 'good')}</p>}
        <Kept of="quiet" />
        <button class="quiet" onClick={(e) => { rest(e.currentTarget); void set('quiet', from === to ? usual : { quietEndMinute: from }) }}>{from === to ? words.on : words.off}</button>
        {flowers.value.length > 0 && (
          <section>
            {from !== to && <Toggle name={words.night} note={words.nightWhy} on={nightLight === 'on'} onChange={(on) => void set('night', { nightLight: on ? 'on' : 'off' })} />}
            {from !== to && nightLight === 'on' && <Level value={nightLightLevel} />}
            <Kept of="night" />
            <Toggle name={words.glow} note={words.glowWhy} on={feedingGlow === 'on'} onChange={(on) => void set('glow', { feedingGlow: on ? 'on' : 'off' })} />
            <Kept of="glow" />
            {heard?.lights && reached.value && <Line name={words.now} onClick={() => open('lights')}>{lampSay(heard.lights.flowers)}</Line>}
          </section>
        )}
        {!airless.value && (
          <section>
            <p class="say"><small>{words.high}</small> <span>{high} {isMetric ? 'm' : 'ft'}</span></p>
            <p class="aside">{words.highWhy}</p>
            <Kept of="high" />
          </section>
        )}
        {air.value.is === 'now' && <Beside says={heard!.room!.temperatureC.value!} offset={temperatureOffsetC} />}
      </fieldset>
      {!airless.value && (
        <section>
          <p class="say"><small>{words.likes}</small> {coolest} {words.and} <span>{warmest} °{temperature}</span></p>
          <p class="aside">{words.likesWhy}</p>
          <Kept of="likes" />
        </section>
      )}
      <section>
        <button class="quiet" onClick={(e) => { rest(e.currentTarget); void share('flowers', 'family', { flowers: !family.value.flowers }) }}>{family.value.flowers ? words.without : words.with}</button>
        <p class="aside">{words.withoutWhy}</p>
        <Kept of="flowers" />
      </section>
    </Sheet>
  )
}
