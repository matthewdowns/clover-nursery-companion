// What the screens draw from. All of it follows from the one Clover this phone talks to, and from the time.
import { batch, computed, effect, signal, untracked, type ReadonlySignal } from '@preact/signals'
import { childOf, familyOf, offOf, personOf, type Clover, type Kind, type Person } from './core/index.ts'
import { drawnOf, type Drawn } from './day/drawn.ts'
import { daysBetween, lineAt } from './day/line.ts'
import { during, logOf } from './day/log.ts'
import { isEvening, isNight, nextTurn } from './day/night.ts'
import { choices, looks, twelveHours, type LookName } from './ui/choices.ts'
import { place } from './ui/route.ts'
import type { Local } from './words/time.ts'
import { feedSentence, lookingBack, room, sleepSentence, waitingFor, who, type Here, type Say } from './words/today.ts'

export let clover: Clover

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
  })
}

// ---- The family ----

export const entries = computed(() => [...clover.entries.value.values()].map((one) => one.entry)) // Newest first
export const people = said(() => entries.value.flatMap((one) => (one.kind === 'person' ? personOf(one) : [])))
export const children = said(() => entries.value.flatMap((one) => (one.kind === 'child' ? childOf(one) : [])).sort((a, b) => a.number - b.number))
export const child = computed(() => children.value[0])
export const family = said(() => familyOf(clover.single('family')))
export const off = computed(() => offOf(clover.single('display')))
export const me = computed(() => clover.state.value.you?.person)
export const personAt = (number: number | undefined): Person | undefined => people.value.find((one) => one.number === number)
export const nameOf = (number: number | undefined) => personAt(number)?.name ?? ''
export const shapeOf = (number: number | undefined) => personAt(number)?.shape ?? 'round'
// What the family added to keep track of, such as "Vitamin D"
export const items = said(() => entries.value.flatMap(({ id, kind, d }) => (kind === 'item' && d.name ? [{ id, ...d, name: d.name }] : [])))
// They're still waiting for the baby.
export const expecting = computed(() => !!child.value && !child.value.born)

const units = said(() => clover.units.value)
export const local = computed((): Local => ({ zone: clover.zone.value, units: units.value, twelve: twelveHours(choices.value), language: navigator.language }))

// ---- The day ----

export const log = computed(() => logOf(entries.value, child.value?.number ?? 1))
export const drawing: ReadonlySignal<Drawn> = said(() => drawnOf(log.value, line.value))
export const feeding = computed(() => during(log.value.feeds, now.value))
export const asleep = computed(() => during(log.value.sleeps, now.value))

export const here = computed((): Here => ({ log: log.value, now: now.value, local: local.value, me: me.value, nameOf }))
export const noFeeds = computed(() => ['breast', 'bottle', 'tube'].every((kind) => off.value.has(kind as Kind)))
export const say = said((): Say =>
  expecting.value ? waitingFor(child.value?.name)
  : back.value > 0.01 ? lookingBack(at.value, here.value)
  : noFeeds.value ? sleepSentence(here.value) : feedSentence(here.value))

export const baby = said(() => who(child.value, now.value, local.value))
export const roomNow = said(() => room(clover.state.value.now, now.value, local.value))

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
  const { quietStartMinute = usual.from, quietEndMinute = usual.to } = clover.state.value.settings ?? {}
  return { quietStartMinute, quietEndMinute }
})

interface ByHand {
  night: boolean
  until: number
}
const byHand = signal(recall<ByHand>('clover.night'))
const wanted = computed((): 'day' | 'evening' | 'night' => {
  const { now: heard } = clover.state.value
  const zone = clover.zone.value
  const chosen = byHand.value && byHand.value.until > now.value ? byHand.value.night : undefined
  if (chosen ?? isNight(now.value, zone, quiet.value, heard, now.value - (heard?.utc ?? 0))) return 'night'
  return phoneDark.value || isEvening(now.value, zone, quiet.value) ? 'evening' : 'day'
})

const touching = signal(false)
export const time = signal<'day' | 'evening' | 'night'>('day')
export const night = computed(() => time.value === 'night')
export function setNight(on: boolean) {
  byHand.value = { night: on, until: nextTurn(now.value, clover.zone.value, quiet.value) }
  time.value = wanted.value
  keep('clover.night', byHand.value)
}

export const look = computed((): LookName => choices.value.look ?? looks[0])

// ---- Which part of the app this phone sees ----

// Where setting up stopped. The setup screens keep it, and take it away at the end.
export const settingUp = signal(recall<string>('clover.setup'))
export function setUpTo(step: string | undefined) {
  settingUp.value = step
  keep('clover.setup', step ?? null)
}

export type Stage = 'opening' | 'Join' | 'Setup' | 'Helper' | 'OtherClover' | 'home'
export const stage = computed((): Stage => {
  const { access, you, records, caughtUp } = clover.state.value
  if (!clover.opened.value) return 'opening'
  if (records === 'other') return 'OtherClover'
  if (access === 'unknown') return 'opening'
  if (access !== 'joined' || clover.asksWho.value) return 'Join'
  if (you?.role === 'helper') return 'Helper'
  const known = !!child.value && !!personAt(me.value)
  if (settingUp.value || !choices.value.look || (!known && caughtUp)) return 'Setup'
  return known ? 'home' : 'opening'
})

// ---- Starting ----

export function begin(one: Clover) {
  clover = one
  batch(() => {
    now.value = opened.value = clover.now()
    time.value = wanted.value
  })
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
  const touch = (on: boolean) => () => (touching.value = on)
  window.addEventListener('pointerdown', touch(true), true)
  for (const end of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(end, touch(false), true)
  effect(() => {
    if (!touching.value && !place.value.over.length) time.value = wanted.value
  })
  effect(() => {
    document.documentElement.dataset.time = time.value
  })
  effect(() => keep('clover.quiet', { from: quiet.value.quietStartMinute, to: quiet.value.quietEndMinute }))
}
