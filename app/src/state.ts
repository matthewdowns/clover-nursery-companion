// What the screens draw from. All of it follows from the one Clover this phone talks to, and from the time.
import { batch, computed, effect, signal, untracked, type ReadonlySignal } from '@preact/signals'
import { addressOf, childOf, familyOf, kinds, membersOf, offOf, personOf, type Clover, type Entry, type FlowerName, type Kind, type Person, type WayToFeed } from './core/index.ts'
import { firstInView } from './day/children.ts'
import { drawnOf, type Drawn } from './day/drawn.ts'
import { daysBetween, lineAt } from './day/line.ts'
import { during, logOf, nothing } from './day/log.ts'
import { isEvening, isNight, nextTurn } from './day/night.ts'
import { endAll, still } from './look/canvas.ts'
import { choices, twelveHours, type LookName } from './ui/choices.ts'
import { place } from './ui/route.ts'
import type { Local } from './words/time.ts'
import { entryAt, feedSentence, feedToTell, lookingBack, room, sleepSentence, sleepToTell, waitingFor, who, whoTheyAre, type Here, type Say } from './words/today.ts'

export let clover: Clover
export const address = addressOf(location)

// A computed value that only counts as new when it says something new
export function said<T>(work: () => T): ReadonlySignal<T> {
  let last: { value: T; words: string } | undefined
  return computed(() => {
    const value = work()
    const words = JSON.stringify(value)
    if (!last || last.words !== words) last = { value, words }
    return last.value
  })
}

// ---- The time ----

export const now = signal(0) // UTC seconds, on Clover's clock
export const tick = () => { now.value = clover.now() }

const opened = signal(0)
export const line = computed(() => lineAt(opened.value, clover.zone.value))
export const hours = computed(() => line.value.hours(now.value))

export const furthest = 24
export const back = signal(0) // How many hours someone is looking back
export const atHours = computed(() => hours.value - back.value)
export const at = computed(() => (back.value > 0.01 ? line.value.utc(atHours.value) : now.value))

// The pictures count from the midnight before the app was opened, so they don't jump at the next one. They start
// again once nobody is looking, or at six the next morning on a phone that stays open.
const newDay = () => { if (daysBetween(opened.value, now.value, clover.zone.value)) opened.value = now.value }
function comeBack() {
  batch(() => {
    tick()
    back.value = 0
    newDay()
    const { tab, over } = place.value
    if (tab !== 'today' || over.length) return
    chosen.value = recall('clover.child')
    void clover.unload()
  })
}

// ---- The family ----

export const entries = computed(() => [...clover.entries.value.values()].map((one) => one.entry)) // Newest first
export const people = said(() => entries.value.flatMap((one) => (one.kind === 'person' ? personOf(one) : [])))
// In the order they were born, because Clover numbers them as they come. One that it hasn't heard of yet is the last.
export const children = said(() =>
  entries.value.flatMap((one) => (one.kind === 'child' ? childOf(one) : [])).reverse().sort((a, b) => (a.number || Infinity) - (b.number || Infinity) || 0))
// The one this phone looks at. Until somebody turns to another one, that's the youngest.
const chosen = signal(recall<number>('clover.child'))
export const child = computed(() => children.value.find((one) => one.number === chosen.value) ?? firstInView(children.value, now.value))
// `stays` until somebody turns to another one. Otherwise only until the phone is put away.
export function lookAt(number: number, stays = true) {
  batch(() => {
    if (number !== child.peek()?.number) back.value = 0
    chosen.value = number
  })
  if (stays) keep('clover.child', number)
}
// In an entry about them. Clover takes an entry that names nobody for the first one's, so with one child nothing is said.
export const childIn = (number: number | undefined) => (number && (number > 1 || children.value.length > 1) ? { child: [number] } : {})
export const theChild = () => childIn(child.value?.number)
// What a helper may do. A parent may do everything, so for them there's no list.
const ticked = said(() => (clover.state.value.you?.role === 'helper' ? clover.state.value.you.may ?? [] : null))
export const may = computed(() => (ticked.value ? new Set(ticked.value) : undefined))
// Clover doesn't tell a helper how the family feeds, or what it leaves out. What they may log says as much as they need.
const fedBy = (can: ReadonlySet<string>): WayToFeed =>
  can.has('breast') ? (can.has('bottle') ? 'both' : 'breast') : can.has('tube') ? 'tube' : can.has('bottle') ? 'bottle' : 'see'
export const family = said(() => ({ ...familyOf(clover.single('family')), ...(may.value ? { feeds: fedBy(may.value), country: clover.state.value.told?.country ?? null } : {}) }))
export const off = computed((): ReadonlySet<Kind> => {
  const can = may.value
  return can ? new Set((Object.keys(kinds) as Kind[]).filter((one) => !can.has(one))) : offOf(clover.single('display'))
})
// Crying is one of the family's own kinds, but More always has it, so it can be switched off like the others.
export const cries = said(() => !off.value.has('custom') && membersOf(clover.single('display')).crying !== false)
// The two kinds below the feed button on Today, first the one on the left. Blocks has sleep there unless the family chose.
export const tiles = said((): readonly string[] => {
  const { tiles } = membersOf(clover.single('display'))
  return Array.isArray(tiles) ? (tiles as string[]) : look.value === 'blocks' ? ['sleep', 'diaper'] : ['diaper', 'sleep']
})
export const me = computed(() => clover.state.value.you?.person)
// A helper can only change what they wrote down themselves. What hasn't reached Clover yet is always from this phone.
export const canChange = (one: Entry) => !may.value || !one.rev || one.by === me.value
export const personAt = (number: number | undefined): Person | undefined => people.value.find((one) => one.number === number)
export const nameOf = (number: number | undefined) => personAt(number)?.name ?? ''
export const shapeOf = (number: number | undefined) => personAt(number)?.shape ?? 'round'
// What the family added to keep track of, such as "Vitamin D"
export const items = said(() => entries.value.flatMap(({ id, kind, d }) => (kind === 'item' && d.name ? [{ id, ...d, name: d.name }] : [])))
// They're still waiting for the baby.
export const expecting = computed(() => !!child.value && !child.value.born)
const awaited = computed(() => children.value.filter(({ born }) => !born))

// The flowers on the wall: both, only the left one, or none if Clover was built without
export const flowers = said(() => (family.value.flowers ? (Object.keys(clover.state.value.now?.lights?.flowers ?? {}) as FlowerName[]) : []))
// Clover was told that it has no lights, so nobody has to say so here.
export const lampless = computed(() => {
  const has = clover.state.value.now?.lights?.flowers
  return !!has && !Object.keys(has).length
})
export const wall = computed(() => family.value.flowers && !lampless.value)
// A bottle or a tube feed is one tap here, so it has no light.
export const breastfeeds = computed(() => family.value.feeds !== 'bottle' && family.value.feeds !== 'tube')

// This Clover was built without its air sensor.
export const unmeasured = computed(() => {
  const room = clover.state.value.now?.room
  return !!room && [room.temperatureC, room.humidityPercent, room.co2Ppm].every(({ quality, age }) => quality === 'missing' && age === null)
})
// And without its lights too
export const bare = computed(() => unmeasured.value && !flowers.value.length)

const units = said(() => clover.units.value)
export const local = computed((): Local => ({ zone: clover.zone.value, units: units.value, twelve: twelveHours(choices.value), language: navigator.language }))

// ---- The day ----

// Until Clover has numbered the first one, what's written down counts as theirs too.
const logs = computed(() => new Map(children.value.map(({ number }) => [number || 1, logOf(entries.value, number || 1)])))
export const logFor = (number: number) => logs.value.get(number) ?? nothing
export const log = computed(() => (child.value ? logFor(child.value.number || 1) : logOf(entries.value, 1)))
export const drawing: ReadonlySignal<Drawn> = said(() => drawnOf(log.value, line.value))
const drawings = computed(() => new Map(children.value.map(({ number }) => [number, drawnOf(logFor(number), line.value)])))
export const drawingOf = (number: number) => (number === child.value?.number ? drawing.value : drawings.value.get(number)) ?? drawing.value
export const feeding = computed(() => during(log.value.feeds, now.value))
export const asleep = computed(() => during(log.value.sleeps, now.value))

export const here = computed((): Here => ({ log: log.value, now: now.value, local: local.value, me: me.value, nameOf }))
export const hereOf = (number: number): Here => ({ ...here.value, log: logFor(number) })
export const noFeeds = computed(() => ['breast', 'bottle', 'tube'].every((kind) => off.value.has(kind as Kind)))
export const sentence = (here: Here) => (noFeeds.value ? sleepSentence(here) : feedSentence(here))
export const say = said((): Say =>
  expecting.value ? waitingFor(awaited.value.find(({ due }) => due)?.due ?? undefined, local.value)
  : back.value > 0.01 ? lookingBack(at.value, here.value)
  : sentence(here.value))
// The entry that it's about, to put it right
export const told = computed((): Entry | undefined =>
  expecting.value ? undefined : back.value > 0.01 ? entryAt(at.value, here.value) : noFeeds.value ? sleepToTell(here.value) : feedToTell(here.value))

export const baby = said(() => (expecting.value && awaited.value.length > 1 ? whoTheyAre(awaited.value.map(({ name }) => name)) : who(child.value, now.value, local.value, family.value.paused)))
export const roomNow = said(() => room(clover.state.value.now, now.value, local.value))
// The flowers on the wall that give light at the moment, as far as Clover can be asked. One that only glows for a heart isn't on.
export const lit = computed((): readonly FlowerName[] => (clover.state.value.link === 'away' ? [] : flowers.value.filter((name) => {
  const { showing, scene, why } = clover.state.value.now!.lights!.flowers[name] ?? {}
  return showing && (why !== 'cue' || scene !== 'off')
})))

// ---- Night, and the look ----

// Kept on the phone for `first.ts`, which draws the page before Clover has answered.
export function recall<T>(name: string): T | undefined {
  try {
    return (JSON.parse(localStorage.getItem(name) ?? 'null') as T | null) ?? undefined
  } catch {
    return undefined
  }
}
export function keep(name: string, value: unknown) {
  try {
    localStorage.setItem(name, JSON.stringify(value))
  } catch {
    // Then it only holds until the page closes.
  }
}

const phoneDark = signal(false)
const usual = recall<{ from: number; to: number }>('clover.quiet') ?? { from: 19 * 60, to: 7 * 60 }
export const quiet = said(() => {
  const { quietStartMinute = usual.from, quietEndMinute = usual.to } = clover.state.value.settings ?? clover.state.value.told ?? {}
  return { quietStartMinute, quietEndMinute }
})

interface ByHand {
  night: boolean
  until: number
}
const byHand = signal(recall<ByHand>('clover.night'))
export const wanted = computed((): 'day' | 'evening' | 'night' => {
  const { now: heard } = clover.state.value
  const zone = clover.zone.value
  const chosen = byHand.value && byHand.value.until > now.value ? byHand.value.night : undefined
  if (chosen ?? isNight(now.value, zone, quiet.value, heard, now.value - (heard?.utc ?? 0))) return 'night'
  return phoneDark.value || isEvening(now.value, zone, quiet.value) ? 'evening' : 'day'
})

const touching = signal(false)
let touched = -Infinity // When someone last did
export const untouched = () => performance.now() - touched // For how long, in milliseconds

// How long the colours take to change, in milliseconds. The styles read it as `--fade`.
export const fading = signal(900)
function turn(to: 'day' | 'evening' | 'night', ms: number) {
  fading.value = ms
  document.documentElement.style.setProperty('--fade', `${ms}ms`)
  time.value = to
}
const [byTap, dawn, dusk] = [900, 1200, 4000]
const calm = 10_000 // How long nobody must have touched the phone before dusk falls

export const time = signal<'day' | 'evening' | 'night'>('day')
export const night = computed(() => time.value === 'night')
export function setNight(on: boolean, ms = byTap) {
  byHand.value = { night: on, until: nextTurn(now.value, clover.zone.value, quiet.value) }
  turn(wanted.value, ms)
  keep('clover.night', byHand.value)
}

export const look = computed((): LookName => choices.value.look)

// ---- Which part of the app this phone sees ----

// Where setting up stopped. The setup screens keep it, and take it away at the end.
export const settingUp = signal(recall<string>('clover.setup'))
export function setUpTo(step: string | undefined) {
  settingUp.value = step
  keep('clover.setup', step ?? null)
}

// This phone started Clover over. It rests on a page that asks for nothing, until somebody wants to go on.
export const emptied = signal(!!recall<boolean>('clover.emptied'))
export function setEmptied(on: boolean) {
  emptied.value = on
  keep('clover.emptied', on || null)
}

// Clover answers this phone. When its four live places are taken, a phone asks every few seconds instead.
export const answering = computed(() => ['live', 'polling'].includes(clover.state.value.link))

export type Stage = 'opening' | 'Join' | 'Setup' | 'Helper' | 'OtherClover' | 'home'
export const stage = computed((): Stage => {
  const { access, you, records, caughtUp } = clover.state.value
  if (!clover.opened.value) return 'opening'
  if (records === 'other') return 'OtherClover'
  if (access === 'unknown') return 'opening'
  if (access !== 'joined' || clover.asksWho.value) return 'Join'
  if (you?.role === 'helper') return 'Helper'
  const person = personAt(me.value)
  const known = !!child.value && !!person
  if (emptied.value && !known) return 'OtherClover'
  // A parent whose phone was just let in still has to choose a flower.
  const chose = person && membersOf(clover.entries.value.get(person.id)?.entry).colour
  if (settingUp.value || (!(known && chose) && caughtUp)) return 'Setup'
  return known ? 'home' : 'opening'
})

// ---- Starting ----

export function begin(one: Clover) {
  clover = one
  // The first visit after a night starts dark, and then the day comes up. `first.ts` has seen to the page.
  const page = document.documentElement
  const waking = signal('dawn' in page.dataset && !still())
  delete page.dataset.dawn
  batch(() => {
    now.value = opened.value = clover.now()
    time.value = waking.value ? 'night' : wanted.value
  })
  requestAnimationFrame(() => requestAnimationFrame(() => { waking.value = false }))
  effect(() => {
    void [clover.entries.value, clover.state.value]
    untracked(tick)
  })
  setInterval(() => document.visibilityState === 'visible' && tick(), 5000)
  effect(() => {
    if (hours.value > 30 && !back.value) untracked(newDay)
  })
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && comeBack())
  window.addEventListener('pageshow', comeBack)

  const dark = window.matchMedia('(prefers-color-scheme: dark)')
  phoneDark.value = dark.matches
  dark.addEventListener('change', () => (phoneDark.value = dark.matches))
  // The colours never change under a finger, or while someone is writing.
  const touch = (on: boolean) => () => {
    touched = performance.now()
    touching.value = on
    // Whoever touches the phone at dusk has waited long enough.
    if (!on) return
    endAll()
    for (const one of [page, document.body].flatMap((it) => it.getAnimations())) one.finish()
  }
  window.addEventListener('pointerdown', touch(true), true)
  for (const end of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(end, touch(false), true)
  const again = signal(0)
  effect(() => {
    void again.value
    const next = wanted.value
    // A page that opened on a sheet, as after a reload, had to guess. Until someone touches it, it may still learn better.
    const reading = place.value.over.length > 0 && touched > -Infinity
    if (waking.value || touching.value || reading || next === time.peek()) return
    const left = next === 'night' ? touched + calm - performance.now() : 0
    if (left <= 0) return untracked(() => turn(next, next === 'day' ? dawn : dusk))
    const later = setTimeout(() => { again.value++ }, left)
    return () => clearTimeout(later)
  })
  effect(() => {
    page.dataset.time = time.value
  })
  effect(() => keep('clover.quiet', { from: quiet.value.quietStartMinute, to: quiet.value.quietEndMinute }))
}
