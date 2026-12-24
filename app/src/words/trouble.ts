// What went wrong, and what someone can do about it. Only ever about Clover, this phone or an entry, never about
// the baby or a parent.
import { isFeed, type Clover, type Entry, type Refusal, type Seen, type Waiting } from '../core/index.ts'
import { of } from './children.ts'
import { titleInside, upper } from './entries.ts'
import { when, type Local } from './time.ts'

type State = Clover['state']['value']

const running = (one: Entry | undefined) =>
  `${one?.kind === 'sleep' ? 'A sleep' : one?.kind === 'pump' ? 'A pump' : one && isFeed(one.kind) ? 'A feed' : 'Another one'} is already running.`

// Nothing was kept, so this comes in place of the receipt.
export function refused(refusal: Refusal): string {
  switch (refusal.why) {
    case 'future': return 'This time is in the future.'
    case 'field': return refusal.field === 'end' ? 'The end is before the start.' : 'Something in this entry isn’t valid.'
    case 'running': return running(refusal.other)
    case 'gone': return 'Someone else already changed this.'
    case 'changed': return 'It was edited after that, so it can’t be undone.'
    case 'notJoined': return 'This phone hasn’t joined Clover yet.'
    case 'otherClover': return 'This is a different Clover.'
    case 'erasing': return 'Clover is being reset. Entries can’t be saved right now.'
  }
}

export type Remedy = 'tryAgain' | 'letGo' | 'keepMine' | 'stopOther' | 'join' | 'data' | 'settings' | 'us' | 'restore'
export interface Trouble {
  words: string
  grave: boolean // It comes back even after a receipt.
  n?: number // Of the change that Clover turned down
  remedies: { act: Remedy; name: string }[]
}

// A change that Clover turned down. Nothing about it is lost: it stays on this phone until someone decides.
export function notSaved(one: Waiting, seen: Seen | undefined, by: string, whose = ''): Trouble {
  const { why = 'refused', entry: theirs } = one.held ?? {}
  // One of the family's own kinds has its name in another entry.
  const plain = seen && seen.entry.kind !== 'custom' ? titleInside(seen.entry) : 'an entry'
  const inside = whose ? `${of(whose)} ${plain.replace(/^(an?|the) /i, '')}` : plain
  const it = whose || /^(an?|the|your) /i.test(inside) ? inside : `the ${inside}`
  const what = {
    create: `${upper(inside)} wasn’t saved.`, edit: `The change to ${it} wasn’t saved.`, stop: `${upper(it)} wasn’t stopped.`,
    switch: 'The change of side wasn’t saved.', remove: `${upper(it)} wasn’t deleted.`, putBack: `${upper(it)} wasn’t restored.`,
  }[one.change.op]
  const who = by || 'Someone'
  if (why === 'conflict') {
    return { words: `${who} also edited ${it}.`, grave: true, n: one.n, remedies: [{ act: 'letGo', name: by ? `Keep ${by}’s` : 'Keep theirs' }, { act: 'keepMine', name: 'Keep mine' }] }
  }
  if (why === 'running') {
    // What runs already is of the same kind as this one.
    return { words: `${what} ${running(theirs ?? seen?.entry)}`, grave: true, n: one.n, remedies: [{ act: 'stopOther', name: 'Stop the other one' }, { act: 'letGo', name: 'Discard' }] }
  }
  const words = why === 'unknown' ? `${what} It no longer exists.` : what
  return { words, grave: true, n: one.n, remedies: [{ act: 'tryAgain', name: 'Try again' }, { act: 'letGo', name: 'Discard' }] }
}

// Whether this phone and Clover can do their work. The first that's true is the one to say. `waiting` is how many
// entries haven't reached Clover yet.
export function wrong(
  { access, records, other, link, timeQuality, heardAt }: State, storage: Clover['storage']['value'], now: number, local: Local, waiting = 0,
): Trouble | undefined {
  const say = (words: string, grave: boolean, ...remedies: Trouble['remedies']): Trouble => ({ words, grave, remedies })
  if (access === 'removed') return say('This phone was removed from Clover.', true, { act: 'join', name: 'Join again' })
  if (access === 'ended') return say('Your access to Clover has ended.', true)
  if (access === 'notJoined') return say('This phone hasn’t joined Clover yet.', true, { act: 'join', name: 'Join' })
  if (records === 'other') return say(other === 'erased' ? 'Clover was reset.' : 'This is a different Clover.', true, { act: 'data', name: 'Details' })
  if (records === 'erasing') return say('Clover is being reset. This takes a few minutes.', true)
  if (records === 'full') return say('Not saved. Clover’s storage is full.', true, { act: 'data', name: 'Details' })
  if (records === 'damaged') return say('Some of Clover’s records are damaged.', true, { act: 'data', name: 'Details' })
  if (records === 'notSaving') return say('Clover can’t save right now. Entries stay on this phone.', true)
  if (storage === 'full') return say('This phone’s storage is full. New entries can’t be saved here.', true)
  // Private windows and some settings keep nothing. That only matters while something waits.
  if (storage !== 'kept' && waiting) return say(`This browser doesn’t store anything. Keep this page open until ${waiting === 1 ? 'your entry is' : 'your entries are'} synced.`, true)
  if (link === 'waking') return say('Clover is starting up.', false)
  if (link === 'away') {
    const here = !waiting ? '' : waiting === 1 ? ' 1 entry not synced.' : ` ${waiting} entries not synced.`
    return say(heardAt ? `Clover is offline. Last updated ${when(heardAt, now, local)}.${here}` : 'Clover is offline. Entries will sync later.', false)
  }
  if (timeQuality === 'unknown') return say('Clover’s clock isn’t set.', true, { act: 'settings', name: 'Set time' })
  return undefined
}

// While a backup goes back, what Today says may be older than what the family knows.
export const comingBack = (state: 'going' | 'asking' | 'paused'): Trouble =>
  ({ words: state === 'going' ? 'Restoring entries…' : 'Some entries aren’t restored yet.', grave: false, remedies: [{ act: 'restore', name: 'Details' }] })
