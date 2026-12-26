// Today and the forms behind its buttons: what the buttons, the cards and the messages say
import { isFeed, type Entry, type Kind, type Side } from '../core/index.ts'
import { lastOf, sideOf, bothSides, firstSide, type Feed, type Log } from '../day/log.ts'
import { together } from './children.ts'
import { amount, contentsWords, details, diaperWords, kindWords, lower, minutesOf, title, whereWords } from './entries.ts'
import { endNames, tapNames } from './more.ts'
import type { Did } from './receipt.ts'
import { tied, ago, clockTime, long, shortDate, since, spanWords, when, type Local } from './time.ts'
import { feedToTell, otherToTell, sleepToTell, diaperToTell, type Here } from './today.ts'

const forWhom = (name: string) => (name ? ` for ${name}` : '')
const side = (one: Side) => `${one} side`

// ---- Today ----

export const buttons = {
  feed: (name = '') => `Log feed${forWhom(name)}`, endFeed: (name = '') => `End feed${forWhom(name)}`, switchTo: (to: Side) => `Switch to ${side(to)}`,
  diaper: (name = '') => `Log diaper${forWhom(name)}`, sleep: (name = '') => `Start sleep${forWhom(name)}`, endSleep: (name = '') => `End sleep${forWhom(name)}`,
  log: (thing: string) => `Log ${thing}`,
} as const

export const recent = { title: 'Recent', edit: 'Edit', end: 'End', endOf: (title: string) => `End: ${title}`, none: 'No entries yet' }

export interface Told {
  lead: string
  time: string // "1 h 17 min ago": its numbers are drawn large
  more: string
}

const timeOf = (utc: number, now: number, local: Local) => {
  const minutes = since(utc, now)
  return minutes === undefined ? when(utc, now, local) : ago(minutes)
}
// After a day the time has the hour already.
const at = (utc: number, now: number, local: Local) => (since(utc, now) === undefined ? '' : clockTime(utc, local))
const joined = (...all: string[]) => all.filter(Boolean).join(', ')

const milk = (one: Entry<'bottle' | 'tube'>, local: Local) => joined(kindWords(one.kind), tied(amount(one.d.ml, local)))
const nursed = (one: Entry<'breast'>) => (sideOf(one) ? `Breast, ${lower(whereWords(one))}` : 'Breast')

export function feedTold(here: Pick<Here, 'log' | 'now' | 'local'>): Told {
  const { now, local } = here
  const one = feedToTell(here)
  if (!one) return { lead: '', time: 'No feeds yet', more: '' }
  if (one.running) {
    const on = sideOf(one)
    const since = one.kind === 'breast' ? one.d.sides?.at(-1)?.at ?? one.at : one.at
    return {
      lead: one.kind === 'breast' ? 'Breastfeeding now' : 'Feeding now', time: long(minutesNow(one, now)),
      more: on ? `${on === 'left' ? 'Left' : 'Right'} side, since ${clockTime(since, local)}` : `Since ${clockTime(one.at, local)}`,
    }
  }
  return {
    lead: one.kind === 'breast' ? 'Last feed started' : 'Last feed', time: timeOf(one.at, now, local),
    more: joined(one.kind === 'breast' ? nursed(one) : milk(one, local), at(one.at, now, local)),
  }
}
const minutesNow = (one: Entry, now: number) => Math.max(0, Math.floor((now - one.at) / 60))

export function sleepTold(here: Pick<Here, 'log' | 'now' | 'local'>): Told {
  const { now, local } = here
  const one = sleepToTell(here)
  if (!one) return { lead: 'Sleep', time: 'No sleep yet', more: '' }
  if (one.running) return { lead: 'Sleeping now', time: long(minutesNow(one, now)), more: `Since ${clockTime(one.at, local)}` }
  const end = one.end ?? one.at
  return { lead: 'Last sleep ended', time: timeOf(end, now, local), more: at(end, now, local) }
}

const diaperKinds = { wet: 'Wet', dirty: 'Dirty', both: 'Wet and dirty', unknown: '' }
export function diaperTold(here: Pick<Here, 'log' | 'now' | 'local'>): Told {
  const { now, local } = here
  const one = diaperToTell(here)
  if (!one) return { lead: 'Diaper', time: 'No diapers yet', more: '' }
  return { lead: 'Last diaper', time: timeOf(one.at, now, local), more: joined(one.kind === 'diaper' ? diaperKinds[one.d.what ?? 'unknown'] : '', at(one.at, now, local)) }
}

export function otherTold(kind: 'pump' | 'solids' | 'medicine' | 'temperature' | 'bath' | 'tummy' | 'note' | 'photo' | 'heart', here: Pick<Here, 'log' | 'now' | 'local'>): Told {
  const { now, local } = here
  const one = otherToTell(kind, here)
  const lead = kind === 'pump' ? 'Pumping' : kindWords(kind)
  if (!one) return { lead, time: 'None yet', more: '' }
  if (one.running) return { lead: `${lead} now`, time: long(minutesNow(one, now)), more: `Since ${clockTime(one.at, local)}` }
  return { lead, time: timeOf(one.at, now, local), more: joined(kind === 'medicine' ? title(one) : '', at(one.at, now, local)) }
}
export const startOrEnd = (kind: 'pump' | 'tummy', runs: boolean) => (runs ? endNames : tapNames)[kind]

// In the switch between two children: "1 h 17 min ago"
export function fedShort(here: Pick<Here, 'log' | 'now' | 'local'>): string {
  const one = feedToTell(here)
  return !one ? 'No feeds yet' : one.running ? 'Feeding now' : `Fed ${lower(timeOf(one.at, here.now, here.local))}`
}
export const childInView = 'Child on this screen'

// "Bottle, 3 oz" and below it "1:03 pm, Ash"
export function rowSay(one: Entry, now: number, local: Local, itemName = '', by = '', inDay = false): { title: string; small: string } {
  const minutes = () => long(minutesOf(one, now))
  const name = one.kind === 'bottle' || one.kind === 'tube' ? milk(one, local)
    : one.kind === 'breast' ? nursed(one)
    : one.kind === 'sleep' ? (one.running ? 'Sleeping now' : joined('Sleep', one.end === undefined ? '' : minutes()))
    : one.kind === 'diaper' ? diaperWords(one)
    : one.kind === 'pump' && one.running ? 'Pumping now'
    : joined(title(one, itemName), details(one, now, local))
  if (one.kind === 'first' && one.d.timeUnknown) return { title: name, small: joined(inDay ? '' : shortDate(one.at, local), by) }
  const day = !inDay && since(one.end ?? one.at, now) === undefined ? when(one.at, now, local) : ''
  const time = one.running ? `Since ${clockTime(one.at, local)}` : day || (one.end !== undefined && one.end - one.at >= 60 ? spanWords(one.at, one.end, local) : clockTime(one.at, local))
  return { title: name, small: joined(time, by) }
}
export const notThere = { waiting: 'Not synced', notSaved: 'Not saved', saved: '' } as const

// ---- What a tap led to ----

export interface Message {
  words: string
  small?: string
}
interface Done {
  did: Did
  entry: Entry
  removed?: boolean | undefined
  save?: 'saved' | 'waiting' | 'notSaved' | undefined
  name: string // With more than one child, whose it is
  itemName: string
  unit?: string | undefined // Of a number the family keeps
  edited: boolean
}
export const notYet = (save: Done['save']) => (save === 'waiting' ? 'Not synced. It’s only on this phone.' : save === 'notSaved' ? 'Not saved' : '')
const timed: readonly Kind[] = ['breast', 'sleep', 'tummy', 'bath']
// A wrong dose or number should be seen at once.
const amounts: readonly Kind[] = ['medicine', 'temperature', 'growth', 'solids', 'pump', 'custom']
// "Bottle for Wren saved, 3 oz". It says "saved" once Clover has it. `undefined` where the older words are as good.
export function savedSay({ did, entry, removed, save, name, itemName, unit, edited }: Done, now: number, local: Local): Message | undefined {
  if (removed || edited || (entry.child?.length ?? 0) > 1 && did === 'switched') return undefined
  const whom = forWhom(name)
  const saved = save === 'saved' ? ' saved' : ''
  const small = notYet(save)
  const say = (words: string): Message => ({ words, ...(small && { small }) })
  // Something from before says when it was.
  const late = !entry.running && now - (entry.end ?? entry.at) > 240 ? when(entry.end ?? entry.at, now, local) : ''
  const lasted = () => long(minutesOf(entry, now))
  const called = isFeed(entry.kind) ? 'Feed' : entry.kind === 'pump' ? 'Pumping' : entry.kind === 'letter' && entry.d.to?.trim() ? `Letter to ${entry.d.to.trim()}` : title(entry, itemName)
  switch (did) {
    case 'bottle': return entry.kind === 'bottle' || entry.kind === 'tube' ? say(joined(`${kindWords(entry.kind)}${whom}${saved}`, amount(entry.d.ml, local), late)) : undefined
    case 'diaper': return entry.kind === 'diaper' ? say(joined(`${diaperWords(entry)}${whom}${saved}`, late)) : undefined
    case 'started': {
      const on = sideOf(entry as Feed)
      return say(joined(`Feed${whom} started${on ? ` on ${side(on)}` : ''}`, now - entry.at > 240 ? clockTime(entry.at, local) : ''))
    }
    case 'switched': return say(`Switched to ${side(sideOf(entry as Feed) ?? 'left')}${whom}`)
    case 'asleep': return say(joined(`Sleep${whom} started`, now - entry.at > 240 ? clockTime(entry.at, local) : ''))
    case 'woke': return say(`Sleep${whom} ended, ${lasted()}`)
    case 'stopped': return say(`${called}${entry.kind === 'pump' ? '' : whom} ended, ${lasted()}`)
    case 'other':
      if (['heart', 'turn', 'pressed', 'child', 'note'].includes(entry.kind)) return undefined // They say whom it went to, or where it is.
      if (entry.running) return say(joined(`${called}${whom} started`, now - entry.at > 240 ? clockTime(entry.at, local) : ''))
      return say(joined(`${called}${whom}${saved}`, timed.includes(entry.kind) && entry.end !== undefined ? lasted() : amounts.includes(entry.kind) ? details(entry, now, local, unit) : '', entry.kind === 'first' ? '' : late))
    case 'changed': return say(`${entry.kind === 'diaper' ? 'Diaper entry' : called}${whom} changed`)
    default: return undefined
  }
}
export const unsynced = (n: number) => `${n === 1 ? '1\u00a0entry isn’t' : `${n}\u00a0entries aren’t`} synced. ${n === 1 ? 'It’s' : 'They’re'} only on this phone.`
export const undone = 'Undone'
export const undo = 'Undo'
export const restore = 'Restore'
export const closeMessage = 'Close message'

// ---- The forms ----

export type Way = 'breast' | 'bottle' | 'tube'
export const form = {
  feed: 'Log feed', pump: 'Log past pumping', diaper: 'Log diaper', sleep: { start: 'Start sleep', over: 'Log sleep' }, bath: 'Log bath',
  way: 'Type of feed', ways: { breast: 'Breast', bottle: 'Bottle', tube: 'Tube feed' } satisfies Record<Way, string>,
  amount: 'Amount', noAmount: 'No amount', less: (step: string) => `${step} less`, more: (step: string) => `${step} more`, type: (is: string) => `${is}. Type another amount.`,
  side: 'Side', sides: { left: 'Left', right: 'Right', both: 'Both' },
  timing: 'Now or in the past', start: { feed: 'Start timer', sleep: 'Start sleep' }, over: { feed: 'Log past feed', sleep: 'Log past sleep' },
  length: { feed: (name: string) => `How long ${name || 'the baby'} fed`, sleep: (name: string) => `How long ${name || 'the baby'} slept`, pump: () => 'How long' }, shorter: 'Shorter', longer: 'Longer',
  diaperType: 'Type of diaper', diapers: { wet: 'Wet', dirty: 'Dirty', both: 'Wet and dirty' },
  when: 'When', whenStarted: 'When it started', whenEnded: 'When it ended',
  whens: [[0, 'Now'], [10, '10 min ago'], [30, '30 min ago'], [60, '1 hr ago']] as const, otherTime: 'Other time', time: 'Date and time',
  details: 'Add details',
  future: 'This time is in the future. Choose an earlier time.', noTime: 'Choose a date and time', tubeToo: 'Tube feeding? Change this in Settings', wayFirst: 'Choose the type of feed first', sideFirst: 'Choose a side first',
} as const
export const lastStarted = (log: Log, now: number, next: Side | undefined): string => {
  const last = lastOf(log.feeds.filter((one) => one.kind === 'breast'), now)
  const first = last && firstSide(last)
  return first && first !== next ? `(last ${bothSides(last) ? 'started' : 'was'} ${first})` : ''
}
export const contentsSay = (contents: string | undefined) => contentsWords[contents ?? ''] ?? ''

// What Save says it does, with whom it's for once there's more than one child
export function saveSay(one: Entry, names: readonly string[]): string {
  const whom = forWhom(together(names))
  switch (one.kind) {
    case 'bottle': return `Save bottle${whom}`
    case 'tube': return `Save tube feed${whom}`
    case 'diaper': return `Save ${lower(diaperWords(one))}${whom}`
    case 'sleep': return one.running ? `Start sleep${whom}` : `Save sleep${whom}`
    case 'breast': {
      const on = one.d.sides?.[0]?.side
      return one.running ? `Start feed${whom}${on ? ` on ${side(on)}` : ''}` : `Save feed${whom}`
    }
    case 'pump': return 'Save pumping'
    default: return `Save ${lower(kindWords(one.kind))}${whom}`
  }
}
