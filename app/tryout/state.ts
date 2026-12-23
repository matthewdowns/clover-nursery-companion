// What the try-out knows: the made-up family's log, what's been added to it, and where its clock stands.
import { batch, computed, effect, signal } from '@preact/signals'
import { ease, still } from '../src/look/canvas.ts'
import { clamp } from '../src/look/day.ts'
import { age, diapers, feeds, nextId, opens, pastDay, sleeps, type Diaper, type Feed, type How, type Log, type Sleep } from './family.ts'

export type LookName = 'hills' | 'bloom' | 'blocks'
export type Tab = 'today' | 'days' | 'book'

const minute = 1 / 60
const morning = 6
const evening = 20

export const look = signal<LookName>('hills')
export const tab = signal<Tab>('today')
export const more = signal(false)

export const now = signal(12)
export const back = signal(0) // how many hours someone is looking back
export const furthest = computed(() => Math.min(24, now.value + 4))
export const at = computed(() => now.value - back.value)
export const hourOf = (t: number) => ((t % 24) + 24) % 24
export const night = computed(() => hourOf(now.value) >= evening || hourOf(now.value) < morning)

export const log = signal<Log>({ feeds, sleeps, diapers, others: [] })

// What was going on at a moment
const latest = <T extends { t: number }>(list: readonly T[], t: number) =>
  list.reduce<T | undefined>((last, one) => (one.t <= t && (!last || one.t >= last.t) ? one : last), undefined)
export const endOf = (one: Feed) => (one.how === 'bottle' ? one.t : one.mins === undefined ? Infinity : one.t + one.mins * minute)
export const lastFeed = (t: number) => latest(log.value.feeds, t)
export const lastDiaper = (t: number) => latest(log.value.diapers, t)
export const feedingAt = (t: number) => { const one = lastFeed(t); return one && endOf(one) > t ? one : undefined }
export const sleepAt = (t: number) => log.value.sleeps.find((one) => one.from <= t && one.to > t)
export const awakeSince = (t: number) => log.value.sleeps.reduce((last, one) => (one.to <= t && one.to > last ? one.to : last), -Infinity)

export const feeding = computed(() => feedingAt(now.value))
export const asleep = computed(() => sleepAt(now.value))

// The side that didn't end the last feed, if that was in the last 12 hours
export const nextSide = computed((): 'left' | 'right' => {
  const nursed = latest(log.value.feeds.filter((one) => one.how !== 'bottle'), now.value)
  return nursed && now.value - nursed.t < 12 && nursed.how === 'left' ? 'right' : 'left'
})

export type Did = 'diaper' | 'bottle' | 'started' | 'switched' | 'stopped' | 'asleep' | 'woke' | 'other'
export interface Receipt {
  did: Did
  id: number
  at: number
  made: number // in real time
  before: Log
  removed?: Log
}
export const receipt = signal<Receipt | undefined>()

const save = (did: Did, id: number, change: Partial<Log>) => batch(() => {
  receipt.value = { did, id, at: now.value, made: performance.now(), before: log.value }
  log.value = { ...log.value, ...change }
  back.value = 0
})

// Two taps on one button in a moment are one.
let lastTap = { on: '', time: 0 }
function twice(on: string) {
  const time = performance.now()
  const again = lastTap.on === on && time - lastTap.time < 1500
  if (!again) lastTap = { on, time }
  return again
}

const swap = <T extends { id: number }>(list: readonly T[], id: number, change: (one: T) => T) => list.map((one) => (one.id === id ? change(one) : one))
const clearOf = <T>(list: readonly T[], when: (one: T) => number, from: number, to: number) => list.filter((one) => when(one) <= from || when(one) > to)

export function feed(how: How) {
  if (twice('feed')) return
  const t = now.value
  const before = latest(log.value.feeds.filter((one) => one.how === 'bottle'), t)
  const one: Feed = how === 'bottle' ? { id: nextId(), t, who: 'robin', how, oz: before?.oz ?? 4 } : { id: nextId(), t, who: 'robin', how }
  const soon = t + 40 * minute
  save(how === 'bottle' ? 'bottle' : 'started', one.id, {
    feeds: [...clearOf(log.value.feeds, (two) => two.t, t, soon), one],
    sleeps: how === 'bottle' ? log.value.sleeps : clearOf(log.value.sleeps, (two) => two.from, t, soon),
  })
}

// It keeps the exact length, a hair short, so the feed is over now.
export function stopFeed() {
  const one = feeding.value
  if (!one || twice('feed')) return
  save('stopped', one.id, { feeds: swap(log.value.feeds, one.id, (two) => ({ ...two, mins: Math.max(0, (now.value - two.t) * 60 - 0.01) })) })
}

export function switchSide() {
  const one = feeding.value
  if (!one || twice('switch')) return
  save('switched', one.id, { feeds: swap(log.value.feeds, one.id, (two) => ({ ...two, how: two.how === 'left' ? 'right' : 'left', both: true })) })
}

export function diaper(what: 'wet' | 'dirty') {
  // Wet and then Dirty right after it is one diaper.
  const had = receipt.value
  const last = had?.did === 'diaper' && !had.removed && performance.now() - had.made < 10000 ? log.value.diapers.find((one) => one.id === had.id) : undefined
  if (last && !last[what]) return also(what)
  if (twice(what)) return
  const one: Diaper = { id: nextId(), t: now.value, wet: what === 'wet', dirty: what === 'dirty' }
  save('diaper', one.id, { diapers: [...log.value.diapers, one] })
}

export function fallAsleep() {
  if (twice('sleep')) return
  const t = now.value
  const next = log.value.sleeps.find((one) => one.from > t && one.from < t + 0.75)
  const feed = log.value.feeds.reduce((soonest, one) => (one.t > t && one.t < soonest ? one.t : soonest), Infinity)
  const one: Sleep = { id: nextId(), from: t, to: next ? next.to : Math.min(t + 50 * minute, Math.max(t + 0.2, feed - 5 * minute)) }
  const due = next ? next.from : t
  save('asleep', one.id, {
    sleeps: [...log.value.sleeps.filter((two) => two !== next), one],
    feeds: clearOf(log.value.feeds, (two) => two.t, t, due),
    diapers: clearOf(log.value.diapers, (two) => two.t, t, due),
  })
}

export function wakeUp() {
  const one = asleep.value
  if (!one || twice('sleep')) return
  save('woke', one.id, { sleeps: swap(log.value.sleeps, one.id, (two) => ({ ...two, to: now.value })) })
}

export function other(name: string) {
  if (twice(name)) return
  const one = { id: nextId(), t: now.value, name }
  save('other', one.id, { others: [...log.value.others, one] })
  more.value = false
}

// The receipt's fixes
export function also(what: 'wet' | 'dirty') {
  const id = receipt.value?.id ?? 0
  log.value = { ...log.value, diapers: swap(log.value.diapers, id, (one) => ({ ...one, [what]: true })) }
}

export function pour(oz: number) {
  const id = receipt.value?.id ?? 0
  log.value = { ...log.value, feeds: swap(log.value.feeds, id, (one) => ({ ...one, oz: clamp((one.oz ?? 0) + oz, 0.5, 12) })) }
}

export function earlier() {
  const { id = 0, at = 0 } = receipt.value ?? {}
  const sooner = (t: number, first: number) => Math.max(first, t - 5 * minute)
  log.value = {
    ...log.value,
    feeds: swap(log.value.feeds, id, (one) => ({ ...one, t: sooner(one.t, at - 1) })),
    sleeps: swap(log.value.sleeps, id, (one) => ({ ...one, from: sooner(one.from, Math.max(at - 2, awakeSince(at))) })),
  }
}

export function undo() {
  const one = receipt.value
  if (!one) return
  lastTap.time = 0
  batch(() => {
    receipt.value = { ...one, removed: log.value }
    log.value = one.before
  })
}

export function putBack() {
  const one = receipt.value
  if (!one?.removed) return
  batch(() => {
    log.value = one.removed!
    receipt.value = { ...one, removed: undefined }
  })
}

// "Keep going" and "Still asleep"
export function carryOn() {
  undo()
  receipt.value = undefined
}

// The clock. It stands still, except while a feed runs: then a minute passes every second.
export const quick = computed(() => {
  const one = feeding.value
  return !!one && one.mins === undefined && now.value - one.t < 0.5
})
effect(() => {
  if (!quick.value) return
  let last = performance.now()
  let frame = requestAnimationFrame(function step(time) {
    now.value += clamp((time - last) / 1000, 0, 0.1) * minute
    last = time
    frame = requestAnimationFrame(step)
  })
  return () => cancelAnimationFrame(frame)
})

export function setClock(t: number) {
  finish()
  const one = log.value.feeds.find((two) => endOf(two) === Infinity)
  batch(() => {
    back.value = 0
    receipt.value = undefined
    if (one) log.value = { ...log.value, feeds: swap(log.value.feeds, one.id, (two) => ({ ...two, mins: clamp(Math.round((now.value - two.t) * 60), 12, 30) })) }
    now.value = t
  })
}

// It starts at noon and runs up to the afternoon. Any tap goes straight there.
let running = 0
export function begin(wait: number) {
  if (still()) return void (now.value = opens)
  const start = performance.now() + wait
  running = requestAnimationFrame(function step(time) {
    const k = clamp((time - start) / 2600)
    now.value = 12 + (opens - 12) * ease.both(k)
    running = k < 1 ? requestAnimationFrame(step) : 0
  })
}
export function finish() {
  if (!running) return
  cancelAnimationFrame(running)
  running = 0
  now.value = opens
}

// One day, with hours from its own midnight. 0 is the 22nd, and -1 the day before.
export function dayLog(d: number): Log {
  const until = now.value
  if (d < -1) return pastDay(age + d)
  const from = d * 24
  const all = log.value
  const within = (t: number) => t >= Math.max(from, scripted) && t < from + 24 && t <= until
  const early = d === -1 ? pastDay(age - 1) : undefined
  const shift = <T extends { t: number }>(list: readonly T[]) => list.filter((one) => within(one.t)).map((one) => ({ ...one, t: one.t - from }))
  return {
    feeds: [...(early?.feeds.filter((one) => one.t < scripted + 24) ?? []), ...shift(all.feeds)],
    diapers: [...(early?.diapers.filter((one) => one.t < scripted + 24) ?? []), ...shift(all.diapers)],
    others: shift(all.others),
    sleeps: [
      ...(early?.sleeps.filter((one) => one.to < scripted + 24) ?? []),
      ...all.sleeps.filter((one) => one.from <= until && one.to > from && one.from < from + 24).map((one) => ({ ...one, from: one.from - from, to: one.to - from })),
    ],
  }
}
const scripted = -16 // the day before is written out from 8 am
