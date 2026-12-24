// Changing and removing what's on the log. New entries go through Today's own `other`, which leaves the receipt.
import type { Entry, EntrySet } from '../../core/index.ts'
import { clover, tick } from '../../state.ts'
import { refused } from '../../words/trouble.ts'
import { leaveReceipt, made, placeFor, refusal } from '../today/acts.ts'

export async function change(id: string, set: EntrySet) {
  const done = await clover.edit(id, set)
  refusal.value = done.ok ? undefined : { words: refused(done), made: performance.now() }
  if (done.ok) tick()
  return done.ok
}

// Something that was there already, from a page that closes on Save. The receipt takes back only that. `about` says what
// was done, if it isn't clear from what it is.
export async function rewrite(entry: Entry, set: EntrySet, about?: string) {
  const done = await clover.edit(entry.id, set)
  if (done.ok) leaveReceipt(placeFor(done.receipt.after), { did: 'changed', about, id: entry.id, entry: done.receipt.after, undo: done.receipt, made: made(), asleep: false })
  refusal.value = done.ok ? undefined : { words: refused(done), made: performance.now() }
  if (done.ok) tick()
  return done.ok
}

// It leaves the same receipt as Undo does, with "Put back".
export async function takeAway(entry: Entry) {
  const done = await clover.remove(entry.id)
  if (done.ok) leaveReceipt(placeFor(entry), { did: 'other', id: entry.id, entry, undo: done.receipt, made: performance.now(), asleep: false, removed: true })
  refusal.value = done.ok ? undefined : { words: refused(done), made: performance.now() }
}
