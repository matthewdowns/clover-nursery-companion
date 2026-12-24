// What the receipt says about the entry that was just saved, and how to fix it with one more tap
import { isFeed, stepVolume, type Entry, type SaveState } from '../core/index.ts'
import { bothSides, sideOf } from '../day/log.ts'
import { amount, amountOf, diaperWords, lower, minutesOf, sideWords, title, titleInside } from './entries.ts'
import { ago, clockTime, long, shortDate, spanWords, tied, type Local } from './time.ts'

export type Did = 'diaper' | 'bottle' | 'started' | 'switched' | 'stopped' | 'asleep' | 'woke' | 'other' | 'changed'
export type FixAct = 'undo' | 'putBack' | 'dirtyToo' | 'wetToo' | 'earlier' | 'endedEarlier' | 'change' | 'less' | 'more' | 'amount' | 'keepGoing' | 'stillAsleep' | 'endSleep' | 'otherSide' | 'aBottle' | 'too'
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
  about?: string | undefined // What was done, where that's more than its name says
  save?: SaveState | undefined // Missing while nothing should be said about it yet
  asleep?: boolean // The baby was asleep when this feed started.
  itemName?: string
  name?: string // Whose it is, with more than one child
  onShelf?: boolean // Their buttons are on a shelf, which has no other side and no bottle.
  too?: string // Somebody who could have had the same
}

const undo: Fix = { act: 'undo', name: 'Undo' }
// It really was 5 minutes ago, or 10 after another tap: always the next one back. In minutes
export const nextBack = (then: number, now: number) => (Math.floor(Math.max(0, now - then) / 300) + 1) * 5
const setEnd: Fix = { act: 'change', name: 'Set\u00a0end time' }

// Nobody gave these an hour, only a day.
const isOfDay = (entry: Entry) => entry.kind === 'pressed' || (entry.kind === 'first' && !!entry.d.timeUnknown)

function said({ did, entry, about, asleep, itemName }: Done, local: Local, now: number): ReceiptSay {
  const day = shortDate(entry.at, local)
  // It was there already.
  if (did === 'changed') return { title: about ?? title(entry, itemName), small: about ? `${title(entry, itemName)}, ${day}` : `${day}, changed`, fixes: [undo] }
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
    return { title: diaperWords(entry), small: at, fixes: [...fixes, undo] }
  }
  if ((did === 'bottle' || did === 'other') && (entry.kind === 'bottle' || entry.kind === 'tube')) {
    const name = entry.kind === 'tube' ? 'Tube feed' : 'Bottle'
    if (entry.d.ml === undefined) return { title: name, small: at, fixes: [{ act: 'amount', name: 'Add amount', tiny: 'Amount' }, undo] }
    const step = (by: number) => (local.units.volume === 'oz' ? '0.5 oz' : `${Math.abs(stepVolume(entry.d.ml!, by, local.units) - entry.d.ml!) || 5} ml`)
    return {
      title: `${name}, ${amount(entry.d.ml, local)}`,
      small: at,
      fixes: [{ act: 'less', name: '−', label: `${step(-1)} less` }, { act: 'more', name: '+', label: `${step(1)} more` }, undo],
    }
  }
  if (entry.kind === 'breast' && (did === 'started' || did === 'switched')) {
    const side = sideOf(entry)
    const small = did === 'switched' ? clockTime(entry.d.sides?.at(-1)?.at ?? entry.at, local) : at
    const first: Fix[] = did === 'switched' ? [] : asleep ? [{ act: 'endSleep', name: 'End sleep' }] : [started]
    return { title: did === 'switched' && side ? `Switched to ${side} side` : 'Feed started', small, fixes: [...first, undo] }
  }
  if (did === 'stopped') {
    const what = isFeed(entry.kind) ? 'Fed' : `${title(entry, itemName)},`
    const side = entry.kind === 'breast' ? sideOf(entry) : undefined
    const where = entry.kind === 'breast' && bothSides(entry) ? 'Both sides' : side ? sideWords[side] : at
    const first: Fix = entry.kind === 'pump' && entry.d.leftMl === undefined && entry.d.rightMl === undefined ? { act: 'amount', name: 'Add amount', tiny: 'Amount' } : ended(60)
    const fixes: Fix[] = [first, { act: 'keepGoing', name: 'Resume' }]
    // Its two buttons are the longest, and in Blocks there's no more room than for three lines.
    return entry.kind === 'pump' ? { title: 'Pumped', small: length, fixes } : { title: `${what} ${length}`, small: where, fixes }
  }
  if (past && (entry.kind === 'breast' || entry.kind === 'sleep')) return { title: `${entry.kind === 'sleep' ? 'Slept' : 'Fed'} ${length}`, small: at, fixes: [undo] }
  if (did === 'asleep') return { title: 'Sleep started', small: at, fixes: [started, undo] }
  if (did === 'woke') return { title: `Slept ${length}`, small: clockTime(entry.end ?? entry.at, local), fixes: [ended(720), { act: 'stillAsleep', name: 'Resume' }] }
  if (isOfDay(entry)) return { title: title(entry, itemName), small: 'Baby book', fixes: [undo] }
  if (entry.kind === 'temperature' && entry.d.value !== undefined) return { title: `${entry.d.value.toFixed(1)} °${entry.d.unit ?? ''}`, small: at, fixes: [undo] }
  // A wrong dose should be seen at once. In front, nothing cuts it off.
  const dose = entry.kind === 'medicine' ? amountOf(entry) : ''
  if (dose) return { title: title(entry), small: `${dose.replaceAll(' ', '\u00a0')}, ${at}`, fixes: [undo] }
  return { title: `${title(entry, itemName)}${entry.running ? ' started' : ''}`, small: at, fixes: [undo] }
}

// With more than one child, whose it is comes first. It's the one thing that nobody may have to look for.
function titleOf({ did, entry, itemName }: Done, name: string, plain: string, local: Local): string {
  if (/^(Slept|Fed)\b/.test(plain)) return `${name} ${lower(plain)}`
  if (entry.kind === 'temperature') return `${name}, ${lower(plain)}`
  if ((entry.kind === 'bottle' || entry.kind === 'tube') && entry.d.ml !== undefined) return `${name}, ${amount(entry.d.ml, local)} ${entry.kind === 'tube' ? 'by tube' : 'bottle'}`
  return `${name}, ${did === 'other' ? titleInside(entry, itemName) : lower(plain)}`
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

export function receiptSay(one: Done, local: Local, now = one.entry.end ?? one.entry.at): ReceiptSay {
  if (one.removed) return { title: 'Deleted', small: `${one.name ? `${one.name}, ${titleInside(one.entry, one.itemName)}` : title(one.entry, one.itemName)}${isOfDay(one.entry) ? '' : `, ${clockTime(one.entry.at, local)}`}`, fixes: [{ act: 'putBack', name: 'Restore' }] }
  const plain = said(one, local, now)
  const { small } = plain
  const [name, fixes] = one.name ? [titleOf(one, one.name, plain.title, local), fixesOf(one, plain.fixes)] : [plain.title, plain.fixes]
  if (one.save === 'saved') return { title: name, small: `${small} · Saved`, is: one.save, fixes }
  if (one.save === 'notSaved') return { title: name, small: `${small} · Not saved`, is: one.save, fixes }
  return one.save === 'waiting' ? { title: name, small: `${small} · Not synced`, is: one.save, fixes } : { title: name, small, fixes }
}
