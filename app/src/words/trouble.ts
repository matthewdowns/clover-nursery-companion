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
    case 'future': return 'That’s still to come.'
    case 'field': return refusal.field === 'end' ? 'It can’t end before it starts.' : 'Clover can’t keep that. Please check it.'
    case 'running': return running(refusal.other)
    case 'gone': return 'Someone already changed that.'
    case 'changed': return 'It was changed since, so it stays.'
    case 'notJoined': return 'This phone hasn’t joined Clover yet.'
    case 'otherClover': return 'This is a different Clover.'
    case 'erasing': return 'Clover is starting over. Nothing can be saved right now.'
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
    create: `${upper(inside)} isn’t saved.`, edit: `The change to ${it} isn’t saved.`, stop: `${upper(it)} isn’t stopped.`,
    switch: 'The change of side isn’t saved.', remove: `${upper(it)} isn’t removed.`, putBack: `${upper(it)} isn’t back.`,
  }[one.change.op]
  const who = by || 'Someone'
  if (why === 'conflict') {
    return { words: `${who} changed ${it} too.`, grave: true, n: one.n, remedies: [{ act: 'letGo', name: by ? `Keep ${by}’s` : 'Keep theirs' }, { act: 'keepMine', name: 'Use mine' }] }
  }
  if (why === 'running') {
    // What runs already is of the same kind as this one.
    return { words: `${what} ${running(theirs ?? seen?.entry)}`, grave: true, n: one.n, remedies: [{ act: 'stopOther', name: 'Stop that one' }, { act: 'letGo', name: 'Drop this' }] }
  }
  const words = why === 'unknown' ? `${what} Clover no longer has it.` : what
  return { words, grave: true, n: one.n, remedies: [{ act: 'tryAgain', name: 'Try again' }, { act: 'letGo', name: 'Drop it' }] }
}

// Whether this phone and Clover can do their work. The first that's true is the one to say. `waiting` is how many
// entries haven't reached Clover yet.
export function wrong(
  { access, records, other, link, timeQuality, heardAt }: State, storage: Clover['storage']['value'], now: number, local: Local, waiting = 0,
): Trouble | undefined {
  const say = (words: string, grave: boolean, ...remedies: Trouble['remedies']): Trouble => ({ words, grave, remedies })
  if (access === 'removed') return say('This phone was taken off Clover.', true, { act: 'join', name: 'Join again' })
  if (access === 'ended') return say('Your time with Clover is over. Thank you.', true)
  if (access === 'notJoined') return say('This phone hasn’t joined Clover yet.', true, { act: 'join', name: 'Join' })
  if (records === 'other') return say(other === 'erased' ? 'Clover was started over.' : 'This is a different Clover.', true, { act: 'data', name: 'See what to do' })
  if (records === 'erasing') return say('Clover is starting over. It takes a few minutes.', true)
  if (records === 'full') return say('Not saved. Clover’s storage is full.', true, { act: 'data', name: 'See what to do' })
  if (records === 'damaged') return say('Some of Clover’s records are damaged.', true, { act: 'data', name: 'See what to do' })
  if (records === 'notSaving') return say('Clover can’t save right now. It’s all on this phone.', true)
  if (storage === 'full') return say('This phone’s storage is full, so nothing new can wait here.', true)
  // Private windows and some settings keep nothing. That only matters while something waits.
  if (storage !== 'kept' && waiting) return say(`This browser keeps nothing. Leave this page open until ${waiting === 1 ? 'it’s' : 'they’re'} sent.`, true)
  if (link === 'waking') return say('Clover is waking up.', false)
  if (link === 'away') {
    const here = !waiting ? '' : waiting === 1 ? ', and 1 entry waits here' : `, and ${waiting} entries wait here`
    return say(heardAt ? `Can’t reach Clover. This is from ${when(heardAt, now, local)}${here}.` : 'Can’t reach Clover. What you log waits here.', false)
  }
  if (timeQuality === 'unknown') return say('Clover doesn’t know the time.', true, { act: 'settings', name: 'Set it' })
  return undefined
}

// While a backup goes back, what Today says may be older than what the family knows.
export const comingBack = (state: 'going' | 'asking' | 'paused'): Trouble =>
  ({ words: state === 'going' ? 'Entries are still coming back.' : 'Not every entry is back yet.', grave: false, remedies: [{ act: 'restore', name: 'Look' }] })
