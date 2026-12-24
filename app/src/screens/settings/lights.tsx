// Quiet hours, and what the flowers do by themselves
import { useState } from 'preact/hooks'
import { civil } from '../../core/index.ts'
import { breastfeeds, clover, family, flowers, keep, local, now, quiet, recall } from '../../state.ts'
import { Toggle } from '../../ui/kit.tsx'
import { rest } from '../../ui/press.ts'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Strip } from '../../ui/strip.tsx'
import { glowWhy } from '../../words/join.ts'
import { itself, lights as words, needsClover, pages, quietWhy } from '../../words/settings.ts'
import { lampSay } from '../../words/room.ts'
import { hourSay } from '../../words/time.ts'
import { allAsSeen } from '../room/light.ts'
import { reached } from '../room/reading.ts'
import { set, settings, share } from './keep.ts'
import { Blank, Kept, Line } from './line.tsx'
import { afterNoon, clockOf, minutesOf, quietIn } from './sums.ts'

const usual = { quietStartMinute: 19 * 60, quietEndMinute: 7 * 60 }

// A day from noon to noon, so the night is in the middle. The mark is now.
function Night({ from, to }: { from: number; to: number }) {
  const { hour, minute } = civil(now.value, local.value.zone)
  const sleeps = quietIn(from, to).map(([from, to]) => ({ id: String(from), from, to }))
  const at = afterNoon(hour * 60 + minute)
  return <div class="nightly"><Strip day={{ feeds: [], diapers: [], sleeps }} from={0} to={24} until={24} mark={at} /><small style={{ '--at': at / 24 }}>{words.mark}</small></div>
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

export function Lights() {
  const { quietStartMinute: from, quietEndMinute: to, nightLight, nightLightLevel = 16, feedingGlow } = { ...quiet.value, ...settings.value }
  const say = (at: string) => (at ? hourSay(minutesOf(at), local.value) : '')
  const hours = (name: string, value: number, onPick: (minutes: number) => void) => (
    <Blank name={name} type="time" value={clockOf(value)} say={say} onPick={(at) => { if (at) onPick(minutesOf(at)) }} />
  )
  const starts = (at: number) => void set('quiet', { quietStartMinute: at })
  const ends = (at: number) => void set('quiet', { quietEndMinute: at })
  const heard = clover.state.value.now
  return (
    <Sheet title={flowers.value.length ? pages.lights : pages.quiet} kind="settings">
      <p class="aside">{reached.value ? itself : needsClover}</p>
      <fieldset class="needs" disabled={!reached.value}>
        <p class="say">{flowers.value.length > 0 && <small>{words.hours}</small>} {from === to ? words.none : <>{words.from} {hours(words.from, from, starts)} {words.to} {hours(words.to, to, ends)}</>}</p>
        {from !== to && <Night from={from} to={to} />}
        {from !== to && <p class="aside">{quietWhy(flowers.value.length > 0, heard?.room?.lux.quality === 'good')}</p>}
        <Kept of="quiet" />
        <button class="quiet" onClick={(e) => { rest(e.currentTarget); if (from !== to) keep('clover.quietHours', { quietStartMinute: from, quietEndMinute: to }); void set('quiet', from === to ? recall<typeof usual>('clover.quietHours') ?? usual : { quietEndMinute: from }) }}>{from === to ? words.on : words.off}</button>
        {flowers.value.length > 0 && (
          <section>
            {from !== to && <Toggle name={words.night} note={words.nightWhy} on={nightLight === 'on'} onChange={(on) => void set('night', { nightLight: on ? 'on' : 'off' })} />}
            {from !== to && nightLight === 'on' && <Level value={nightLightLevel} />}
            <Kept of="night" />
            {(breastfeeds.value || feedingGlow === 'on') && <Toggle name={words.glow} note={glowWhy} on={feedingGlow === 'on'} onChange={(on) => void set('glow', { feedingGlow: on ? 'on' : 'off' })} />}
            <Kept of="glow" />
            {heard?.lights && reached.value && <Line name={words.now} note={words.nowWhy} onClick={() => open('lights')}>{lampSay(allAsSeen(heard.lights.flowers))}</Line>}
          </section>
        )}
      </fieldset>
      <section>
        <button class="quiet" onClick={(e) => { rest(e.currentTarget); void share('flowers', 'family', { flowers: !family.value.flowers }) }}>{family.value.flowers ? words.without : words.with}</button>
        <p class="aside">{family.value.flowers ? words.withoutWhy : words.withWhy}</p>
        <Kept of="flowers" />
      </section>
    </Sheet>
  )
}
