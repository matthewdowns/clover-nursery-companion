// What the buttons do: each writes one entry at once, and the receipt can fix it.
import type { Details, Entry, Kind, NewEntry, Outcome, Side } from '../../core/index.ts'
import { asChosen, endFor, nextSideFor, numberInView } from '../../children.ts'
import { lastMilk, ofUsAll, otherSide, sideOf } from '../../day/log.ts'
import { asleep, back, clover, family, feeding, items, log, night, theChild, tick } from '../../state.ts'
import { crying } from '../../words/more.ts'
import type { Did } from '../../words/receipt.ts'
import { refused } from '../../words/trouble.ts'
import { fix } from './fixes.ts'
import { asking, entryOf, leaveReceipt, made, placeFor, receipts, refusal, running, type Taught } from './receipts.ts'

export * from './fixes.ts'
export * from './receipts.ts'

// Two taps on one button in a moment are one. On two children's buttons they're two.
let last = { on: '', time: 0 }
export const letTwice = () => { last = { on: '', time: 0 } }
function twice(button: string) {
  const on = `${button} ${numberInView.value}`
  const time = running()
  const again = last.on === on && time - last.time < 1500
  if (!again) last = { on, time }
  return again
}

export async function keep(did: Did, work: Promise<Outcome>, taught?: Taught, along?: Promise<Outcome>): Promise<Outcome> {
  const number = numberInView.value // Until Clover has it, somebody may have turned to the other one.
  const done = await work
  if (asking.value?.of === number) asking.value = undefined
  if (done.ok) {
    tick()
    back.value = 0
    refusal.value = undefined
    leaveReceipt(placeFor(done.receipt.after), { did, id: done.id, entry: done.receipt.after, undo: done.receipt, made: made(), taught, along })
    if (!night.value) navigator.vibrate?.(10)
  } else {
    refusal.value = { words: refused(done), made: running() }
  }
  return done
}

export const add = <K extends Kind>(did: Did, kind: K, entry: Omit<Partial<Entry>, 'kind' | 'd'> & { d?: Details[K] }, taught?: Taught) =>
  keep(did, clover.log({ ...theChild(), ...entry, kind } as NewEntry), taught)

// ---- Feeds ----

// The first feeds tell Clover how this baby is fed. Settings has the same choice.
function remember(how: 'breast' | 'bottle' | 'tube'): Taught | undefined {
  const { feeds: was } = family.value
  const is = was === 'see' ? how : was === 'bottle' && how === 'breast' ? 'both' : was
  if (is === was || clover.state.value.you?.role !== 'parent') return undefined
  void clover.share('family', { feeds: is })
  return { was, is }
}

// `suggested` when it was Clover who named the side. Without an amount, a bottle has the last one's.
export function feed(how: Side | 'bottle' | 'tube', suggested = false, typed?: number) {
  if (twice('feed')) return
  const asked = asking.value?.of === numberInView.value ? asking.value : undefined
  const at = asked?.at ?? clover.now()
  if (how === 'left' || how === 'right') {
    const assumed = suggested && nextSideFor(numberInView.value) === how ? { assumed: ['sides'] } : {}
    return add('started', 'breast', { at, running: true, d: { sides: [{ side: how, at }] }, ...assumed }, remember('breast'))
  }
  const { ml = undefined, contents } = lastMilk(log.value, how, at)
  const d = { ...((typed ?? ml) === undefined ? {} : { ml: typed ?? ml }), ...(contents ? { contents } : {}) } as Details['bottle']
  const assumed = Object.keys(d).filter((one) => one !== 'ml' || typed === undefined)
  return add('bottle', how, { at, d, ...(assumed.length ? { assumed } : {}) }, remember(how))
}

// What a form saves. Breast and bottle both stay on the form for a family that hasn't said how they feed: the first
// breastfeed tells Clover that the lights are of use, and nothing is ever taken off.
export async function logThis(entry: NewEntry): Promise<Outcome> {
  const { kind } = entry
  const did: Did = kind === 'bottle' || kind === 'tube' ? 'bottle' : kind === 'diaper' ? 'diaper' : !entry.running ? 'other' : kind === 'sleep' ? 'asleep' : 'started'
  const { feeds: was } = family.value
  const taught = was === 'see' && kind === 'breast' && clover.state.value.you?.role === 'parent' ? { was, is: 'both' as const } : undefined
  const done = await keep(did, clover.log({ ...theChild(), ...entry } as NewEntry), taught)
  if (done.ok && taught) void clover.share('family', { feeds: taught.is })
  letTwice()
  return done
}

// How much it was, typed afterwards
export async function setAmount(id: string, ml: number, was?: Entry) {
  const done = await clover.edit(id, { d: { ml } }, was)
  refusal.value = done.ok ? undefined : { words: refused(done), made: running() }
  if (!done.ok) return
  tick()
  for (const [number, one] of receipts.value) if (one.id === id) leaveReceipt(number, { ...one, made: made() }) // It's new again.
}

export function stopFeed() {
  const one = feeding.value
  if (one && !twice('feed')) return keep('stopped', endFor(one, numberInView.value))
}

export function switchSide() {
  const one = feeding.value
  const side = one && sideOf(one)
  if (one && !twice('switch')) return keep('switched', clover.switchSide(one.id, side ? otherSide(side) : 'left'))
}

// ---- Diapers, sleep and the rest ----

export function diaper(what: 'wet' | 'dirty') {
  const number = numberInView.value
  const mine = receipts.value.get(number)
  const had = mine?.did === 'diaper' && !mine.removed && running() - mine.made < 10000 ? entryOf(mine) : undefined
  // Wet and then Dirty right after it is one diaper.
  if (had?.kind === 'diaper' && had.d.what !== what && had.d.what !== 'both') return fix(what === 'wet' ? 'wetToo' : 'dirtyToo', number)
  if (!twice(what)) return add('diaper', 'diaper', { d: { what } })
}

export function fallAsleep() {
  if (!twice('sleep')) return add('asleep', 'sleep', { running: true })
}

export function wakeUp() {
  const one = asleep.value
  if (one && !twice('sleep')) return keep('woke', endFor(one, numberInView.value))
}

export const stop = (one: Entry) => { if (!twice(`stop ${one.id}`)) return keep('stopped', clover.stop(one.id)) }
export async function other(entry: NewEntry) {
  const done = await keep('other', clover.log({ ...(ofUsAll.has(entry.kind) ? {} : theChild()), ...entry } as NewEntry))
  if (done.ok && entry.running) twice(`stop ${done.id}`) // Its End takes the place of its Start.
  return done
}

// Crying is one of the family's own kinds. The first tap makes it.
export async function cry(): Promise<void> {
  let what = items.value.find((one) => one.symbol === 'crying')?.id
  if (!what) {
    const made = await clover.log({ kind: 'item', d: { name: crying, symbol: 'crying', timed: true } })
    if (made.ok) what = made.id
  }
  if (what) void other({ kind: 'custom', running: true, d: { what }, ...asChosen('custom') })
}
