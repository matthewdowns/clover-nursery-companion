// The lights on one card: on or off, how bright, and when they go off. What few need is under "Color and more".
import { computed, signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import type { Flower } from '../../core/index.ts'
import { clamp } from '../../look/day.ts'
import { isQuiet } from '../../day/night.ts'
import { clover, flowers, local, night, now, people, quiet } from '../../state.ts'
import { Flower as Shape } from '../../ui/icons.tsx'
import { Card, Choice, Toggle } from '../../ui/kit.tsx'
import { Opens } from '../../ui/opens.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import {
  brightnessOf, byItself, duringFeeds, everyNight, flowerName, lampAway, lampFailed, lampSay, levelSay, lightColor, lightsHere, lightsTitle, limitSay, litByFeed, moreLight, noLights, offIn,
  offTimes, percent, plainColor, scene, sceneWords, showThem, theirColor, timeSay, untilOff, waitingFor, warmWords, which, whichWords, type Which,
} from '../../words/room.ts'
import { hourSay } from '../../words/time.ts'
import { set as change } from '../settings/keep.ts'
import { darkForFeed, followLights, isDarkForFeed, lights, minutesLeft, trouble, wishFor } from './lamp.ts'
import { candle, flowerLight, onScreen, sameLight, warm, type Wish } from './light.ts'

const away = computed(() => clover.state.value.link === 'away')
const chosen = signal<Which>('both')
const target = (): Which => (flowers.value.length > 1 ? chosen.value : 'left')
const shown = () => lights.value!.flowers[target() === 'right' ? 'right' : 'left']!
// Anything but Off turns a flower on.
const lit = (one: Flower): Wish => (one.scene !== 'off' ? {} : { scene: night.value ? 'night' : 'steady' })

function dim(to: Which, level: number, one: Flower) {
  const step = Math.round(clamp(level, 0, 100) / 5) * 5
  wishFor(to, step < 5 ? { scene: 'off' } : { ...lit(one), level: Math.max(10, step) })
}

// Their own colours, which the lights can have too
const owners = computed(() => people.value.toSorted((a, b) => a.number - b.number).slice(0, 2))
export const lampTitle = computed(() => (lights.value || flowers.value.length ? lightsTitle : noLights))
const areNow = computed(() => (!away.value && !trouble.value && lights.value && !litByFeed(lights.value.flowers) ? lampSay(lights.value.flowers) : ''))
const note = computed(() =>
  away.value ? lampAway
  : trouble.value === 'failed' ? lampFailed
  : trouble.value === 'slow' ? waitingFor
  : lights.value ? limitSay(lights.value, isQuiet(now.value, clover.zone.value, quiet.value) ? hourSay(quiet.value.quietEndMinute, local.value) : undefined) : '')

const asked = signal<number | undefined>(undefined)

export function LampCard() {
  const [said, setSaid] = useState('')
  const known = !!lights.value
  // Both change together, unless they're set differently already.
  useEffect(() => {
    const { left, right } = lights.peek()?.flowers ?? {}
    if (!left) return
    const alike = !right || (left.scene === right.scene && levelSay(left) === levelSay(right))
    chosen.value = alike ? 'both' : left.scene === 'off' ? 'right' : 'left'
  }, [known])
  if (!lights.value) return <Card title={lightsHere}><p role="status">{flowers.value.length ? note : showThem}</p></Card>
  const one = shown()
  const left = minutesLeft(one)
  const to = target()
  const all = Object.values(lights.value.flowers)
  const { state } = clover
  const { nightLight } = state.value.settings ?? {}
  const isParent = state.value.you?.role === 'parent'
  const fed = !!litByFeed(lights.value.flowers)
  const glows = to === 'both' ? fed : one.why === 'feeding'
  // One that came on for quiet hours goes off with them, and nobody can tell that from one that was turned on by hand.
  const stays = one.scene !== 'off' && !note.value && left === undefined && (one.scene !== 'night' || nightLight === 'off') && all.every((other) => other.scene === one.scene && other.level === one.level)
  const nightly = stays && one.scene === 'night' && isParent && quiet.value.quietStartMinute !== quiet.value.quietEndMinute
  const level = one.scene !== 'off' ? one.level : Math.max(5, glows ? one.showing : 0)
  const next = one.scene === 'off' && night.value ? candle : one.colour // At night a tap turns on the night light.
  const set = (wish: Wish) => wishFor(to, { ...lit(one), ...wish })
  const colours: { id: string; light: Flower['colour']; name: string; picture: ComponentChildren }[] = [
    ...Object.entries(warm).map(([id, light]) => ({ id, light, name: warmWords[id as keyof typeof warm], picture: <i /> })),
    ...owners.value.map(({ id, name, shape, colour }) => ({ id, light: flowerLight[colour].light, name: isParent ? theirColor(name) : plainColor[colour], picture: <Shape shape={shape} size={40} /> })),
  ]
  const chip = left === undefined ? undefined : asked.value !== undefined && left <= asked.value ? asked.value : offTimes.find((time) => left <= time) ?? 60
  const isOn = fed || all.some((other) => other.scene !== 'off')
  return (
    <fieldset class="lamps" disabled={away.value} onClickCapture={() => setSaid('')}>
      <Card>
        <Toggle
          name={all.length > 1 ? lightsHere : flowerName('left', true)} on={isOn} disabled={away.value} onChange={(on) => wishFor('both', on ? lit(one) : { scene: 'off' })}
          note={<>
            {!said && [areNow.value, isDarkForFeed.value && duringFeeds.off, stays && untilOff(all.length > 1 && one.scene !== 'night')].filter(Boolean).join(' ')}{nightly && `. ${everyNight}.`}
            {!said && areNow.value && note.value && ', '}<span role="status">{said || note}{!said && fed && `. ${byItself(all.length > 1 && all.every((other) => other.why))}`}</span>
          </>}
        />
        <div class="lampwork">
          {fed && (
            <div class="forfeed">
              <button class="wide" onClick={darkForFeed}>{duringFeeds.once}</button>
              {isParent && <button class="wide" onClick={() => void change('glow', { feedingGlow: 'off' }).then((done) => setSaid(done ? duringFeeds.isOff : lampFailed))}>{duringFeeds.always}</button>}
            </div>
          )}
          <label class="bright">
            <span>{brightnessOf(flowers.value.length > 1 ? to : 'both')}</span>
            <input
              class="dimmer" type="range" min={5} max={100} step={5} value={level} aria-valuetext={glows ? percent(level) : levelSay(one)}
              style={{ '--far': (level - 5) / 95, '--light': onScreen(one.colour) }}
              onInput={(e) => dim(to, e.currentTarget.valueAsNumber <= 5 ? 0 : e.currentTarget.valueAsNumber, one)}
            />
          </label>
          <Choice
            title={offIn} value={chip === undefined ? chip : String(chip)} none={() => wishFor(to, { offInMinutes: null })}
            onChange={(value) => { asked.value = Number(value); set({ offInMinutes: asked.value }) }}
            options={offTimes.map((time) => ({ value: String(time), name: timeSay(time === chip ? left! : time) }))}
          />
        </div>
      </Card>
      <Opens name={moreLight}>
        {flowers.value.length > 1 && (
          <Choice
            title={which} value={to} onChange={(value) => (chosen.value = value)}
            options={(['both', 'left', 'right'] as const).map((value) => ({ value, name: whichWords[value] }))}
          />
        )}
        <div class="hues">
          <Choice
            title={lightColor} value={colours.find(({ light }) => sameLight(light, next))?.id}
            onChange={(id) => set({ colour: colours.find((other) => other.id === id)!.light })}
            options={colours.map(({ id, light, name, picture }) => (
              { value: id, name: <><span style={{ '--hue': onScreen(light) }}>{picture}</span>{name}</> }
            ))}
          />
        </div>
        <Choice
          title={scene} value={glows || one.scene === 'off' ? undefined : one.scene} onChange={(value) => wishFor(to, { scene: value })}
          options={(['steady', 'night', 'breathing'] as const).map((value) => ({ value, name: sceneWords[value] }))}
        />
      </Opens>
    </fieldset>
  )
}

// The same card on a page of its own, for helpers and old links
export function Lights() {
  useEffect(followLights, [])
  return <Sheet page title={lampTitle.value} kind="lights"><LampCard /></Sheet>
}
