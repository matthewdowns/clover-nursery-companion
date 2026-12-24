// The lights: the flowers as they hang on the wall. A tap switches one, and a drag up or down makes it brighter or dimmer.
import { computed, signal } from '@preact/signals'
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Flower, FlowerName } from '../../core/index.ts'
import { ease, Moves } from '../../look/canvas.ts'
import { clamp } from '../../look/day.ts'
import { isQuiet } from '../../day/night.ts'
import { clover, flowers, local, look, night, now, people, quiet } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { Flower as Shape, Icon } from '../../ui/icons.tsx'
import { Choice } from '../../ui/kit.tsx'
import { usePicture, type Paint } from '../../ui/picture.ts'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import {
  brightness, byItself, duringFeeds, everyNight, flowerName, lampAway, lampFailed, lampSay, levelSay, lightColor, lightsHere, lightsTitle, limitSay, litByFeed, noLights, offIn,
  offTimes, percent, plainColor, scene, sceneWords, shortAway, showThem, theirColor, timeSay, untilOff, waitingFor, warmWords, which, whichWords, type Which,
} from '../../words/room.ts'
import { hourSay } from '../../words/time.ts'
import { set as change } from '../settings/keep.ts'
import { breathes } from '../today/picture.tsx'
import { drawLamp, type Lit } from './glow.ts'
import { darkForFeed, followLights, hold, isDarkForFeed, lights, minutesLeft, trouble, wishFor } from './lamp.ts'
import { amber, candle, flowerLight, onScreen, sameLight, warm, type Wish } from './light.ts'

const away = computed(() => clover.state.value.link === 'away')
const chosen = signal<Which>('both')
const target = (): Which => (flowers.value.length > 1 ? chosen.value : 'left')
const shown = () => lights.value!.flowers[target() === 'right' ? 'right' : 'left']!
// Anything but Off turns a flower on.
const lit = (one: Flower, before = one.scene): Wish => (one.scene !== 'off' ? {} : { scene: before !== 'off' ? before : night.value ? 'night' : 'steady' })

const under = signal<{ which: Which; level: number } | undefined>(undefined) // What a finger is dragging, and how far it is
function dim(to: Which, level: number, one: Flower, before?: Flower['scene']) {
  const step = Math.round(clamp(level, 0, 100) / 5) * 5
  wishFor(to, step < 5 ? { scene: 'off' } : { ...lit(one, before), level: Math.max(10, step) })
}

// Their own colours, which the lights can have too
const owners = computed(() => people.value.toSorted((a, b) => a.number - b.number).slice(0, 2))
const breath = (time: number) => 0.2 + 0.8 * (0.5 + 0.5 * Math.cos((time / 6000) * Math.PI * 2)) // As slow as the real ones. It begins full.

function paint(canvas: HTMLCanvasElement): Paint {
  const moves = new Moves()
  const wall = canvas.parentElement!
  const blend = (name: string, colour: string, time: number) => {
    const parts = [1, 3, 5].map((i) => moves.follow(name + i, parseInt(colour.slice(i, i + 2), 16), time, 400, ease.out))
    return `#${parts.map((one) => Math.round(one).toString(16).padStart(2, '0')).join('')}`
  }
  const breaths = new Map<FlowerName, { since: number; shone: number }>()
  // It sets off from the brightness it has at that moment, also in the middle of a breath.
  const shine = (name: FlowerName, showing: number, breathing: boolean, time: number, long: number) => {
    const [key, was] = [`${name}shine`, breaths.get(name)]
    if (breathing && !was) breaths.set(name, { since: time, shone: showing })
    if (!breathing && was) {
      breaths.delete(name)
      moves.go(key, was.shone, showing, long)
    }
    const shone = moves.follow(key, showing, time, long, ease.out) * (breathing ? breath(time - breaths.get(name)!.since) : 1)
    if (breathing) breaths.get(name)!.shone = shone
    return shone
  }
  return (ctx, w, h, time) => {
    const now = lights.value
    if (!now) return false
    const [from, box] = [canvas.getBoundingClientRect(), wall.getBoundingClientRect()]
    let breathing = false
    const all = flowers.value.flatMap((name): Lit[] => {
      const one = now.flowers[name]
      const place = wall.querySelector(`.${name}`)?.getBoundingClientRect()
      if (!one || !place) return []
      const finger = under.value && under.value.which !== (name === 'left' ? 'right' : 'left') ? under.value.level : undefined
      const long = finger === undefined ? 480 : 60
      const isOn = one.showing > 0
      const breathesNow = one.scene === 'breathing' && breathes()
      breathing ||= breathesNow
      return [{
        box: [place.left - from.left, place.top - from.top, place.width, place.height],
        shape: name === 'left' ? 'round' : 'pointed', // As on the box
        own: flowerLight.marigold.paint,
        colour: blend(name, onScreen(one.why === 'feeding' ? amber : one.colour), time),
        open: moves.follow(`${name}open`, isOn ? 1 : 0, time, 480, ease.out),
        level: moves.follow(`${name}level`, (finger ?? (isOn ? one.level : 0)) / 100, time, long, ease.out),
        shine: shine(name, one.showing / 100, breathesNow, time, finger === undefined ? 480 : 160),
      }]
    })
    drawLamp(ctx, look.value, { w, h, floor: box.bottom - from.top, flowers: all }, night.value ? (choices.value.night === 'red' ? 'red' : 'amber') : 'no')
    return moves.busy(time) || breathing
  }
}

function Bud({ name }: { name: FlowerName }) {
  const from = useRef<{ id: number; y: number; level: number; scene: Flower['scene'] } | undefined>(undefined)
  const moved = useRef(false)
  const one = lights.value!.flowers[name]!
  // With the flowers parted, touching one also chooses it.
  const touched = (): Which => (target() === 'both' ? 'both' : (chosen.value = name))
  const end = () => {
    if (!from.current) return
    from.current = under.value = undefined
    hold(false)
  }
  // Clover can go out of reach under a finger, and the sheet can close.
  useEffect(() => { if (away.value) end() }, [away.value])
  useEffect(() => end, [])
  return (
    <button
      class={`bud ${name}`} disabled={away.value} aria-pressed={one.scene !== 'off' || one.why === 'feeding'} aria-label={flowerName(name, flowers.value.length < 2)}
      onPointerDown={(e) => {
        if (e.button || from.current) return
        e.currentTarget.setPointerCapture(e.pointerId)
        from.current = { id: e.pointerId, y: e.clientY, level: one.scene === 'off' ? 0 : one.level, scene: one.scene }
        moved.current = false
        hold(true)
      }}
      onPointerMove={(e) => {
        const start = from.current
        if (start?.id !== e.pointerId) return
        const far = start.y - e.clientY
        if (!moved.current && Math.abs(far) < 6) return
        moved.current = true
        const level = clamp(start.level + far / 2.2, 0, 100)
        const which = touched()
        under.value = { which, level }
        dim(which, level, one, start.scene)
      }}
      onPointerUp={(e) => { if (from.current?.id === e.pointerId) end() }} onPointerCancel={end}
      onClick={(e) => {
        if (moved.current && e.detail) return // The end of a drag. A key has no detail.
        if (one.why === 'feeding') darkForFeed()
        else wishFor(touched(), one.scene === 'off' ? lit(one) : { scene: 'off' })
      }}
    />
  )
}

function Flowers() {
  // Both change together, unless they're set differently already.
  useEffect(() => {
    const { left, right } = lights.peek()!.flowers
    const alike = !right || (left.scene === right.scene && levelSay(left) === levelSay(right))
    chosen.value = alike ? 'both' : left.scene === 'off' ? 'right' : 'left'
  }, [])
  const canvas = usePicture(paint, { watch: () => [lights.value, look.value, owners.value, under.value], beside: '.bud' })
  const stay = (e: TouchEvent) => e.stopPropagation() // Otherwise a drag down would pull the sheet along.
  return (
    <div class="hung" onTouchStart={stay} onTouchMove={stay}>
      <canvas ref={canvas} aria-hidden="true" />
      {flowers.value.map((name) => <Bud key={name} name={name} />)}
    </div>
  )
}

export const lampTitle = computed(() => (lights.value || flowers.value.length ? lightsTitle : noLights))
const areNow = computed(() => (!away.value && !trouble.value && lights.value && !litByFeed(lights.value.flowers) ? lampSay(lights.value.flowers) : ''))
const note = computed(() =>
  away.value ? lampAway
  : trouble.value === 'failed' ? lampFailed
  : trouble.value === 'slow' ? waitingFor
  : lights.value ? limitSay(lights.value, isQuiet(now.value, clover.zone.value, quiet.value) ? hourSay(quiet.value.quietEndMinute, local.value) : undefined) : '')

// The dusk of the look is around the flowers, whatever the hour. At night they have the night.
export const dusk = () => (night.value ? {} : { 'data-look': look.value, 'data-time': 'evening' })

// Always in sight at the foot of the room: the flowers themselves, and the way to everything they can do
export const Strip = () => (
  <div class="sill" {...dusk()}>
    <Flowers />
    <button class="tolights" onClick={() => open('lights')}>
      <span><b>{lightsHere}</b><small>{away.value ? shortAway : areNow.value || note}</small></span>
      <Icon name="later" size={22} />
    </button>
  </div>
)

const asked = signal<number | undefined>(undefined)

export function Lamp() {
  const [said, setSaid] = useState('')
  if (!lights.value) return <p class="more" role="status">{flowers.value.length ? note : showThem}</p>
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
  return (
    <fieldset class="lamps" disabled={away.value} onClickCapture={() => setSaid('')}>
      <p class="note">
        {!said && [areNow.value, isDarkForFeed.value && duringFeeds.off, stays && untilOff(all.length > 1 && one.scene !== 'night')].filter(Boolean).join(' ')}{nightly && `. ${everyNight}.`}
        {!said && areNow.value && note.value && ', '}<span role="status">{said || note}{!said && fed && `. ${byItself(all.length > 1 && all.every((other) => other.why))}`}</span>
      </p>
      <Flowers />
      <div class="lampwork">
        {fed && (
          <div class="forfeed">
            <button class="wide" onClick={darkForFeed}>{duringFeeds.once}</button>
            {isParent && <button class="wide" onClick={() => void change('glow', { feedingGlow: 'off' }).then((done) => setSaid(done ? duringFeeds.isOff : lampFailed))}>{duringFeeds.always}</button>}
          </div>
        )}
        {flowers.value.length > 1 && (
          <div class="which">
            <span aria-hidden="true">{which}</span>
            <Choice
              title={which} value={to} onChange={(value) => (chosen.value = value)}
              options={(['left', 'both', 'right'] as const).map((value) => ({ value, name: whichWords[value] }))}
            />
          </div>
        )}
        <label class="bright">
          <span>{brightness}</span>
          <input
            class="dimmer" type="range" min={5} max={100} step={5} value={level} aria-valuetext={glows ? percent(level) : levelSay(one)}
            style={{ '--far': (level - 5) / 95, '--light': onScreen(one.colour) }}
            onInput={(e) => dim(to, e.currentTarget.valueAsNumber <= 5 ? 0 : e.currentTarget.valueAsNumber, one)}
          />
        </label>
        <div class="scenes">
          <Choice
            title={scene} value={glows ? undefined : one.scene} onChange={(value) => wishFor(to, { scene: value })}
            options={(['off', 'steady', 'night', 'breathing'] as const).map((value) => ({ value, name: sceneWords[value] }))}
          />
        </div>
        <div class="hues">
          <Choice
            title={lightColor} value={colours.find(({ light }) => sameLight(light, next))?.id}
            onChange={(id) => set({ colour: colours.find((other) => other.id === id)!.light })}
            options={colours.map(({ id, light, name, picture }) => (
              { value: id, name: <><span style={{ '--hue': onScreen(light) }}>{picture}</span>{name}</> }
            ))}
          />
        </div>
        <div class="offin">
          <span aria-hidden="true">{offIn}</span>
          <Choice
            title={offIn} value={chip === undefined ? chip : String(chip)} none={() => wishFor(to, { offInMinutes: null })}
            onChange={(value) => { asked.value = Number(value); set({ offInMinutes: asked.value }) }}
            options={offTimes.map((time) => ({ value: String(time), name: timeSay(time === chip ? left! : time) }))}
          />
        </div>
      </div>
    </fieldset>
  )
}

export function Lights() {
  useEffect(followLights, [])
  return <div {...dusk()}><Sheet title={lampTitle.value} kind="lights"><Lamp /></Sheet></div>
}
