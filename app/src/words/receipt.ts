// What the receipt says about the entry that was just saved, and how to fix it with one more tap
import { addVolumes, childOf, isFeed, stepVolume, type Entry, type SaveState } from '../core/index.ts'
import { daysBetween } from '../day/line.ts'
import { sideOf } from '../day/log.ts'
import { amount, amountOf, contentsWords, details, diaperWords, lower, minutesOf, title } from './entries.ts'
import { clockTime, long, monthAndDay, monthDay, shortDate, spanWords, tied, type Local } from './time.ts'

export type Did = 'diaper' | 'bottle' | 'started' | 'switched' | 'stopped' | 'asleep' | 'woke' | 'born' | 'other' | 'changed'
export type FixAct = 'undo' | 'putBack' | 'dirtyToo' | 'wetToo' | 'earlier' | 'endedEarlier' | 'change' | 'less' | 'more' | 'amount' | 'goOn' | 'stop' | 'endSleep' | 'otherSide' | 'aBottle' | 'too' | 'signs'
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
  full?: boolean // Where there isn't room for all of its buttons, some can go: its page has the same.
  fixes: Fix[]
}
export interface Done {
  did: Did
  entry: Entry
  removed?: boolean | undefined
  save?: SaveState | undefined // Missing while nothing should be said about it yet
  asleep?: boolean // The baby is asleep, by the log, and this says otherwise.
  woken?: boolean // One of its buttons ended that sleep.
  itemName?: string
  steps?: readonly string[] // What its buttons did since. Undo takes back the last one, and no more.
  changed?: boolean // Somebody else changed the entry elsewhere, and Undo would take that back too.
  to?: string // Who else is in the family
  last?: number | undefined // When there was one just like it, if that wasn't long ago
  earliest?: number // When the one before it ended
  name?: string // Whose it is, with more than one child
  onShelf?: boolean // Their buttons are on a shelf, which has no other side and no bottle.
  among?: number // It's the last of so many that were added together.
  too?: string // Somebody who could have had the same
  left?: string // What was measured at a visit that's deleted, if it stays. It's an entry of its own. Empty if it's deleted too.
}

const undo: Fix = { act: 'undo', name: 'Undo' }
const undoChange: Fix = { act: 'undo', name: 'Undo change' }
const remove: Fix = { act: 'undo', name: 'Delete entry' }
const undoLast: Fix = { act: 'undo', name: 'Undo\u00a0last entry' }
const setStart: Fix = { act: 'change', name: 'Set start\u00a0time' }
const setEnd: Fix = { act: 'change', name: 'Set end\u00a0time' }
const stop: Fix = { act: 'stop', name: 'End' }

// How many minutes further back one tap puts a start: 5, but never into the one before it
export const startsBack = (at: number, earliest = 0) => Math.min(5, Math.floor((at - earliest) / 60))
// Seconds that one tap takes off the end
export const endsBack = 300

const kindOf = ({ kind }: Entry) => (kind === 'sleep' ? 'sleep' : isFeed(kind) ? 'feed' : 'timer')
// A helper can't change what a parent started, so it goes on as a new one.
export const goesOnAnew = (entry: Entry) => `Start new ${kindOf(entry)}`

// Nobody gave these an hour, only a day.
const isOfDay = (entry: Entry) => entry.kind === 'pressed' || entry.kind === 'month' || (entry.kind === 'first' && !!entry.d.timeUnknown)

function said({ did, entry, asleep, woken, itemName, steps = [], to = '', last, earliest }: Done, local: Local, now: number): ReceiptSay {
  if (did === 'changed') return { title: `${title(entry, itemName)} edited`, small: isOfDay(entry) ? 'Baby book' : shortDate(entry.at, local), fixes: [undo] }
  const past = did === 'other' && entry.end !== undefined // Logged later, so it says from when to when.
  // What's from another day says so.
  const days = now - entry.at > 43_200 ? daysBetween(entry.at, now, local.zone) : 0
  const day = days ? `${days === 1 ? 'Yesterday' : shortDate(entry.at, local)}, ` : ''
  const at = day + (past ? spanWords(entry.at, entry.end!, local) : clockTime(entry.at, local))
  // A second tap by accident looks just like the first one, unless the words say so.
  const small = `${at}${last === undefined ? '' : `, last\u00a0one ${clockTime(last, local)}`}${woken ? ', sleep\u00a0ended' : ''}`
  const oneMore = (name: string) => (last === undefined ? name : `Another ${lower(name)}`)
  const waking: Fix[] = asleep ? [{ act: 'endSleep', name: 'End sleep' }] : []
  const minutes = minutesOf(entry, entry.end ?? entry.at)
  const length = long(minutes)
  const back = startsBack(entry.at, earliest)
  const start: Fix = back > 0 ? { act: 'earlier', name: `Start\u00a0${back}\u00a0min earlier`, tiny: `${back}\u00a0min earlier` } : setStart
  // After a feed of an hour nobody knows how long ago it really ended, so then its page asks.
  const end = (most: number): Fix => (minutes < most && (entry.end ?? now) - endsBack >= entry.at + 60 ? { act: 'endedEarlier', name: 'End\u00a05\u00a0min earlier' } : setEnd)
  const what = entry.kind === 'pump' ? 'Pumping' : title(entry, itemName) // "Pump started" would be the machine.
  if (steps.includes('goOn')) return { title: `${what} resumed`, small: `Since ${at}`, fixes: [undo] }

  if (did === 'diaper' && entry.kind === 'diaper') {
    const { what: which } = entry.d
    const also: Fix[] = which === 'wet' ? [{ act: 'dirtyToo', name: 'Also dirty' }] : which === 'dirty' ? [{ act: 'wetToo', name: 'Also wet' }] : []
    return { title: oneMore(diaperWords(entry)), small, fixes: [...waking, ...also, undo] }
  }
  if ((did === 'bottle' || did === 'other') && (entry.kind === 'bottle' || entry.kind === 'tube')) {
    const name = oneMore(entry.kind === 'tube' ? 'Tube feed' : 'Bottle')
    if (entry.d.ml === undefined) return { title: name, small, fixes: [...waking, { act: 'amount', name: 'Add amount', tiny: 'Amount' }, undo] }
    // How much a tap changes, because it goes to the next half ounce. From the smallest amount there's no less.
    const step = (by: number) => amount(addVolumes(Math.abs(stepVolume(entry.d.ml!, by, local.units) - entry.d.ml!), 0, local.units), local)
    const less: Fix[] = stepVolume(entry.d.ml, -1, local.units) < entry.d.ml ? [{ act: 'less', name: `−${step(-1)}`, label: `${step(-1)} less`, tiny: `−${step(-1).split(' ')[0]}` }] : []
    return {
      title: last === undefined ? milk(entry, local) : `${name}, ${amount(entry.d.ml, local)}`, small,
      fixes: [...waking, ...less, { act: 'more', name: `+${step(1)}`, label: `${step(1)} more`, tiny: `+${step(1).split(' ')[0]}` }, undo],
    }
  }
  if (did === 'switched' && entry.kind === 'breast') return { title: `Switched to ${sideOf(entry) ?? 'other'} side`, small: clockTime(entry.d.sides?.at(-1)?.at ?? entry.at, local), fixes: [undo] }
  if (did === 'started') return { title: `${what} started`, small, fixes: [...(asleep ? waking : [start]), undo] }
  if (did === 'asleep') return { title: 'Sleep started', small, fixes: [start, undo] }
  const span = entry.end === undefined ? at : spanWords(entry.at, entry.end, local)
  const goOn: Fix = { act: 'goOn', name: `Resume ${kindOf(entry)}` }
  if (did === 'woke') return { title: `Slept ${length}`, small: span, fixes: [end(720), goOn] }
  if (entry.kind === 'pump' && entry.end !== undefined) {
    const { leftMl, rightMl } = entry.d
    const empty = leftMl === undefined && rightMl === undefined
    const title = empty ? `Pumped for ${length}` : `Pumped ${amount(addVolumes(leftMl ?? 0, rightMl ?? 0, local.units), local)}`
    return { title, small: span, fixes: did === 'stopped' ? [empty ? { act: 'amount', name: 'Add amount', tiny: 'Amount' } : end(60), goOn] : [undo] }
  }
  const fed = entry.kind === 'breast' ? `Breastfed for ${length}` : isFeed(entry.kind) ? `Fed for ${length}` : `${what}, ${length}`
  if (did === 'stopped') return { title: fed, small: span, fixes: [end(60), goOn] }
  if (past && (entry.kind === 'breast' || entry.kind === 'sleep')) return { title: entry.kind === 'sleep' ? `Slept ${length}` : fed, small, fixes: [undo] }
  if (entry.kind === 'child') {
    const { name, born } = childOf(entry)
    return { title: `${name ? `${name}, born` : 'Born'}${born ? ` ${monthAndDay(born, local)}` : ''}`, small: 'Birth date', fixes: [undo] }
  }
  // These are for the other parent, so it says that they went there.
  if (entry.kind === 'heart') return { title: `Heart sent${to && ` to ${to}`}`, small, fixes: [undo] }
  if (entry.kind === 'turn') return { title: to ? `You asked ${to} to take over` : 'Handoff sent', small, fixes: [undo] }
  if (entry.kind === 'letter') return { title: `Letter${entry.d.to?.trim() ? ` to ${entry.d.to.trim()}` : ''}`, small, fixes: [undo] }
  if (entry.kind === 'pressed') return { title: 'Added to the baby book', small: drawn(entry, local), fixes: [undo] }
  if (isOfDay(entry)) return { title: what, small: 'Baby book', fixes: [undo] }
  // Whatever the number is, a tick beside it doesn't say that it's a good one.
  if (entry.kind === 'temperature' && entry.d.value !== undefined) return { title: `${entry.d.value.toFixed(1)} °${entry.d.unit ?? ''}`, small, fixes: [{ act: 'signs', name: 'When to call the doctor', tiny: 'When to call' }, undo] }
  if (entry.kind === 'growth') return { title: details(entry, now, local) || what, small, fixes: [undo] }
  if (entry.kind === 'note' && to) return { title: `Note sent to ${to}`, small, fixes: [undo] }
  if (entry.kind === 'note' && entry.d.pinned) return { title: 'Note pinned to Today', small, fixes: [undo] }
  // A wrong dose should be seen at once. In front, nothing cuts it off.
  const dose = entry.kind === 'medicine' ? amountOf(entry) : ''
  if (dose) return { title: what, small: `${tied(dose)}, ${at}`, fixes: [undo] }
  return entry.running ? { title: `${what} started`, small, fixes: [start, undo] } : { title: what, small, fixes: [...waking, undo] }
}

// "3 oz breast milk". What was in it comes from the last one, so it's there to be seen.
function milk({ kind, d, child }: Entry<'bottle'> | Entry<'tube'>, local: Local): string {
  const what = d.contents === 'mixed' ? 'milk and formula' : lower(contentsWords[d.contents ?? ''] ?? '')
  return `${amount(d.ml, local)} ${kind === 'tube' ? `${what} by tube`.trim() : what || 'bottle'}${(child?.length ?? 0) > 1 ? ' each' : ''}`
}

// With more than one child, whose it is comes first. It's the one thing that nobody may have to look for.
const titleOf = (entry: Entry, name: string, plain: string) => (['heart', 'turn', 'letter', 'child'].includes(entry.kind) ? plain : `${name}: ${plain}`)
// A long name would push the last button into a row of its own.
const alsoFor = (name: string): Fix => ({ act: 'too', name: `Same\u00a0for ${name}`, ...(name.length > 7 && { tiny: 'Same\u00a0for both' }), label: `Same for ${name}` })
function fixesOf({ did, entry, onShelf, too }: Done, plain: readonly Fix[]): Fix[] {
  const side = entry.kind === 'breast' && did === 'started' ? sideOf(entry) : undefined
  const first: Fix[] = onShelf && entry.kind === 'breast' && did === 'started'
    ? [...(side ? [{ act: 'otherSide' as const, ...(side === 'left' ? { name: 'Right', label: 'Change to right' } : { name: 'Left', label: 'Change to left' }) }] : []), { act: 'aBottle', name: 'Bottle', label: 'Change to bottle' }]
    // With "Same for Lark", Undo and End the row is full. Its page has the start too.
    : plain.filter((one) => one !== undo && !(too && did === 'other' && entry.running && one.act !== 'endSleep'))
  // Who isn't awake yet by the log has "End sleep" there, and the other one has the same button in their own row.
  return [...first, ...(too && !first.some(({ act }) => act === 'endSleep') ? [alsoFor(too)] : []), ...(plain.includes(undo) ? [undo] : [])]
}

// The day itself stays in Days.
const drawn = (entry: Entry, local: Local) => `Drawing of ${monthDay(entry.at, local)}`

function gone({ entry, itemName, name }: Done, local: Local): string {
  if (entry.kind === 'pressed') return `${name ? `${name}: ` : ''}Removed from the baby book`
  if (entry.kind === 'heart' || entry.kind === 'turn') return entry.kind === 'heart' ? 'Heart taken back' : 'Handoff canceled'
  const how = (entry.kind === 'bottle' || entry.kind === 'tube') && entry.d.ml !== undefined ? amount(entry.d.ml, local) : ''
  const what = how ? `${how} ${entry.kind === 'tube' ? 'tube feed' : 'bottle'}` : title(entry, itemName)
  return `${name ? `${name}: ` : ''}${what} deleted`
}

export function receiptSay(one: Done, local: Local, now = one.entry.end ?? one.entry.at): ReceiptSay {
  if (one.removed) return { title: gone(one, local), small: one.left ? `Measurements still saved: ${one.left.split(', ').map(tied).join(', ')}` : one.left === '' ? 'Measurements deleted too' : one.entry.kind === 'pressed' ? drawn(one.entry, local) : isOfDay(one.entry) ? 'Baby book' : one.entry.kind === 'heart' && one.to ? `${one.to} can’t see it anymore` : clockTime(one.entry.at, local), fixes: [{ act: 'putBack', name: 'Restore' }] }
  const [among, saving] = [one.among ?? 1, one.save === 'saved' ? ' · Saved' : one.save === 'notSaved' ? ' · Not saved' : one.save === 'waiting' ? ' · Not synced' : '']
  if (among > 1 && !one.steps?.length && !one.changed) {
    const title = `${among} entries added`
    return { title: one.name ? titleOf(one.entry, one.name, title) : title, small: `Last: ${lower(said({ ...one, last: undefined }, local, now).title)}${saving}`, ...(one.save && { is: one.save }), full: false, fixes: [undoLast] }
  }
  const plain = said(one, local, now)
  const { small } = plain
  const [name, all] = one.name ? [titleOf(one.entry, one.name, plain.title), fixesOf(one, plain.fixes)] : [plain.title, plain.fixes]
  // Its last button takes back the last tap. Before the first of them, that's the entry, or the end of a timer.
  const step = one.steps?.at(-1)
  const last = step && step !== 'goOn' ? undoChange : (one.changed || one.woken) && all.at(-1) === undo && !['switched', 'born', 'changed'].includes(one.did) ? remove : undefined
  // A timer that just began has its End right away, where it is a moment later.
  const fixes = [...all.map((it) => (last && (it === undo || it.act === 'goOn') ? last : it)), ...(one.did === 'other' && one.entry.running ? [stop] : [])]
  const full = fixes.length > 2 && (!!one.asleep || !!one.woken || fixes.at(-1) === stop)
  return { title: name, small: small + saving, ...(one.save && { is: one.save }), full, fixes }
}
