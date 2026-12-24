// What was just written down for each child, until the next entry. The slot shows it with its quick fixes.
import { computed, effect, signal, untracked } from '@preact/signals'
import { childrenOf, partsBetween, type Entry, type Outcome, type Receipt as Undoing, type WayToFeed } from '../../core/index.ts'
import { nameOfChild, numberInView, several, shelves, twoRows } from '../../children.ts'
import { canJoin } from '../../day/children.ts'
import { isFamilys } from '../../day/log.ts'
import { clover, local, logFor, me, now, people } from '../../state.ts'
import { together } from '../../words/children.ts'
import { receiptSay, type Did } from '../../words/receipt.ts'

export interface Receipt {
  did: Did
  id: string
  entry: Entry // As it was then. One that's removed leaves the lists, so this is what's left to show.
  undo: Undoing
  made: number // By the phone's own running clock, in milliseconds
  asleep: boolean
  removed?: boolean
  taught?: Taught | undefined
  along?: Promise<Outcome> | undefined // What the same tap saved as well: Undo takes back both.
  steps?: readonly Step[] // What its buttons changed since. Undo takes back the last one.
}
// Three taps on "+½ oz" are one step.
export interface Step {
  what: string
  undo: Undoing
  asleep: boolean // As it was before
}
export interface Taught {
  was: WayToFeed
  is: WayToFeed
}
// One for each child, so that a quick tap for one of them doesn't take away what another one's can still put right
export const receipts = signal<ReadonlyMap<number, Receipt>>(new Map())
// Whose the slot shows: that of whoever is in the picture, or a newer one of somebody who has no shelf there
export const numberInSlot = computed(() => {
  const here = numberInView.value
  const all = [...receipts.value].filter(([number]) => number === here || !shelves.value.some((one) => one.number === number))
  return all.sort(([, a], [, b]) => b.made - a.made)[0]?.[0] ?? here
})
export const receipt = computed(() => receipts.value.get(numberInSlot.value))
export function leaveReceipt(number: number, one: Receipt | undefined) {
  const all = new Map(receipts.value)
  if (one) all.set(number, one)
  else all.delete(number)
  receipts.value = all
}
// The family's own things stand wherever this phone is.
export const placeFor = (one: Entry) => (isFamilys(one) || childrenOf(one).includes(numberInView.value) ? numberInView.value : childrenOf(one)[0]!)
export const entryOf = (one: Receipt | undefined) => one && (clover.entries.value.get(one.id)?.entry ?? one.entry)
export const receiptEntry = computed(() => entryOf(receipt.value))

// Why the last tap did nothing
export const refusal = signal<{ words: string; made: number } | undefined>()
// Which side? The feed counts from the tap that asked.
export const asking = signal<{ at: number; of: number } | undefined>()

export const running = () => performance.now()
const older = (one: Receipt, seconds: number) => running() - one.made > seconds * 1000

// Clover usually answers within a moment, so where an entry is kept is only said after that.
const settled = signal(0)
export function made() {
  const time = running()
  setTimeout(() => (settled.value = time), 1200)
  return time
}

// Who else could have had the same just now
export function tooFor(number: number): number | undefined {
  const one = receipts.value.get(number)
  const entry = entryOf(one)
  if (!one || !entry || one.removed || isFamilys(entry) || childrenOf(entry).length > 1) return undefined
  return shelves.value.find((other) => other.number !== number && canJoin(one.did, entry, logFor(other.number), now.value))?.number
}

// Just like it, a few minutes before, by the same person: a second one, or one tap too many
const sameAgo = 600
const hasTwin = (one: Entry) => (one.kind === 'bottle' || one.kind === 'tube' || one.kind === 'diaper') && [...clover.entries.value.values()].some(({ entry: two }) =>
  two.id !== one.id && two.kind === one.kind && !two.removed && two.at <= one.at && one.at - two.at < sameAgo && (two.by ?? me.value) === (one.by ?? me.value)
  && childrenOf(two).some((n) => childrenOf(one).includes(n)) && (one.kind !== 'diaper' || two.kind !== 'diaper' || one.d.what === two.d.what))

// `beside` where their name already stands right beside it
export function wordsFor(number: number, beside = false) {
  const one = receipts.value.get(number)
  const entry = entryOf(one)
  if (!one || !entry) return undefined
  const too = tooFor(number)
  const save = clover.entries.value.get(one.id)?.save
  const item = entry.kind === 'custom' ? clover.entries.value.get(entry.d.what ?? '')?.entry : undefined
  return receiptSay({
    did: one.did, entry, removed: one.removed, asleep: one.asleep, undoes: one.steps?.length ? 'step' : !one.removed && partsBetween(one.undo.after, entry).length ? 'all' : undefined,
    ...(hasTwin(entry) ? { another: true } : {}), ...(entry.kind === 'heart' || entry.kind === 'turn' ? { to: together(people.value.flatMap(({ number, name }) => (number === me.value ? [] : name))) } : {}),
    save: save === 'waiting' && (fixing.value || settled.value < one.made) ? undefined : save, itemName: item?.kind === 'item' ? item.d.name ?? '' : '',
    ...(several.value && !beside && !isFamilys(entry) ? { name: together(childrenOf(entry).map(nameOfChild)), onShelf: shelves.value.length > 1 && !twoRows.value } : {}),
    ...(too ? { too: nameOfChild(too) } : {}),
  }, local.value, now.value)
}
export const receiptWords = computed(() => wordsFor(numberInSlot.value))

// Said once by a screen reader, when it's known where the entry is.
export const announced = computed(() => {
  if (refusal.value) return refusal.value.words
  const words = receiptWords.value
  const one = receipt.value
  if (!words || !one || (several.value && running() - one.made > 10000)) return ''
  const known = one.removed || settled.value >= one.made || clover.entries.value.get(one.id)?.save === 'saved'
  return known ? `${words.title}, ${words.small}.` : ''
})

// While one of its buttons is at work, a receipt stays.
export const fixing = signal(false)

// After a minute it makes room for whatever else there is to say. A pinned note is there itself, a moment later.
export const isNew = computed(() => {
  void now.value
  const one = receipt.value
  const entry = receiptEntry.value
  return !!one && !older(one, entry?.kind === 'note' && entry.d.pinned && !one.removed ? 6 : 60)
})

// The receipt stays until the next entry, and for ten minutes at most. It also goes when the other parent stopped, went on
// with, took or removed what it's about, because then its buttons no longer fit.
export function forgetReceipts() {
  effect(() => {
    void now.value
    for (const [number, one] of receipts.peek()) if (older(one, 600)) leaveReceipt(number, undefined)
  })
  // Whoever turns to another child shouldn't find an old one there that looks as if it was just saved.
  effect(() => {
    void numberInView.value
    untracked(() => {
      for (const [number, one] of receipts.value) if (older(one, 60)) leaveReceipt(number, undefined)
    })
  })
  effect(() => {
    if (fixing.value) return
    for (const [number, one] of receipts.value) {
      if (one.removed) continue
      const entry = clover.entries.value.get(one.id)?.entry
      const [began, ended] = [['started', 'switched', 'asleep'].includes(one.did), ['stopped', 'woke'].includes(one.did)]
      const over = !entry || (began && !entry.running) || (ended && entry.running) || (entry.kind === 'turn' && !!entry.d.takenAt)
      const theirs = over || isFamilys(entry) || childrenOf(entry).includes(number) ? undefined : childrenOf(entry)[0]!
      if (over || theirs) leaveReceipt(number, undefined)
      if (theirs) leaveReceipt(theirs, one) // It was the other one's all along.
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
