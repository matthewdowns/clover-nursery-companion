// Everything the try-out says. US units and times, since that's the family it shows.
import { computed, type ReadonlySignal } from '@preact/signals'
import type { Diaper, Feed } from './family.ts'
import {
  also, asleep, at, awakeSince, back, carryOn, earlier, endOf, feeding, feedingAt, hourOf, lastDiaper, lastFeed, log, night, nextSide, now, pour, putBack,
  receipt, sleepAt, undo, type Receipt,
} from './state.ts'

const minutes = (t: number) => Math.floor(t * 60 + 0.01)
export const between = (from: number, to: number) => Math.max(0, minutes(to) - minutes(from))

export function clock(t: number) {
  const m = minutes(hourOf(t))
  return `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')}`
}
export const clockTime = (t: number) => `${clock(t)} ${hourOf(t) < 12 ? 'am' : 'pm'}`

export function long(mins: number) {
  const [h, m] = [Math.floor(mins / 60), mins % 60]
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`
}
export const ago = (mins: number) => (mins ? `${long(mins)} ago` : 'Just now')
export const ounces = (oz = 0) => `${oz < 1 ? '' : Math.floor(oz)}${oz % 1 ? '½' : ''} oz`

const lasted = (one: Feed) => Math.max(1, between(one.t, one.mins === undefined ? now.value : endOf(one)))
const side = { left: 'Left side', right: 'Right side', bottle: 'Bottle' }
export function feedWords(one: Feed) {
  if (one.how === 'bottle') return `${ounces(one.oz)} bottle${one.who === 'ash' ? ', from Ash' : ''}`
  return `${one.both ? 'Both sides' : side[one.how]}, for ${lasted(one)} min`
}
export const diaperWords = (one: Diaper) => (one.wet && one.dirty ? 'Wet and dirty diaper' : one.wet ? 'Wet diaper' : 'Dirty diaper')
const small = (words: string) => words[0]!.toLowerCase() + words.slice(1)

// A computed value that only counts as new when it says something new
function said<T extends object>(work: () => T): ReadonlySignal<T> {
  let last: T | undefined
  let known = ''
  return computed(() => {
    const next = work()
    const words = JSON.stringify(next)
    if (last && words === known) return last
    known = words
    return (last = next)
  })
}

export interface Say {
  lead: string
  mins: number
  ago: boolean
  time?: string // a time of day, in place of how long
  more: string
}

function lookingBack(t: number): Say {
  const day = Math.floor(t / 24) === Math.floor(now.value / 24)
  const lead = day ? 'Earlier today' : hourOf(t) >= 18 || hourOf(t) < 6 ? 'Last night' : 'Yesterday'
  const fed = feedingAt(t) ?? log.value.feeds.find((one) => Math.abs(one.t - t) < 0.12 && one.t <= now.value)
  const changed = log.value.diapers.find((one) => Math.abs(one.t - t) < 0.08 && one.t <= now.value)
  const sleep = sleepAt(t)
  const more = fed ? feedWords(fed) : changed ? diaperWords(changed) : sleep ? `Asleep since ${clock(sleep.from)}` : `Awake since ${clock(awakeSince(t))}`
  return { lead, mins: 0, ago: false, time: clockTime(t), more }
}

export const say = said((): Say => {
  if (back.value > 0.01) return lookingBack(at.value)
  const t = now.value
  const one = lastFeed(t)
  if (!one) return { lead: 'Whenever you’re ready', mins: 0, ago: false, more: '' }
  const mins = between(one.t, t)
  if (endOf(one) > t) return { lead: 'Feeding', mins, ago: false, more: one.both ? `${side[one.how]}, after the ${one.how === 'left' ? 'right' : 'left'}` : side[one.how] }
  return { lead: 'Fed', mins, ago: true, more: feedWords(one) }
})
// The same in pieces, for the looks that set the numbers large and their units small
export interface Piece { n: string; unit: string }
export function numbers(s: Pick<Say, 'mins' | 'ago' | 'time'>): Piece[] {
  if (s.time) return [{ n: s.time.split(' ')[0]!, unit: s.time.split(' ')[1]! }]
  if (!s.mins && s.ago) return [{ n: 'Now', unit: '' }]
  return inPieces(s.mins)
}
export function inPieces(mins: number): Piece[] {
  const [h, m] = [Math.floor(mins / 60), mins % 60]
  return [...(h ? [{ n: String(h), unit: 'h' }] : []), ...(m || !h ? [{ n: String(m), unit: 'min' }] : [])]
}
export const bigWords = (s: Say) => s.time ?? (s.ago ? ago(s.mins) : s.mins ? long(s.mins) : 'Just started')

export const sleepSays = said(() => {
  const one = asleep.value
  return { asleep: !!one, mins: between(one ? one.from : awakeSince(now.value), now.value) }
})
export const diaperSays = said(() => ({ mins: between(lastDiaper(now.value)?.t ?? 0, now.value) }))
export const feedSays = said(() => {
  const one = feeding.value
  if (one) return { running: true, side: one.how === 'left' ? 'left' : 'right', small: `${side[one.how]}, ${long(between(one.t, now.value))}` } as const
  const next = nextSide.value
  return { running: false, side: next, small: `${next === 'left' ? 'Right' : 'Left'} was last` } as const
})

export const roomSays = said(() => {
  const h = hourOf(now.value)
  return { degrees: h >= 8 && h < 21 ? 71 : h >= 2 && h < 7 ? 69 : 70, air: 'Fresh' }
})
export const note = { who: 'Ash', says: 'Bottle’s in the fridge door.' }
export const clockSays = computed(() => clockTime(now.value))
export const nightSays = computed(() => (night.value ? 'night' : 'day'))

export interface Fix { name: string; label?: string; act: () => void }

export function receiptSays(one: Receipt): { title: string; small: string; fixes: Fix[] } {
  if (one.removed) return { title: 'Removed', small: small(receiptSays({ ...one, removed: undefined }).title), fixes: [{ name: 'Put back', act: putBack }] }
  const all = log.value
  const last: Fix = { name: 'Undo', act: undo }
  const sooner: Fix = { name: '5 min earlier', act: earlier }
  const from = (t: number) => `from ${clockTime(t)}`
  if (one.did === 'diaper') {
    const it = all.diapers.find((two) => two.id === one.id)
    if (!it) return { title: 'Diaper', small: clockTime(one.at), fixes: [last] }
    const add: Fix[] = !it.dirty ? [{ name: 'Dirty too', act: () => also('dirty') }] : !it.wet ? [{ name: 'Wet too', act: () => also('wet') }] : []
    return { title: diaperWords(it), small: clockTime(it.t), fixes: [...add, last] }
  }
  if (one.did === 'asleep' || one.did === 'woke') {
    const it = all.sleeps.find((two) => two.id === one.id)
    if (one.did === 'asleep') return { title: 'Asleep', small: from(it?.from ?? one.at), fixes: [sooner, last] }
    return { title: `Slept ${long(it ? between(it.from, it.to) : 0)}`, small: `until ${clockTime(one.at)}`, fixes: [{ name: 'Still asleep', act: carryOn }] }
  }
  if (one.did === 'other') return { title: all.others.find((two) => two.id === one.id)?.name ?? 'Entry', small: clockTime(one.at), fixes: [last] }
  const it = all.feeds.find((two) => two.id === one.id)
  if (one.did === 'bottle') {
    return {
      title: `Bottle, ${ounces(it?.oz)}`, small: clockTime(one.at),
      fixes: [{ name: '−', label: 'Half an ounce less', act: () => pour(-0.5) }, { name: '+', label: 'Half an ounce more', act: () => pour(0.5) }, last],
    }
  }
  const where = it?.both ? 'both sides' : it?.how === 'left' ? 'left side' : 'right side'
  if (one.did === 'stopped') return { title: `Fed ${long(it ? lasted(it) : 1)}`, small: where, fixes: [{ name: 'Keep going', act: carryOn }] }
  const which = it?.how === 'left' ? 'Left side' : 'Right side'
  return { title: which, small: from(one.did === 'switched' ? one.at : it?.t ?? one.at), fixes: one.did === 'switched' ? [last] : [sooner, last] }
}

export const receiptWords = said(() => {
  const one = receipt.value
  if (!one) return {}
  const { title, small } = receiptSays(one)
  return { title, small }
})
