// What went wrong, and what someone can do about it. Only ever about Clover, this phone or an entry, never about
// the baby or a parent.
import { isFeed, type Clover, type Entry, type Refusal, type Seen, type Waiting } from '../core/index.ts'
import { of } from './children.ts'
import { sentences, titleInside, upper } from './entries.ts'
import { when, type Local } from './time.ts'

type State = Clover['state']['value']

const nameOf = (one: Entry | undefined) => (one?.kind === 'sleep' ? 'sleep' : one?.kind === 'pump' ? 'pumping' : one && isFeed(one.kind) ? 'feed' : 'entry')
const running = (one: Entry | undefined) => `${{ sleep: 'Sleep', pumping: 'Pumping', feed: 'A feed', entry: 'Another entry' }[nameOf(one)]} is already in progress.`

// Nothing was kept, so this comes in place of the receipt. Today shows what comes after the first sentence below it.
export function refused(refusal: Refusal): string {
  switch (refusal.why) {
    case 'future': return 'Not saved. The time is in the future.'
    case 'field': return refusal.field === 'end' ? 'Not saved. The end time is before the start time.' : 'Not saved. Check the entry and try again.'
    case 'running': return `Not saved. ${running(refusal.other)} End it first.`
    case 'gone': return 'Not saved. This entry was already ended or deleted.'
    case 'changed': return 'Can’t undo. This entry has been edited since.'
    case 'notJoined': return 'Not saved. This phone doesn’t have access to Clover.'
    case 'otherClover': return 'Not saved. This is a different Clover box.'
    case 'erasing': return 'Not saved. The Clover box is being reset. Try again in a few minutes.'
  }
}

export type Remedy = 'tryAgain' | 'letGo' | 'keepMine' | 'stopOther' | 'join' | 'data' | 'settings' | 'us' | 'restore'
export interface Trouble {
  words: string
  grave: boolean // It comes back even after a receipt.
  n?: number // Of the change that Clover turned down
  remedies: { act: Remedy; name: string }[]
}

// A change that Clover turned down. Nothing about it is lost: it stays on this phone until someone decides. `from` is
// when the entry began, where nothing beside these words says so.
export function notSaved(one: Waiting, seen: Seen | undefined, by: string, whose = '', from = ''): Trouble {
  const { why = 'refused', entry: theirs } = one.held ?? {}
  // One of the family's own kinds has its name in another entry.
  const plain = seen && seen.entry.kind !== 'custom' ? titleInside(seen.entry) : 'an entry'
  const inside = `${whose ? `${of(whose)} ${plain.replace(/^(an?|the) /i, '')}` : plain}${from && ` from ${from}`}`
  const it = whose || /^(an?|the|your) /i.test(inside) ? inside : `the ${inside}`
  const here = 'It’s only on this phone.'
  const [what, where] = {
    create: [`${upper(inside)} wasn’t saved.`, here], edit: [`The change to ${it} wasn’t saved.`, here], switch: ['The side change wasn’t saved.', here],
    stop: [`${upper(it)} wasn’t ended.`, 'It’s still running on other phones.'], remove: [`${upper(it)} wasn’t deleted.`, 'Other phones still show it.'],
    putBack: [`${upper(it)} wasn’t restored.`, 'Other phones don’t show it.'],
  }[one.change.op] as [string, string]
  const who = by || 'Someone'
  if (why === 'conflict') {
    return { words: `${who} also edited ${it}. Which version do you want to keep?`, grave: true, n: one.n, remedies: [{ act: 'letGo', name: by ? `Keep ${by}’s` : 'Keep theirs' }, { act: 'keepMine', name: 'Keep mine' }] }
  }
  const letGo = { act: 'letGo' as const, name: one.change.op === 'create' ? 'Discard entry' : 'Discard change' }
  if (why === 'running') {
    // What runs already is of the same kind as this one.
    const other = theirs ?? seen?.entry
    return { words: `${what} ${running(other)}`, grave: true, n: one.n, remedies: [{ act: 'stopOther', name: `End the other ${nameOf(other)}` }, letGo] }
  }
  return { words: `${what} ${why === 'unknown' ? 'The entry no longer exists.' : where}`, grave: true, n: one.n, remedies: [{ act: 'tryAgain', name: 'Try again' }, letGo] }
}

// Whether this phone and Clover can do their work, and what it means for the entries. The first that's true is the one to
// say. `waiting` is how many entries haven't reached Clover yet.
export function wrong(
  { access, records, other, link, timeQuality, heardAt }: State, storage: Clover['storage']['value'], now: number, local: Local, waiting = 0,
): Trouble | undefined {
  const say = (words: string, grave: boolean, ...remedies: Trouble['remedies']): Trouble => ({ words, grave, remedies })
  if (access === 'removed') return say('This phone was removed from Clover. New entries can’t be saved.', true, { act: 'join', name: 'Ask for access' })
  if (access === 'ended') return say('Your access to Clover has ended. A parent can give you access again.', true)
  if (access === 'notJoined') return say('This phone doesn’t have access to Clover. New entries can’t be saved.', true, { act: 'join', name: 'Ask for access' })
  if (records === 'other') return say(`${other === 'erased' ? 'The Clover box was reset' : 'This is a different Clover box'}. Your entries are still on this phone.`, true, { act: 'data', name: 'Details' })
  if (records === 'erasing') return say('The Clover box is being reset. New entries can’t be saved until that’s done.', true)
  if (records === 'full') return say('Clover box storage is full. New entries stay on this phone.', true, { act: 'data', name: 'Details' })
  if (records === 'damaged') return say('The Clover box can’t read its storage. New entries stay on this phone.', true, { act: 'data', name: 'Details' })
  if (records === 'notSaving') return say('The Clover box can’t save right now. New entries stay on this phone.', true, { act: 'settings', name: 'Details' })
  if (storage === 'full') return say('This phone’s storage is full. Free up space to save new entries.', true)
  // Private windows and some settings keep nothing. That only matters while something waits.
  const theyAre = waiting === 1 ? '1\u00a0entry is' : `${waiting}\u00a0entries are`
  if (storage !== 'kept' && waiting) return say(`This browser can’t store entries. Keep this page open until ${theyAre} synced.`, true)
  if (link === 'waking') return say('The Clover box is starting up. New entries sync after that.', false)
  if (link === 'away') {
    const here = waiting ? `${theyAre} only on this phone.` : heardAt === null && 'New entries sync later.'
    return say(sentences('The Clover box is offline.', heardAt !== null && `Last updated ${when(heardAt, now, local)}.`, here), false)
  }
  if (timeQuality === 'unknown') return say('The clock in the Clover box isn’t set. Siri and stickers can’t log.', true, { act: 'settings', name: 'Set the clock' })
  return undefined
}

// While a backup goes back, what Today says may be older than what the family knows.
export const comingBack = (state: 'going' | 'asking' | 'paused'): Trouble =>
  ({ words: state === 'going' ? 'Restoring entries. Some are still missing here.' : 'The restore isn’t finished. Some entries are missing here.', grave: false, remedies: [{ act: 'restore', name: 'Details' }] })
