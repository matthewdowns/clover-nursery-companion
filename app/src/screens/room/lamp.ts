// The flowers as this phone shows them. What someone asks for shows at once, and then Clover's own answer does.
import { computed, effect, signal, untracked } from '@preact/signals'
import { isFeed, type Flower, type FlowerName, type Lights, type LightsWish, type Now } from '../../core/index.ts'
import { nextTurn } from '../../day/night.ts'
import { clamp } from '../../look/day.ts'
import { clover, flowers, night, now, quiet } from '../../state.ts'
import type { Which } from '../../words/room.ts'
import { amber, asSeen, foreseen, holds, isUnseen, unseen, type Look, type Wish } from './light.ts'

type Each<T> = Partial<Record<FlowerName, T>>

const between = 150 // Milliseconds of rest after each answer, so a finger never sends more than Clover can take
const settling = 700 // For so long, what Clover says may still be from before.
const patience = 1500

const heard = signal<{ lights: Lights; at: number } | undefined>(undefined)
const mine = signal<Each<Wish>>({}) // Asked for here, and not settled yet
export const trouble = signal<'slow' | 'failed' | undefined>(undefined)

const own: Each<Look> = {}
let dimmed = 18 // What a limit last left of a flower
function hear(lights: Lights, at: number) {
  for (const name of ['left', 'right'] as const) {
    const flower = lights.flowers[name]
    if (flower && flower.scene !== 'night') own[name] = { colour: flower.colour, level: flower.level }
    if (lights.limitedBy && flower?.showing && flower.showing < flower.level) dimmed = flower.showing
  }
  heard.value = { lights, at }
}

export const lights = computed((): Lights | undefined => {
  const last = heard.value?.lights
  if (!last || !flowers.value.length) return undefined
  const nightLevel = clover.state.value.settings?.nightLightLevel ?? 16
  const most = last.limitedBy || night.value ? dimmed : 100
  const see = (name: FlowerName) => {
    const [flower, wish] = [last.flowers[name] && asSeen(last.flowers[name], own[name]), mine.value[name]]
    return flower && wish ? asSeen(foreseen(flower, wish, { own: own[name] ?? { colour: amber, level: 40 }, nightLevel, most }), own[name]) : flower
  }
  const right = flowers.value.includes('right') && see('right')
  return { ...last, flowers: { left: see('left')!, ...(right ? { right } : {}) } }
})

export const isHeard = computed(() => !!lights.value)

// ---- During a feed ----

const settings = () => clover.state.value.settings
const feeds = computed(() => clover.running.value.flatMap(({ entry }) => (isFeed(entry.kind) ? [entry.at] : [])))
const dark = computed(() => flowers.value.filter((name) => {
  const [flower, wish] = [heard.value?.lights.flowers[name], mine.value[name]]
  return wish ? wish.colour === unseen.colour : !!flower && isUnseen(flower)
}))
// Dark for as long as Clover would light them for this feed. A night light that comes on by itself needs them off by then.
function unlit(): Wish {
  const ends = Math.min(Math.max(...feeds.value) + 7200, settings()?.nightLight === 'on' ? nextTurn(now.value, clover.zone.value, quiet.value) : Infinity)
  return { ...unseen, offInMinutes: clamp(Math.ceil((ends - now.value) / 60), 1, 120) }
}
export function darkForFeed() {
  for (const name of flowers.value) if (lights.value?.flowers[name]?.scene === 'off') wishFor(name, { scene: 'off' })
}
export const isDarkForFeed = computed(() => feeds.value.length > 0 && dark.value.length > 0 && flowers.value.every((name) => lights.value?.flowers[name]?.scene === 'off'))
// After the feed they're off as usual, so that the next one lights them again. Clover has to hear first that this one is over.
effect(() => {
  const [first, second] = dark.value
  if (feeds.value.length || !first) return
  const timer = setTimeout(() => {
    clover.api.setLights({ scene: 'off', ...(second ? {} : { flower: first }) }).then((lights) => hear(lights, clover.now()), () => {})
  }, 5000)
  return () => clearTimeout(timer)
})

// How many minutes until a flower goes off by itself
export function minutesLeft(flower: Flower): number | undefined {
  if (flower.offInSeconds === null) return undefined
  const since = mine.value.left?.offInMinutes ?? mine.value.right?.offInMinutes ? 0 : now.value - (heard.value?.at ?? now.value)
  return Math.max(1, Math.ceil((flower.offInSeconds - since) / 60))
}

let due: Each<Wish> = {}
let sending = false
let held = false
let answered = -Infinity
let timer: ReturnType<typeof setTimeout> | undefined

const isDue = () => !!(due.left ?? due.right)

async function send() {
  clearTimeout(timer)
  timer = undefined
  if (sending) return
  const { left, right } = due
  if (!left && !right) return settle()
  const same = !right || JSON.stringify(left) === JSON.stringify(right)
  const first = left ? 'left' : 'right'
  const wish: LightsWish = { ...due[first], ...(left && right && same ? {} : { flower: first }) }
  due = same ? {} : { ...(left ? { right } : {}) }
  sending = true
  const slow = setTimeout(() => { trouble.value = 'slow' }, patience)
  try {
    hear(await clover.api.setLights(wish), clover.now())
    trouble.value = undefined
  } catch {
    due = {}
    trouble.value = 'failed'
    setTimeout(() => { if (trouble.value === 'failed') trouble.value = undefined }, 6000)
    void clover.sync.poke('hello', 'now')
  }
  clearTimeout(slow)
  sending = false
  answered = performance.now()
  timer = setTimeout(send, between)
}
// Nothing more to say to Clover, so from now on it's right.
function settle() {
  if (!held && !sending && !isDue()) mine.value = {}
}

export function wishFor(which: Which, wish: Wish) {
  if (clover.state.value.link === 'away') return void clover.sync.poke('hello')
  const next = { ...mine.value }
  // Clover would light one that's off, and off is off. A helper's phone doesn't know the settings.
  const lit = wish.scene === 'off' && settings()?.feedingGlow !== 'off' && feeds.value.length > 0
  if (lit) wish = unlit()
  for (const name of which === 'both' ? flowers.value : [which]) {
    const isDark = dark.value.includes(name)
    if (isDark && lit || holds(lights.value?.flowers[name], wish)) continue
    // Nothing of the light that can't be seen stays, and its end doesn't either.
    next[name] = { ...(isDark ? { offInMinutes: null } : next[name]), ...wish }
    due[name] = { ...(isDark ? { offInMinutes: null } : due[name]), ...wish }
  }
  mine.value = next
  if (!timer && isDue()) void send()
}
// While a finger is on a flower, only the finger moves it.
export function hold(on: boolean) {
  held = on
  settle()
}

// Takes what Clover says, whoever changed it, but never while something from here is on its way.
function follow() {
  let later: ReturnType<typeof setTimeout> | undefined
  let seen: Now | null = null
  const take = (heard: Now | null) => {
    if (!heard?.lights || heard === seen) return
    seen = heard
    clearTimeout(later)
    if (!sending && !held && !isDue() && performance.now() > answered + settling) return hear(heard.lights, heard.utc ?? clover.now())
    // It may be from before the last wish. So it's asked again, once everything is quiet.
    later = setTimeout(function again() {
      if (sending || held || isDue()) later = setTimeout(again, settling)
      else void clover.sync.poke('now')
    }, settling)
  }
  const stop = effect(() => {
    const { now: heard } = clover.state.value
    untracked(() => take(heard))
  })
  return () => {
    clearTimeout(later)
    stop()
  }
}
let followers = 0
let stop = () => {}
// For as long as anything shows the lights
export function followLights() {
  if (!followers++) stop = follow()
  return () => { if (!--followers) stop() }
}
