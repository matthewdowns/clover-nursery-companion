// What was just written down for each child, until the next entry. The slot shows it with its quick fixes.
import { computed, effect, signal, untracked } from '@preact/signals'
import { childrenOf, isFeed, partsBetween, type Entry, type Outcome, type Receipt as Undoing, type WayToFeed } from '../../core/index.ts'
import { nameOfChild, numberInView, several, shelves, twoRows } from '../../children.ts'
import { canJoin } from '../../day/children.ts'
import { during, endOf, isFamilys, lastOf, type Log } from '../../day/log.ts'
import { canChange, clover, entries, local, logFor, may, now } from '../../state.ts'
import { together } from '../../words/children.ts'
import { details } from '../../words/entries.ts'
import { goesOnAnew, receiptSay, type Did } from '../../words/receipt.ts'
import { others } from '../us/who.ts'

export interface Receipt {
  did: Did
  id: string
  entry: Entry // As it was then. One that's removed leaves the lists, so this is what's left to show.
  undo: Undoing
  made: number // By the phone's own running clock, in milliseconds
  removed?: boolean
  taught?: Taught | undefined
  along?: Promise<Outcome> | undefined // What the same tap saved as well: Undo takes back both.
  among?: readonly Receipt[] // All that were added on the page for past entries. This is the last of them.
  slept?: string // The sleep that one of its buttons ended
  steps?: readonly Step[] // What its buttons changed since. Undo takes back the last one.
}
// What this phone did, and never what the other parent did in between.
export interface Step {
  what: string
  undo: Undoing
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
// Three taps on "+½ oz" are taken back together, unless the other parent changed something between them.
export function stepped({ steps = [] }: Receipt, what: string, undo: Undoing): Pick<Receipt, 'steps'> {
  const last = steps.at(-1)
  if (last?.what !== what || partsBetween(last.undo.after, undo.before!).length) return { steps: [...steps, { what, undo }] }
  const { before } = last.undo // And if it's as it was before them, there's nothing to take back.
  return { steps: [...steps.slice(0, -1), ...(partsBetween(before!, undo.after).length ? [{ what, undo: { ...undo, before } }] : [])] }
}
// Whether Undo would find nothing to take back, because somebody changed all of it since, or Clover refused it. What
// this phone changed a moment ago is about to become a step of its own.
function isOver({ id, before, after }: Undoing) {
  const { entry, save } = clover.entries.value.get(id) ?? {}
  const since = entry && partsBetween(after, entry)
  return save !== 'waiting' && (!since || partsBetween(before!, after).every((part) => since.includes(part)))
}
const goesOn = ({ steps = [] }: Receipt) => steps.some(({ what }) => what === 'goOn')
// The family's own things stand wherever this phone is.
export const placeFor = (one: Entry) => (isFamilys(one) || childrenOf(one).includes(numberInView.value) ? numberInView.value : childrenOf(one)[0]!)
export const entryOf = (one: Receipt | undefined) => one && (clover.entries.value.get(one.id)?.entry ?? one.entry)
export const receiptEntry = computed(() => entryOf(receipt.value))

// Why the last tap did nothing
export const refusal = signal<{ words: string; made: number; fine?: boolean } | undefined>() // Or, if `fine`, that there was nothing to save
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
  if (!one || !entry || one.removed || goesOn(one) || isFamilys(entry) || childrenOf(entry).length > 1) return undefined
  return shelves.value.find((other) => other.number !== number && canJoin(one.did, entry, logFor(other.number), now.value))?.number
}

// When there was one just like it: a bottle within the hour, or a diaper a few minutes ago. It's a second one, or one tap too many.
function lastLike(one: Entry): number | undefined {
  const within = one.kind === 'bottle' || one.kind === 'tube' ? 3600 : one.kind === 'diaper' ? 600 : 0
  const all = within ? [...clover.entries.value.values()].map(({ entry }) => entry).filter((two) =>
    two.id !== one.id && two.kind === one.kind && !two.removed && two.at <= one.at && one.at - two.at < within
    && childrenOf(two).some((n) => childrenOf(one).includes(n)) && (one.kind !== 'diaper' || two.kind !== 'diaper' || one.d.what === two.d.what)) : []
  return all.length ? Math.max(...all.map((two) => two.at)) : undefined
}
// Nobody starts before the one before it ended.
export function earliestOf(one: Entry, { sleeps, feeds }: Log): number {
  const list: readonly Entry[] = one.kind === 'sleep' ? sleeps : isFeed(one.kind) ? feeds : []
  const had = lastOf(list.filter((two) => two.id !== one.id), one.at)
  return had ? endOf(had) : 0
}
// Whoever gets these is awake, or nearly always.
const wakes = (one: Entry) => isFeed(one.kind) || ['diaper', 'solids', 'bath', 'tummy'].includes(one.kind)
export const sleepOver = (one: Entry, { sleeps }: Log) => {
  const slept = wakes(one) && one.end === undefined ? during(sleeps, now.value) : undefined
  return slept && slept.at <= one.at ? slept : undefined
}

// `beside` where their name already stands right beside it
export function wordsFor(number: number, beside = false) {
  const one = receipts.value.get(number)
  const entry = entryOf(one)
  if (!one || !entry) return undefined
  const [too, log] = [tooFor(number), logFor(number)]
  const all = clover.entries.value
  const sleep = all.get(one.slept ?? '')
  const slept = sleep?.entry.running ? undefined : sleep
  const saves = [all.get(one.id)?.save, slept?.save]
  const save = (['notSaved', 'waiting', 'saved'] as const).find((is) => saves.includes(is))
  const item = entry.kind === 'custom' ? all.get(entry.d.what ?? '')?.entry : undefined
  const isGone = one.removed && entry.kind === 'visit'
  const sizes = isGone && entries.value.find((each) => each.kind === 'growth' && each.d.visit === entry.id)
  const words = receiptSay({
    did: one.did, entry, removed: one.removed, asleep: !!sleepOver(entry, log), woken: !!slept, steps: one.steps?.map(({ what }) => what) ?? [], last: lastLike(entry), earliest: earliestOf(entry, log),
    ...(!one.removed && !one.steps?.length && partsBetween(one.undo.after, entry).length ? { changed: true } : {}), ...(entry.kind === 'heart' || entry.kind === 'turn' ? { to: together(others.value.map((one) => one.name)) } : entry.kind === 'note' && may.value ? { to: 'the parents' } : {}),
    save: save === 'waiting' && (fixing.value || settled.value < one.made) ? undefined : save, itemName: item?.kind === 'item' ? item.d.name ?? '' : '',
    ...(several.value && !beside && !isFamilys(entry) ? { name: together(childrenOf(entry).map(nameOfChild)), onShelf: shelves.value.length > 1 && !twoRows.value } : {}),
    ...(too ? { too: nameOfChild(too) } : {}), ...(one.among ? { among: one.among.filter(({ id }) => all.has(id)).length } : {}), ...(sizes ? { left: details(sizes, now.value, local.value) } : isGone && one.along ? { left: '' } : {}),
  }, local.value, now.value)
  // A helper may stop what a parent started, and no more.
  return canChange(entry) ? words : { ...words, fixes: words.fixes.filter(({ act }) => act === 'goOn' || act === 'undo').map((fix) => (fix.act === 'goOn' ? { ...fix, name: goesOnAnew(entry) } : fix)) }
}
export const receiptWords = computed(() => wordsFor(numberInSlot.value))

// Said once by a screen reader, when it's known where the entry is.
export const announced = computed(() => {
  if (refusal.value) return refusal.value.words
  const words = receiptWords.value
  const one = receipt.value
  if (!words || !one || fixing.value || (several.value && running() - one.made > 10000)) return ''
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
  // What this phone changes on its page can be taken back here too.
  clover.acted = (undo) => {
    if (fixing.peek() || !undo.before || undo.before.removed || undo.after.removed) return
    const what = partsBetween(undo.before, undo.after).join()
    for (const [number, one] of receipts.peek()) if (what && one.id === undo.id && !one.removed) leaveReceipt(number, { ...one, ...stepped(one, what, undo) })
  }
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
      const last = one.steps?.at(-1)
      const [began, ended] = [goesOn(one) || ['started', 'switched', 'asleep'].includes(one.did), !goesOn(one) && ['stopped', 'woke'].includes(one.did)]
      // A change that somebody else changed again says nothing that's still true.
      const undone = !last && ['changed', 'switched'].includes(one.did) && isOver(one.undo)
      const over = !entry || (began && !entry.running) || (ended && entry.running) || (entry.kind === 'turn' && !!entry.d.takenAt) || undone
      const theirs = over || isFamilys(entry) || childrenOf(entry).includes(number) ? undefined : childrenOf(entry)[0]!
      // Of several, the one before it takes the place of one that was deleted on its page.
      const before = entry ? undefined : one.among?.findLast(({ id }) => clover.entries.value.has(id))
      if (over || theirs) leaveReceipt(number, before && { ...before, made: one.made, among: one.among })
      if (theirs) leaveReceipt(theirs, one) // It was the other one's all along.
      if (last && !over && !theirs && isOver(last.undo)) leaveReceipt(number, { ...one, steps: one.steps!.slice(0, -1) })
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
