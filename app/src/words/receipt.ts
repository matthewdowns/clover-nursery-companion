// What the receipt says about the entry that was just saved, and how to fix it with one more tap
import { isFeed, stepVolume, type Entry, type SaveState } from '../core/index.ts'
import { bothSides, sideOf } from '../day/log.ts'
import { amount, diaperWords, lower, minutesOf, sideWords, title, titleInside } from './entries.ts'
import { clockTime, long, type Local } from './time.ts'

export type Did = 'diaper' | 'bottle' | 'started' | 'switched' | 'stopped' | 'asleep' | 'woke' | 'other'
export type FixAct = 'undo' | 'putBack' | 'dirtyToo' | 'wetToo' | 'earlier' | 'endedEarlier' | 'change' | 'less' | 'more' | 'amount' | 'keepGoing' | 'stillAsleep' | 'endSleep'
export interface Fix {
  act: FixAct
  name: string
  label?: string // For a screen reader, where the name is short or only a sign
  tiny?: string // Where there's hardly any room
}
export interface ReceiptSay {
  title: string
  small: string
  wrong?: boolean // It wasn't saved.
  waits?: boolean // It's only on this phone.
  fixes: Fix[]
}
export interface Done {
  did: Did
  entry: Entry
  removed?: boolean | undefined
  save?: SaveState | undefined // Missing while nothing should be said about it yet
  asleep?: boolean // The baby was asleep when this feed started.
  itemName?: string
}

const undo: Fix = { act: 'undo', name: 'Undo' }
const earlier: Fix = { act: 'earlier', name: '5 min earlier', tiny: '−5 min' }
// After a feed of an hour nobody knows how long ago it really ended, so then its page asks.
const ended = (minutes: number, most: number): Fix =>
  minutes < most ? { act: 'endedEarlier', name: '−5 min', label: 'It ended 5 min earlier' } : { act: 'change', name: 'Earlier', label: 'It ended earlier' }

function said({ did, entry, asleep, itemName }: Done, local: Local): ReceiptSay {
  const at = clockTime(entry.at, local)
  const minutes = minutesOf(entry, entry.end ?? entry.at)
  const length = long(minutes)
  if (did === 'diaper' && entry.kind === 'diaper') {
    const what = entry.d.what
    const fixes: Fix[] = what === 'wet' ? [{ act: 'dirtyToo', name: 'Dirty too' }] : what === 'dirty' ? [{ act: 'wetToo', name: 'Wet too' }] : []
    return { title: diaperWords(entry), small: at, fixes: [...fixes, undo] }
  }
  if (did === 'bottle' && (entry.kind === 'bottle' || entry.kind === 'tube')) {
    const name = entry.kind === 'tube' ? 'Tube' : 'Bottle'
    if (entry.d.ml === undefined) return { title: name, small: at, fixes: [{ act: 'amount', name: 'How much?' }, undo] }
    const step = (by: number) => (local.units.volume === 'oz' ? 'Half an ounce' : `${Math.abs(stepVolume(entry.d.ml!, by, local.units) - entry.d.ml!) || 5} ml`)
    return {
      title: `${name}, ${amount(entry.d.ml, local)}`,
      small: at,
      fixes: [{ act: 'less', name: '−', label: `${step(-1)} less` }, { act: 'more', name: '+', label: `${step(1)} more` }, undo],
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
    const first: Fix = entry.kind === 'pump' && entry.d.leftMl === undefined && entry.d.rightMl === undefined ? { act: 'amount', name: 'How much?' } : ended(minutes, 60)
    return { title: `${what} ${length}`, small: where, fixes: [first, { act: 'keepGoing', name: 'Keep going', tiny: 'Undo' }] }
  }
  if (did === 'asleep') return { title: 'Asleep', small: at, fixes: [earlier, undo] }
  if (did === 'woke') return { title: `Slept ${length}`, small: clockTime(entry.end ?? entry.at, local), fixes: [ended(minutes, 720), { act: 'stillAsleep', name: 'Still asleep', tiny: 'Undo' }] }
  if (entry.kind === 'temperature' && entry.d.value !== undefined) return { title: `${entry.d.value.toFixed(1)} °${entry.d.unit ?? ''}`, small: at, fixes: [undo] }
  return { title: entry.running && entry.kind === 'pump' ? 'Pumping' : title(entry, itemName), small: at, fixes: [undo] }
}

export function receiptSay(one: Done, local: Local): ReceiptSay {
  if (one.removed) return { title: 'Removed', small: `${titleInside(one.entry, one.itemName)}, ${clockTime(one.entry.at, local)}`, fixes: [{ act: 'putBack', name: 'Put back' }] }
  const { title: name, small, fixes } = said(one, local)
  if (one.save === 'saved') return { title: name, small: `${small}, saved`, fixes }
  if (one.save === 'notSaved') return { title: name, small: `${small}, not saved`, wrong: true, fixes }
  return one.save === 'waiting' ? { title: name, small: `${small}, not sent yet`, waits: true, fixes } : { title: name, small, fixes }
}
