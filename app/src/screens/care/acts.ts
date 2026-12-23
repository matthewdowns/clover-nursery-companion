// Changing and removing what's on the log. New entries go through Today's own `other`, which leaves the receipt.
import type { Entry, EntrySet } from '../../core/index.ts'
import { child, clover, tick } from '../../state.ts'
import { refused } from '../../words/trouble.ts'
import { receipt, refusal } from '../today/acts.ts'

// Whose it is, when it isn't the first child's
export const theChild = () => (child.value && child.value.number !== 1 ? { child: [child.value.number] } : {})

export async function change(id: string, set: EntrySet) {
  const done = await clover.edit(id, set)
  refusal.value = done.ok ? undefined : { words: refused(done), made: performance.now() }
  if (done.ok) tick()
  return done.ok
}

// It leaves the same receipt as Undo does, with "Put back".
export async function takeAway(entry: Entry) {
  const done = await clover.remove(entry.id)
  if (done.ok) receipt.value = { did: 'other', id: entry.id, entry, undo: done.receipt, made: performance.now(), asleep: false, removed: true }
  refusal.value = done.ok ? undefined : { words: refused(done), made: performance.now() }
}
