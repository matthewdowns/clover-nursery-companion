// What the buttons do: each writes one entry at once, and the receipt can fix it.
import { batch, computed, effect, signal } from '@preact/signals'
import { childrenOf, stepVolume, type Details, type Entry, type Kind, type NewEntry, type Outcome, type Receipt as Undoing, type Side, type WayToFeed } from '../../core/index.ts'
import { nameOfChild, numberInView, several, shelves, turnTo } from '../../children.ts'
import { canJoin } from '../../day/children.ts'
import { during, endOf, isFamilys, lastMilk, lastOf, nextSide, otherSide, sideOf, type Log } from '../../day/log.ts'
import { asleep, back, canChange, childIn, clover, family, feeding, local, log, logFor, now, off, theChild, tick } from '../../state.ts'
import { together } from '../../words/children.ts'
import { receiptSay, type Did, type FixAct } from '../../words/receipt.ts'
import { refused } from '../../words/trouble.ts'

export interface Receipt {
  did: Did
  id: string
  entry: Entry // As it was then. One that's removed leaves the lists, so this is what's left to show.
  undo: Undoing
  made: number // By the phone's own running clock, in milliseconds
  asleep: boolean
  removed?: boolean
  taught?: Taught | undefined
}
interface Taught {
  was: WayToFeed
  is: WayToFeed
}
// One for each child, so that a quick tap for one of them doesn't take away what another one's can still put right
export const receipts = signal<ReadonlyMap<number, Receipt>>(new Map())
export const receipt = computed(() => receipts.value.get(numberInView.value))
export function leaveReceipt(number: number, one: Receipt | undefined) {
  const all = new Map(receipts.value)
  if (one) all.set(number, one)
  else all.delete(number)
  receipts.value = all
}
// The family's own things stand wherever this phone is.
export const placeFor = (one: Entry) => (isFamilys(one) || childrenOf(one).includes(numberInView.value) ? numberInView.value : childrenOf(one)[0]!)
const entryOf = (one: Receipt | undefined) => one && (clover.entries.value.get(one.id)?.entry ?? one.entry)
export const receiptEntry = computed(() => entryOf(receipt.value))

// Why the last tap did nothing
export const refusal = signal<{ words: string; made: number } | undefined>()
// Which side? The feed counts from the tap that asked.
export const asking = signal<{ at: number } | undefined>()

const running = () => performance.now()

// Clover usually answers within a moment, so where an entry is kept is only said after that.
const settled = signal(0)
function made() {
  const time = running()
  setTimeout(() => (settled.value = time), 1200)
  return time
}

// Who else could have had the same just now
function tooFor(number: number): number | undefined {
  const one = receipts.value.get(number)
  const entry = entryOf(one)
  if (!one || !entry || one.removed || isFamilys(entry) || childrenOf(entry).length > 1) return undefined
  return shelves.value.find((other) => other.number !== number && canJoin(one.did, entry, logFor(other.number), now.value))?.number
}

// `beside` where their name already stands right beside it
export function wordsFor(number: number, beside = false) {
  const one = receipts.value.get(number)
  const entry = entryOf(one)
  if (!one || !entry) return undefined
  const too = tooFor(number)
  const save = clover.entries.value.get(one.id)?.save
  const item = entry.kind === 'custom' ? clover.entries.value.get(entry.d.what ?? '')?.entry : undefined
  return receiptSay({
    did: one.did, entry, removed: one.removed, asleep: one.asleep,
    save: save === 'waiting' && settled.value < one.made ? undefined : save, itemName: item?.kind === 'item' ? item.d.name ?? '' : '',
    ...(several.value && !beside && !isFamilys(entry) ? { name: together(childrenOf(entry).map(nameOfChild)), onShelf: shelves.value.length > 1 } : {}),
    ...(too ? { too: nameOfChild(too) } : {}),
  }, local.value)
}
export const receiptWords = computed(() => wordsFor(numberInView.value))

// Said once by a screen reader, when it's known where the entry is.
export const announced = computed(() => {
  if (refusal.value) return refusal.value.words
  const words = receiptWords.value
  const one = receipt.value
  if (!words || !one) return ''
  const known = one.removed || settled.value >= one.made || clover.entries.value.get(one.id)?.save === 'saved'
  return known ? `${words.title}, ${words.small}.` : ''
})

// Two taps on one button in a moment are one. On two children's buttons they're two.
let last = { on: '', time: 0 }
function twice(button: string) {
  const on = `${button} ${numberInView.value}`
  const time = running()
  const again = last.on === on && time - last.time < 1500
  if (!again) last = { on, time }
  return again
}

async function keep(did: Did, work: Promise<Outcome>, taught?: Taught): Promise<Outcome> {
  const number = numberInView.value // Until Clover has it, somebody may have turned to the other one.
  const slept = !!asleep.value && !off.value.has('sleep')
  const done = await work
  asking.value = undefined
  if (done.ok) {
    tick()
    back.value = 0
    refusal.value = undefined
    leaveReceipt(number, { did, id: done.id, entry: done.receipt.after, undo: done.receipt, made: made(), asleep: slept && did === 'started', taught })
    navigator.vibrate?.(8)
  } else {
    refusal.value = { words: refused(done), made: running() }
  }
  return done
}

const add = <K extends Kind>(did: Did, kind: K, entry: Omit<Partial<Entry>, 'kind' | 'd'> & { d?: Details[K] }, taught?: Taught) =>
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
  const at = asking.value?.at ?? clover.now()
  if (how === 'left' || how === 'right') {
    const assumed = suggested && nextSide(log.value, now.value) === how ? { assumed: ['sides'] } : {}
    return add('started', 'breast', { at, running: true, d: { sides: [{ side: how, at }] }, ...assumed }, remember('breast'))
  }
  const { ml = undefined, contents } = lastMilk(log.value, how, at)
  const d = { ...((typed ?? ml) === undefined ? {} : { ml: typed ?? ml }), ...(contents ? { contents } : {}) } as Details['bottle']
  const assumed = Object.keys(d).filter((one) => one !== 'ml' || typed === undefined)
  return add('bottle', how, { at, d, ...(assumed.length ? { assumed } : {}) }, remember(how))
}

// How much it was, typed afterwards
export async function setAmount(id: string, ml: number) {
  const done = await clover.edit(id, { d: { ml } })
  refusal.value = done.ok ? undefined : { words: refused(done), made: running() }
  if (done.ok) tick()
}

export function stopFeed() {
  const one = feeding.value
  if (one && !twice('feed')) return keep('stopped', clover.stop(one.id))
}

export function switchSide() {
  const one = feeding.value
  const side = one && sideOf(one)
  if (one && !twice('switch')) return keep('switched', clover.switchSide(one.id, side ? otherSide(side) : 'left'))
}

// ---- Diapers, sleep and the rest ----

export function diaper(what: 'wet' | 'dirty') {
  const had = receipt.value?.did === 'diaper' && !receipt.value.removed && running() - receipt.value.made < 10000 ? receiptEntry.value : undefined
  // Wet and then Dirty right after it is one diaper.
  if (had?.kind === 'diaper' && had.d.what !== what && had.d.what !== 'both') return fix(what === 'wet' ? 'wetToo' : 'dirtyToo')
  if (!twice(what)) return add('diaper', 'diaper', { d: { what } })
}

export function fallAsleep() {
  if (!twice('sleep')) return add('asleep', 'sleep', { running: true })
}

export function wakeUp() {
  const one = asleep.value
  if (one && !twice('sleep')) return keep('woke', clover.stop(one.id))
}

export const stop = (one: Entry) => { if (!twice('stop')) return keep('stopped', clover.stop(one.id)) }
export const other = (entry: NewEntry) => keep('other', clover.log({ ...(entry.kind === 'pump' ? {} : theChild()), ...entry } as NewEntry))

// ---- The receipt's fixes ----

const fixing = signal(false)

// Five minutes earlier, but never into the one before it
const before = (one: Entry, { sleeps, feeds }: Log) => {
  const list: readonly Entry[] = one.kind === 'sleep' ? sleeps : feeds
  const had = lastOf(list.filter((two) => two.id !== one.id), one.at)
  return Math.max(one.at - 300, Math.min(one.at, had ? endOf(had) : 0))
}

export async function fix(act: FixAct, number = numberInView.value): Promise<void> {
  const one = receipts.value.get(number)
  const entry = entryOf(one)
  if (!one || !entry) return
  const its = entry.child ? { child: entry.child } : childIn(number)
  last = { on: '', time: 0 }
  const again = async (work: Promise<Outcome>, change: Partial<Receipt> | null = {}) => {
    fixing.value = true
    const done = await work
    batch(() => {
      fixing.value = false
      refusal.value = done.ok ? undefined : { words: refused(done), made: running() }
      if (!done.ok) return
      tick()
      const still = receipts.value.get(number)
      if (still?.id === one.id) leaveReceipt(number, change ? { ...still, ...change } : undefined)
    })
  }
  switch (act) {
    // Taking back a new entry removes it. Taking back a stop or a switch only puts the timer back as it was.
    case 'undo':
      if (one.taught) void clover.share('family', { feeds: one.taught.was })
      return again(clover.undo(one.undo), one.undo.before ? null : { removed: true, entry })
    case 'putBack':
      if (one.taught) void clover.share('family', { feeds: one.taught.is })
      return again(clover.putBack(one.id), { removed: false, made: made() })
    // A helper may stop what a parent started, but never change it. So it goes on as a new one, right where it stopped.
    case 'keepGoing':
    case 'stillAsleep': return again(
      canChange(entry)
        ? clover.keepGoing(one.id)
        : clover.log({ ...its, kind: entry.kind, at: entry.end, running: true, d: entry.kind === 'sleep' ? entry.d : {} } as NewEntry), null)
    case 'dirtyToo':
    case 'wetToo': return again(clover.edit(one.id, { d: { what: 'both' } }))
    case 'earlier': return again(clover.startedAt(one.id, before(entry, logFor(number))))
    case 'endedEarlier': return again(clover.stoppedAt(one.id, Math.max(entry.at + 60, (entry.end ?? entry.at) - 300)))
    case 'less':
    case 'more': {
      if (entry.kind !== 'bottle' && entry.kind !== 'tube') return
      const step = act === 'more' ? 1 : -1
      return again(clover.edit(one.id, (is) => ({ d: { ml: stepVolume((is as typeof entry).d.ml ?? 0, step, clover.units.value) } })))
    }
    case 'endSleep': {
      const slept = during(logFor(number).sleeps, now.value)
      if (slept) return again(clover.stop(slept.id, Math.max(entry.at, slept.at)), { asleep: false })
      return
    }
    // The wrong button, or the wrong guess. It began when it began.
    case 'otherSide': {
      const side = entry.kind === 'breast' && sideOf(entry)
      if (side) return again(clover.edit(one.id, { d: { sides: [{ side: otherSide(side), at: entry.at }] } }))
      return
    }
    case 'aBottle': {
      const { ml, contents } = lastMilk(logFor(number), 'bottle', entry.at)
      const d = { ...(ml === undefined ? {} : { ml }), ...(contents ? { contents } : {}) }
      if ((await clover.undo(one.undo)).ok) await keep('bottle', clover.log({ ...its, kind: 'bottle', at: entry.at, d, ...(Object.keys(d).length ? { assumed: Object.keys(d) } : {}) } as NewEntry))
      return
    }
    case 'too': return joinIn(one, entry, tooFor(number))
  }
}

// "Lark too" writes an entry of Lark's own: at the breast it's the other side, and each of them has their own amount and end.
async function joinIn({ did }: Receipt, entry: Entry, number: number | undefined) {
  if (!number) return
  turnTo(number)
  const { feeds, sleeps } = logFor(number)
  const at = entry.at
  if (did === 'woke' || did === 'stopped') {
    const theirs = during<Entry>(did === 'woke' ? sleeps : feeds, now.value)
    if (theirs) await keep(did, clover.stop(theirs.id, Math.max(theirs.at, entry.end ?? now.value)))
  } else if (did === 'asleep') await add('asleep', 'sleep', { at, running: true })
  else if (entry.kind === 'breast') {
    const side = sideOf(entry)
    await add('started', 'breast', { at, running: true, d: side ? { sides: [{ side: otherSide(side), at }] } : {}, ...(side ? { assumed: ['sides'] } : {}) })
  } else if (entry.kind === 'diaper') await add('diaper', 'diaper', { at, d: entry.d.what ? { what: entry.d.what } : {} })
  else await add('bottle', entry.kind as 'bottle', { at, d: (entry as Entry<'bottle'>).d, assumed: Object.keys(entry.d) })
}

// ---- Questions ----

export const answered = signal<ReadonlyMap<string, number>>(new Map()) // By entry, until when it isn't asked again
export const answer = (id: string, until = Infinity) => { answered.value = new Map(answered.value).set(id, until) }

// The other phone logged it too. Theirs stays, with whatever only this one knew.
export async function sameOne(theirs: Entry) {
  const mine = receiptEntry.value
  if (!mine) return
  answer(mine.id)
  const d: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(mine.d)) if (!(key in theirs.d)) d[key] = value
  if (mine.kind === 'diaper' && theirs.kind === 'diaper' && mine.d.what && theirs.d.what !== mine.d.what) {
    d.what = !theirs.d.what || theirs.d.what === 'unknown' ? mine.d.what : mine.d.what === 'unknown' ? theirs.d.what : 'both'
  }
  const note = theirs.note ? {} : mine.note ? { note: mine.note } : {}
  if (Object.keys(d).length || note.note) await clover.edit(theirs.id, { ...note, ...(Object.keys(d).length ? { d } : {}) })
  const done = await clover.remove(mine.id)
  if (done.ok) leaveReceipt(placeFor(mine), undefined)
}

// The receipt stays until the next entry, or until nobody has looked for ten minutes. It also goes when the other parent
// stopped, went on with or removed what it's about, because then its buttons no longer fit.
export function forgetReceipts() {
  effect(() => {
    if (fixing.value) return
    for (const [number, one] of receipts.value) {
      if (one.removed) continue
      const entry = clover.entries.value.get(one.id)?.entry
      const [began, ended] = [['started', 'switched', 'asleep'].includes(one.did), ['stopped', 'woke'].includes(one.did)]
      if (!entry || (began && !entry.running) || (ended && entry.running)) leaveReceipt(number, undefined)
    }
  })
  let left = 0
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') left = running()
    else if (left && running() - left > 600000) {
      receipts.value = new Map()
      refusal.value = asking.value = undefined
    }
  })
}
