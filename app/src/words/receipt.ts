// What the receipt says about the entry that was just saved, and how to fix it with one more tap
import { isFeed, type Entry, type SaveState } from '../core/index.ts'
import { bothSides, sideOf } from '../day/log.ts'
import { amount, diaperWords, lower, minutesOf, sideWords, title, titleInside } from './entries.ts'
import { clockTime, long, type Local } from './time.ts'

export type Did = 'diaper' | 'bottle' | 'started' | 'switched' | 'stopped' | 'asleep' | 'woke' | 'other'
export type FixAct = 'undo' | 'putBack' | 'dirtyToo' | 'wetToo' | 'earlier' | 'less' | 'more' | 'amount' | 'keepGoing' | 'stillAsleep' | 'endSleep' | 'otherSide' | 'aBottle' | 'too'
export interface Fix {
  act: FixAct
  name: string
  label?: string // For a screen reader, where the name is only a sign
  tiny?: string // Where there's hardly any room
}
export interface ReceiptSay {
  title: string
  small: string
  wrong?: boolean // It wasn't saved.
  fixes: Fix[]
}
export interface Done {
  did: Did
  entry: Entry
  removed?: boolean | undefined
  save?: SaveState | undefined // Missing while nothing should be said about it yet
  waiting?: number // How many are on this phone only
  kept?: boolean // False if this phone forgets them when the page closes
  asleep?: boolean // The baby was asleep when this feed started.
  itemName?: string
  name?: string // Whose it is, with more than one child
  onShelf?: boolean // Their buttons are on a shelf, which has no other side and no bottle.
  too?: string // Somebody who could have had the same
}

const undo: Fix = { act: 'undo', name: 'Undo' }
const earlier: Fix = { act: 'earlier', name: '5 min earlier', tiny: '−5 min' }

function said({ did, entry, asleep, itemName }: Done, local: Local): ReceiptSay {
  const at = clockTime(entry.at, local)
  const length = long(minutesOf(entry, entry.end ?? entry.at))
  if (did === 'diaper' && entry.kind === 'diaper') {
    const what = entry.d.what
    const fixes: Fix[] = what === 'wet' ? [{ act: 'dirtyToo', name: 'Dirty too' }] : what === 'dirty' ? [{ act: 'wetToo', name: 'Wet too' }] : []
    return { title: diaperWords(entry), small: at, fixes: [...fixes, undo] }
  }
  if (did === 'bottle' && (entry.kind === 'bottle' || entry.kind === 'tube')) {
    const name = entry.kind === 'tube' ? 'Tube' : 'Bottle'
    if (entry.d.ml === undefined) return { title: name, small: at, fixes: [{ act: 'amount', name: 'How much?' }, undo] }
    const step = local.units.volume === 'oz' ? 'Half an ounce' : '10 ml'
    return {
      title: `${name}, ${amount(entry.d.ml, local)}`,
      small: at,
      fixes: [{ act: 'less', name: '−', label: `${step} less` }, { act: 'more', name: '+', label: `${step} more` }, undo],
    }
  }
  if (entry.kind === 'breast' && (did === 'started' || did === 'switched')) {
    const side = sideOf(entry)
    const small = did === 'switched' ? clockTime(entry.d.sides?.at(-1)?.at ?? entry.at, local) : at
    const first: Fix[] = did === 'switched' ? [] : asleep ? [{ act: 'endSleep', name: 'End sleep' }] : [earlier]
    return { title: side ? sideWords[side] : 'Feeding', small, fixes: [...first, undo] }
  }
  if (did === 'stopped') {
    const what = isFeed(entry.kind) ? 'Fed' : entry.kind === 'pump' ? 'Pumped' : `${title(entry, itemName)},`
    const side = entry.kind === 'breast' ? sideOf(entry) : undefined
    const where = entry.kind === 'breast' && bothSides(entry) ? 'both sides' : side ? lower(sideWords[side]) : at
    const amount: Fix[] = entry.kind === 'pump' && entry.d.leftMl === undefined && entry.d.rightMl === undefined ? [{ act: 'amount', name: 'How much?' }] : []
    return { title: `${what} ${length}`, small: where, fixes: [...amount, { act: 'keepGoing', name: 'Keep going' }] }
  }
  if (did === 'asleep') return { title: 'Asleep', small: at, fixes: [earlier, undo] }
  if (did === 'woke') return { title: `Slept ${length}`, small: `until ${clockTime(entry.end ?? entry.at, local)}`, fixes: [{ act: 'stillAsleep', name: 'Still asleep' }] }
  return { title: entry.running && entry.kind === 'pump' ? 'Pumping' : title(entry, itemName), small: at, fixes: [undo] }
}

// With more than one child, whose it is comes first. It's the one thing that nobody may have to look for.
function titleOf({ did, entry, itemName }: Done, name: string, plain: string, local: Local): string {
  const side = entry.kind === 'breast' && did === 'started' ? sideOf(entry) : undefined
  if (entry.kind === 'breast' && did === 'started') return `Feeding ${name}${side ? `, ${lower(sideWords[side])}` : ''}`
  if (did === 'asleep' || did === 'woke' || (did === 'stopped' && isFeed(entry.kind))) return `${name} ${lower(plain)}`
  if ((entry.kind === 'bottle' || entry.kind === 'tube') && entry.d.ml !== undefined) return `${name}, ${amount(entry.d.ml, local)} ${entry.kind === 'tube' ? 'by tube' : 'bottle'}`
  return `${name}, ${did === 'other' ? titleInside(entry, itemName) : lower(plain)}`
}
function fixesOf({ did, entry, onShelf, too }: Done, plain: readonly Fix[]): Fix[] {
  const side = entry.kind === 'breast' && did === 'started' ? sideOf(entry) : undefined
  const first: Fix[] = onShelf && entry.kind === 'breast' && did === 'started'
    ? [...(side ? [{ act: 'otherSide' as const, ...(side === 'left' ? { name: 'It’s the right', tiny: 'Right' } : { name: 'It’s the left', tiny: 'Left' }) }] : []), { act: 'aBottle', name: 'A bottle', tiny: 'Bottle' }]
    : plain.filter((one) => one !== undo)
  return [...first, ...(too ? [{ act: 'too' as const, name: `${too} too` }] : []), ...(plain.includes(undo) ? [undo] : [])]
}

export function receiptSay(one: Done, local: Local): ReceiptSay {
  if (one.removed) return { title: 'Removed', small: `${one.name ? `${one.name}, ` : ''}${titleInside(one.entry, one.itemName)}, ${clockTime(one.entry.at, local)}`, fixes: [{ act: 'putBack', name: 'Put back' }] }
  const plain = said(one, local)
  const { small } = plain
  const [name, fixes] = one.name ? [titleOf(one, one.name, plain.title, local), fixesOf(one, plain.fixes)] : [plain.title, plain.fixes]
  if (one.save === 'saved') return { title: name, small: `${small}, saved`, fixes }
  if (one.save === 'notSaved') return { title: name, small: `${small}, not saved`, wrong: true, fixes }
  // Then where it is matters more than the time, and there's no room for both.
  const many = (one.waiting ?? 0) > 1
  const here = one.kept === false ? 'Not sent yet' : many ? `${one.waiting} on this phone` : 'On this phone'
  return { title: name, small: one.save === 'waiting' ? here : small, fixes }
}
