// What Today says where it holds more than one child: on each shelf, on the line of an older one, and over the picture
import type { Child } from '../core/index.ts'
import type { Log } from '../day/log.ts'
import { of } from './children.ts'
import { details, lower, title } from './entries.ts'
import { ago, long, monthAndDay, since, type Local } from './time.ts'
import { diaperTile, feedToTell, sleepTile, who, type FeedSay, type Here, type Say } from './today.ts'

// "1 h 15" and "55 min" are as clear as with every unit, and shorter.
const short = (words: string) => words.replace(/ ago$/, '').replace(/( h \d+) min$/, '$1')

// In half a block there's no room for who it was from.
export const tight = (words: string) => words.split(',')[0]!

// ---- A shelf ----

// "Left, fed 1 h 15" on the key says what it does, and why now. Whoever hears it gets the name and the rest around it.
export interface Key {
  before: string
  name: string
  after: string
  small: string
  fed: boolean // It's how long ago the last feed was.
}
export function feedKey(name: string, { main, running }: FeedSay, here: Here): Key {
  const one = feedToTell(here)
  const minutes = one && since(one.at, here.now)
  const small = minutes === undefined ? '' : running ? short(long(minutes)) : minutes ? short(ago(minutes)) : 'just fed'
  const its = { before: `Feed ${name}, `, after: '', small, fed: !running && !!minutes }
  switch (main.act) {
    case 'stop': return { ...its, before: '', name: 'Stop', after: ` ${of(name)} feed` }
    case 'left': return { ...its, name: 'Left', after: ' side' }
    case 'right': return { ...its, name: 'Right', after: ' side' }
    case 'bottle': return { ...its, name: main.rest ?? 'Bottle', after: main.rest ? ' bottle' : '' }
    case 'tube': return { ...its, name: main.rest ?? 'Tube', after: main.rest ? ' by tube' : '' }
    default: return { ...its, before: '', name: 'Feed', after: ` ${name}` }
  }
}
export const feedThem = (name: string) => `Feed ${name}: `

export interface Lately {
  about: 'diaper' | 'sleep'
  words: string
  full: string
}
// "diaper 55 min", "awake 1 h 26"
export function latelyOf(here: Here): Lately[] {
  const [change, nap] = [diaperTile(here), sleepTile(here)]
  return ([['diaper', change], ['sleep', nap]] as const).flatMap(([about, one]) => (one.words ? [{ about, words: `${lower(one.name)} ${lower(short(one.words))}`, full: `${lower(one.name)} ${lower(one.words)}` }] : []))
}

export const shelfWords = {
  wet: (name: string) => `${name}, wet diaper`, dirty: (name: string) => `${name}, dirty diaper`,
  asleep: 'Asleep', isAsleep: (name: string) => `${name} is asleep now`, wokeUp: (name: string) => `${name} woke up`,
} as const

// ---- Somebody without a shelf ----

// How old they are, or what they had for being ill, as long as that matters
export function onLine(one: Child, { others }: Log, now: number, local: Local): string {
  if (!one.born) return one.due ? `due ${monthAndDay(one.due, local)}` : 'on the way'
  const had = others.findLast((two) => (two.kind === 'temperature' || two.kind === 'medicine') && two.at <= now && now - two.at < 86400)
  if (!had) return who(one, now, local).rest
  return `${[lower(title(had)), details(had, now, local)].filter(Boolean).join(', ')}, ${ago(since(had.at, now) ?? 0)}`
}

// ---- Over the picture ----

export const lookBackOf = (name: string) => `Look back in ${of(name)} day`

// "Wren fed", "Wren is feeding", "Wren, last night"
export function afterName({ lead }: Say, looking: boolean): string {
  if (!lead) return ''
  if (looking) return `, ${lower(lead)}`
  return lead === 'Feeding' ? ' is feeding' : ` ${lower(lead)}`
}
