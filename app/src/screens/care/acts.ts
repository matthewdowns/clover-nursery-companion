// Changing and removing what's on the log. New entries go through Today's own `other`, which leaves the receipt.
import { partsBetween, type Entry, type EntrySet, type Outcome } from '../../core/index.ts'
import { clover, tick } from '../../state.ts'
import { noChanges } from '../../words/care.ts'
import { refused } from '../../words/trouble.ts'
import { leaveReceipt, made, placeFor, refusal } from '../today/acts.ts'

export async function change(id: string, set: EntrySet) {
  const done = await clover.edit(id, set)
  refusal.value = done.ok ? undefined : { words: refused(done), made: performance.now() }
  if (done.ok) tick()
  return done.ok
}

// Something that was there already. `was` is how it stood when its page was opened, so that what the other parent changes
// meanwhile isn't written over. The receipt says so once its page is closed, and takes back only that and what the same
// Save changed `along` with it.
export async function rewrite(was: Entry, set: EntrySet, along?: Promise<Outcome>, quiet = false) {
  const done = await clover.edit(was.id, set, was)
  if (done.ok && !quiet && partsBetween(done.receipt.before!, done.receipt.after).length) leaveReceipt(placeFor(done.receipt.after), { did: 'changed', id: was.id, entry: done.receipt.after, undo: done.receipt, made: made(), along })
  const same = done.ok && !along && !partsBetween(done.receipt.before!, done.receipt.after).length
  refusal.value = done.ok && !same ? undefined : { words: done.ok ? noChanges : refused(done), made: performance.now(), fine: same }
  if (done.ok) tick()
  return done
}

// It leaves the same receipt as Undo does, with "Restore". `along` is what the same tap deletes as well.
export async function takeAway(entry: Entry, along?: Promise<Outcome>) {
  const done = await clover.remove(entry.id)
  if (done.ok) leaveReceipt(placeFor(entry), { did: 'other', id: entry.id, entry, undo: done.receipt, made: performance.now(), removed: true, along })
  refusal.value = done.ok ? undefined : { words: refused(done), made: performance.now() }
}
