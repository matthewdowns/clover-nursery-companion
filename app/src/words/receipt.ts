// What the receipt says about the entry that was just saved, and how to fix it with one more tap
import { addVolumes, childOf, isFeed, stepVolume, type Entry, type SaveState } from '../core/index.ts'
import { sideOf } from '../day/log.ts'
import { amount, amountOf, diaperWords, lower, minutesOf, title, titleInside } from './entries.ts'
import { ago, clockTime, long, monthAndDay, shortDate, spanWords, tied, type Local } from './time.ts'

export type Did = 'diaper' | 'bottle' | 'started' | 'switched' | 'stopped' | 'asleep' | 'woke' | 'born' | 'other' | 'changed'
export type FixAct = 'undo' | 'putBack' | 'dirtyToo' | 'wetToo' | 'earlier' | 'endedEarlier' | 'change' | 'less' | 'more' | 'amount' | 'keepGoing' | 'stillAsleep' | 'endSleep' | 'otherSide' | 'aBottle' | 'too' | 'signs'
export interface Fix {
  act: FixAct
  name: string
  label?: string // For a screen reader, where the name is short or only a sign
  tiny?: string // Where there's hardly any room
}
export interface ReceiptSay {
  title: string
  small: string
  is?: SaveState | undefined // Undefined for the moment in which it's on its way
  fixes: Fix[]
}
export interface Done {
  did: Did
  entry: Entry
  removed?: boolean | undefined
  save?: SaveState | undefined // Missing while nothing should be said about it yet
  asleep?: boolean // The baby was asleep when this feed started.
  itemName?: string
  undoes?: 'step' | 'all' | undefined // step: what one of these buttons did, and no more. all: somebody changed the entry elsewhere, and that would go too.
  to?: string // Who else is in the family
  another?: boolean // There's one just like it from the last few minutes.
  name?: string // Whose it is, with more than one child
  onShelf?: boolean // Their buttons are on a shelf, which has no other side and no bottle.
  too?: string // Somebody who could have had the same
}

const undo: Fix = { act: 'undo', name: 'Undo' }
const remove: Fix = { act: 'undo', name: 'Delete' }
// It really was 5 minutes ago, or 10 after another tap: always the next one back. In minutes
export const nextBack = (then: number, now: number) => (Math.floor(Math.max(0, now - then) / 300) + 1) * 5
const setEnd: Fix = { act: 'change', name: 'Set\u00a0end time' }

// A second tap by accident looks just like the first one, unless the words say so.
const oneMore = (name: string, another?: boolean) => (another ? `Another ${lower(name)}` : name)

// Nobody gave these an hour, only a day.
const isOfDay = (entry: Entry) => entry.kind === 'pressed' || entry.kind === 'month' || (entry.kind === 'first' && !!entry.d.timeUnknown)

function said({ did, entry, asleep, itemName, another, to = '' }: Done, local: Local, now: number): ReceiptSay {
  const day = shortDate(entry.at, local)
  if (did === 'changed') return { title: `${title(entry, itemName)} edited`, small: isOfDay(entry) ? 'Baby book' : day, fixes: [undo] }
  // The page for the doctor begins at the last one.
  if (entry.kind === 'visit') return { title: title(entry), small: now - entry.at < 86_400 ? `The report now starts on ${day}` : day, fixes: [undo] }
  const past = did === 'other' && entry.end !== undefined // Logged later, so it says from when to when.
  const at = past ? spanWords(entry.at, entry.end!, local) : clockTime(entry.at, local)
  const minutes = minutesOf(entry, entry.end ?? entry.at)
  const length = long(minutes)
  const started: Fix = { act: 'earlier', name: `Started ${tied(ago(nextBack(entry.at, now)))}` }
  // After a feed of an hour nobody knows how long ago it really ended, so then its page asks.
  const ended = (most: number): Fix => {
    const back = nextBack(entry.end ?? now, now)
    return minutes < most && now - back * 60 >= entry.at + 60 ? { act: 'endedEarlier', name: `Ended ${tied(ago(back))}` } : setEnd
  }
  if (did === 'diaper' && entry.kind === 'diaper') {
    const what = entry.d.what
    const fixes: Fix[] = what === 'wet' ? [{ act: 'dirtyToo', name: 'Also dirty' }] : what === 'dirty' ? [{ act: 'wetToo', name: 'Also wet' }] : []
    return { title: oneMore(diaperWords(entry), another), small: at, fixes: [...fixes, undo] }
  }
  if ((did === 'bottle' || did === 'other') && (entry.kind === 'bottle' || entry.kind === 'tube')) {
    const name = oneMore(entry.kind === 'tube' ? 'Tube feed' : 'Bottle', another)
    if (entry.d.ml === undefined) return { title: name, small: at, fixes: [{ act: 'amount', name: 'Add amount', tiny: 'Amount' }, undo] }
    // How much a tap changes, because it goes to the next half ounce. From the smallest amount there's no less.
    const step = (by: number) => amount(addVolumes(Math.abs(stepVolume(entry.d.ml!, by, local.units) - entry.d.ml!), 0, local.units), local)
    const less: Fix[] = stepVolume(entry.d.ml, -1, local.units) < entry.d.ml ? [{ act: 'less', name: `−${step(-1)}`, label: `${step(-1)} less`, tiny: `−${step(-1).split(' ')[0]}` }] : []
    return {
      title: `${name}, ${amount(entry.d.ml, local)}`,
      small: at,
      fixes: [...less, { act: 'more', name: `+${step(1)}`, label: `${step(1)} more`, tiny: `+${step(1).split(' ')[0]}` }, undo],
    }
  }
  if (entry.kind === 'breast' && (did === 'started' || did === 'switched')) {
    const side = sideOf(entry)
    const small = did === 'switched' ? clockTime(entry.d.sides?.at(-1)?.at ?? entry.at, local) : at
    const first: Fix[] = did === 'switched' ? [] : asleep ? [{ act: 'endSleep', name: 'End sleep' }] : [started]
    return { title: did === 'switched' && side ? `Switched to ${side} side` : 'Feed started', small, fixes: [...first, undo] }
  }
  if (did === 'stopped') {
    const what = isFeed(entry.kind) ? 'Fed for' : `${title(entry, itemName)},`
    const from = entry.end === undefined ? at : spanWords(entry.at, entry.end, local)
    const first: Fix = entry.kind === 'pump' && entry.d.leftMl === undefined && entry.d.rightMl === undefined ? { act: 'amount', name: 'Add amount', tiny: 'Amount' } : ended(60)
    const fixes: Fix[] = [first, { act: 'keepGoing', name: 'Resume' }]
    return { title: entry.kind === 'pump' ? `Pumped for ${length}` : `${what} ${length}`, small: from, fixes }
  }
  if (past && (entry.kind === 'breast' || entry.kind === 'sleep')) return { title: `${entry.kind === 'sleep' ? 'Slept' : 'Fed for'} ${length}`, small: at, fixes: [undo] }
  if (did === 'asleep') return { title: 'Sleep started', small: at, fixes: [started, undo] }
  if (did === 'woke') return { title: `Slept ${length}`, small: entry.end === undefined ? at : spanWords(entry.at, entry.end, local), fixes: [ended(720), { act: 'stillAsleep', name: 'Resume' }] }
  if (entry.kind === 'child') {
    const { name, born } = childOf(entry)
    return { title: `${name ? `${name}, born` : 'Born'}${born ? ` ${monthAndDay(born, local)}` : ''}`, small: 'Birth date', fixes: [undo] }
  }
  // These are for the other parent, so it says that they went there.
  if (entry.kind === 'heart') return { title: `Heart sent${to && ` to ${to}`}`, small: at, fixes: [undo] }
  if (entry.kind === 'turn') return { title: `Handed off${to && ` to ${to}`}`, small: at, fixes: [undo] }
  if (isOfDay(entry)) return { title: title(entry, itemName), small: 'Baby book', fixes: [undo] }
  // Whatever the number is, a tick beside it doesn't say that it's a good one.
  if (entry.kind === 'temperature' && entry.d.value !== undefined) return { title: `${entry.d.value.toFixed(1)} °${entry.d.unit ?? ''}`, small: at, fixes: [{ act: 'signs', name: 'When to call the doctor', tiny: 'When to call' }, undo] }
  if (entry.kind === 'note' && entry.d.pinned) return { title: 'Note pinned to Today', small: at, fixes: [undo] }
  // A wrong dose should be seen at once. In front, nothing cuts it off.
  const dose = entry.kind === 'medicine' ? amountOf(entry) : ''
  if (dose) return { title: title(entry), small: `${dose.replaceAll(' ', '\u00a0')}, ${at}`, fixes: [undo] }
  return { title: `${title(entry, itemName)}${entry.running ? ' started' : ''}`, small: at, fixes: entry.running ? [started, undo] : [undo] }
}

// With more than one child, whose it is comes first. It's the one thing that nobody may have to look for.
function titleOf({ did, entry, itemName, another }: Done, name: string, plain: string, local: Local): string {
  if (/^(Slept|Fed)\b/.test(plain)) return `${name} ${lower(plain)}`
  if (entry.kind === 'heart' || entry.kind === 'turn' || entry.kind === 'child') return plain
  if (did === 'changed') return `${name}, ${titleInside(entry, itemName)} edited`
  if (entry.kind === 'temperature') return `${name}, ${lower(plain)}`
  if ((entry.kind === 'bottle' || entry.kind === 'tube') && entry.d.ml !== undefined) return `${name}, ${another ? 'another ' : ''}${amount(entry.d.ml, local)} ${entry.kind === 'tube' ? 'by tube' : 'bottle'}`
  return `${name}, ${did === 'other' ? `${titleInside(entry, itemName)}${entry.running ? ' started' : ''}` : lower(plain)}`
}
// A long name would push the last button into a row of its own.
function alsoFor(name: string): Fix {
  const [words, label] = [`Also ${name}`, `Also for ${name}`]
  return { act: 'too', ...(name.length > 7 ? { name: 'Both', label } : name.length > 6 ? { name: words, tiny: 'Both', label } : { name: words }) }
}
function fixesOf({ did, entry, onShelf, too }: Done, plain: readonly Fix[]): Fix[] {
  const side = entry.kind === 'breast' && did === 'started' ? sideOf(entry) : undefined
  const first: Fix[] = onShelf && entry.kind === 'breast' && did === 'started'
    ? [...(side ? [{ act: 'otherSide' as const, ...(side === 'left' ? { name: 'Right', label: 'Change to right' } : { name: 'Left', label: 'Change to left' }) }] : []), { act: 'aBottle', name: 'Bottle', label: 'Change to bottle' }]
    : plain.filter((one) => one !== undo)
  return [...first, ...(too ? [alsoFor(too)] : []), ...(plain.includes(undo) ? [undo] : [])]
}

// "Wren, 3¼ oz bottle", without the comma of a list
function gone({ entry, itemName, name }: Done, local: Local): string {
  const how = (entry.kind === 'bottle' || entry.kind === 'tube') && entry.d.ml !== undefined ? amount(entry.d.ml, local) : ''
  const what = how ? `${how} ${entry.kind === 'tube' ? 'tube feed' : 'bottle'}` : name ? titleInside(entry, itemName) : title(entry, itemName)
  return `${name ? `${name}, ` : ''}${what} deleted`
}

export function receiptSay(one: Done, local: Local, now = one.entry.end ?? one.entry.at): ReceiptSay {
  if (one.removed) return { title: gone(one, local), small: isOfDay(one.entry) ? 'Baby book' : clockTime(one.entry.at, local), fixes: [{ act: 'putBack', name: 'Restore' }] }
  const plain = said(one, local, now)
  const { small } = plain
  const [name, all] = one.name ? [titleOf(one, one.name, plain.title, local), fixesOf(one, plain.fixes)] : [plain.title, plain.fixes]
  const last = one.undoes === 'step' ? undo : one.undoes === 'all' && all.at(-1) === undo && !['switched', 'stopped', 'woke', 'born'].includes(one.did) ? remove : all.at(-1)!
  const fixes = [...all.slice(0, -1), last]
  if (one.save === 'saved') return { title: name, small: `${small} · Saved`, is: one.save, fixes }
  if (one.save === 'notSaved') return { title: name, small: `${small} · Not saved`, is: one.save, fixes }
  return one.save === 'waiting' ? { title: name, small: `${small} · Not synced`, is: one.save, fixes } : { title: name, small, fixes }
}
