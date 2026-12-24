// What Today says: the sentence, the tiles, the feed button and the corners
import { civil, isFeed, minutesBetween, sideMinutes, type Child, type Entry, type Family, type FlowerName, type Kind, type Now, type Side } from '../core/index.ts'
import { daysBetween } from '../day/line.ts'
import { awakeSince, bothSides, during, endOf, lastMilk, lastOf, nextSide, otherSide, sideOf, type Feed, type Log } from '../day/log.ts'
import { together } from './children.ts'
import { amount, details, diaperWords, feedTimes, feedWords, kindWords, lower, sideWords, title } from './entries.ts'
import { age, ago, clockPiece, clockTime, inWords, lengthPieces, long, monthAndDay, since, when, whenPiece, type Local, type Piece } from './time.ts'

export interface Here {
  log: Log
  now: number
  local: Local
  me: number | undefined // The person this phone belongs to
  nameOf: (person: number | undefined) => string
}

// ---- The sentence ----

export interface Say {
  lead: string
  pieces: Piece[]
  ago: boolean // "ago" comes after them.
  big: string // The same in one line
  more: string
  brief?: string // The same where there's less room
  time: boolean // It's a time of day, and not how long.
}
const timed = (lead: string, piece: Piece, more: string): Say => ({ lead, pieces: [piece], ago: false, big: inWords([piece]), more, time: true })

export const rightNow: Piece = { n: 'Just now', unit: '' }
const plain = (big: string): Say => ({ lead: '', pieces: [], ago: false, big, more: '', time: false })
// What stands on the buttons
export const keys = {
  bottle: 'Log bottle', wet: 'Wet', dirty: 'Dirty', asleep: 'Start sleep', awake: 'End sleep', add: 'Add', start: 'Start', stop: 'End', letter: (name: string) => (name ? `Write ${name} a\u00a0letter` : 'Write a letter'), room: 'Room', born: 'Enter birth date',
} as const
export type BelowAct = 'wet' | 'dirty' | 'asleep' | 'awake' | 'add' | 'start' | 'stop'

export const ready = plain('No feeds yet')
export const noSleep = plain('No sleep yet')
export const waitingFor = (due: string | undefined, local: Local) => plain(due ? `Due ${monthAndDay(due, local, 'short').replace(' ', '\u00a0')}` : 'Not born yet')

// What the sentence is about, to open it and put it right. A bottle given during a breastfeed doesn't end it.
export const feedToTell = ({ log, now }: Pick<Here, 'log' | 'now'>): Feed | undefined => during(log.feeds, now) ?? lastOf(log.feeds, now)
export const diaperToTell = ({ log, now }: Pick<Here, 'log' | 'now'>): Entry | undefined => lastOf(log.diapers, now)
export const sleepToTell = ({ log, now }: Pick<Here, 'log' | 'now'>): Entry | undefined => during(log.sleeps, now) ?? lastOf(log.sleeps, now)
export const otherToTell = (kind: Kind, { log, now }: Pick<Here, 'log' | 'now'>): Entry | undefined => lastOf(log.others.filter((one) => one.kind === kind), now)

// The minutes on the side it's on now, and on the other one before it. Together they're as many as the whole feed has.
function onSides(one: Feed, side: Side, now: number) {
  const here = sideMinutes(one, now)[side]
  return { here, there: Math.max(0, minutesBetween(one.at, now) - here) }
}

export const lastBegan = 'Last feed started'
export function feedSentence({ log, now, local, me, nameOf }: Here): Say {
  const one = feedToTell({ log, now })
  if (!one) return ready
  const side = sideOf(one)
  if (endOf(one) > now) {
    const minutes = minutesBetween(one.at, now)
    // How long it has been on this side is what tells a parent when to stop.
    const more = !side ? '' : bothSides(one) ? `${sideWords[side]}, ${long(onSides(one, side, now).here)}` : sideWords[side]
    return { lead: 'Feeding', pieces: lengthPieces(minutes), ago: false, big: minutes ? long(minutes) : 'Just started', more, time: false }
  }
  const from = one.by !== me ? nameOf(one.by) : ''
  const brief = feedWords(one, now, local, from)
  const minutes = since(one.at, now)
  // It counts from the start, and with a feed whose end is told too that has to be said.
  const lead = one.kind === 'breast' && one.end !== undefined && one.end - one.at >= 60 ? lastBegan : 'Fed'
  if (minutes === undefined) return timed(lead, whenPiece(one.at, now, local), brief)
  return {
    lead, pieces: minutes ? lengthPieces(minutes) : [rightNow], ago: minutes > 0, big: ago(minutes), more: feedTimes(one, local, from), brief, time: false,
  }
}

// Nobody stays awake for so long. It only means that a sleep wasn't written down.
const mostAwake = 12 * 3600
const upSince = (log: Log, now: number) => {
  const at = awakeSince(log, now)
  return at !== undefined && now - at < mostAwake ? at : undefined
}

// For a family that doesn't write feeds down
export function sleepSentence({ log, now, local }: Here): Say {
  const one = during(log.sleeps, now)
  const from = one?.at ?? upSince(log, now)
  if (from !== undefined) {
    const minutes = minutesBetween(from, now)
    return {
      lead: one ? 'Asleep' : 'Awake', pieces: minutes ? lengthPieces(minutes) : [rightNow], ago: false, big: minutes ? long(minutes) : 'Just now', more: `Since ${when(from, now, local)}`, time: false,
    }
  }
  const woke = awakeSince(log, now)
  return woke === undefined ? noSleep : timed('Slept until', whenPiece(woke, now, local), '')
}

const isNight = (hour: number) => hour >= 18 || hour < 6
function thatTime(at: number, now: number, { zone }: Local) {
  // Days that change at six in the morning, so a night is in one of them
  const evenings = daysBetween(at, now, { offsetAt: (utc) => zone.offsetAt(utc) - 6 * 3600 })
  const [then, today] = [civil(at, zone).hour, civil(now, zone).hour]
  if (isNight(then) && isNight(today) && !evenings) return 'Earlier tonight'
  if (isNight(then) && evenings === 1) return 'Last night'
  return daysBetween(at, now, zone) ? 'Yesterday' : 'Earlier today'
}

// What was going on at a moment that someone looks back to
export function entryAt(at: number, { log, now }: Pick<Here, 'log' | 'now'>): Entry | undefined {
  const off = (one: Entry) => Math.abs(one.at - at)
  const near = (list: readonly Entry[], within: number) => list.filter((one) => one.at <= now && off(one) < within).sort((a, b) => off(a) - off(b))[0]
  // A tap on a feed or a diaper goes right to it. It tells about that one, also if it's a bottle given during another feed.
  return near(log.feeds, 30) ?? near(log.diapers, 30) ?? during(log.feeds, at) ?? near(log.feeds, 420) ?? near(log.diapers, 300) ?? near(log.others, 300) ?? during(log.sleeps, at)
}
// While someone looks back in the picture, it says so: "Fed yesterday at 12:02 pm", and what it was. A feed or a diaper has
// its own time, also a few minutes beside it.
export function lookingBack(at: number, here: Here): Say {
  const { log, now, local, me, nameOf } = here
  const one = entryAt(at, here)
  const then = (what: string, more: string, when = at) => {
    const day = thatTime(when, now, local)
    return timed(what ? `${what} ${lower(day)} at` : day, clockPiece(when, local), more)
  }
  if (!one) {
    const up = upSince(log, at)
    return up === undefined ? then('', '') : then('Awake', `Since ${clockTime(up, local)}`)
  }
  if (isFeed(one.kind)) return then('Fed', feedWords(one as Feed, Math.min(now, endOf(one)), local, one.by !== me ? nameOf(one.by) : ''), one.at)
  if (one.kind === 'diaper') return then('Changed', diaperWords(one), one.at)
  if (one.kind === 'sleep') return then('Asleep', `Since ${clockTime(one.at, local)}`)
  return then('', [title(one), details(one, now, local)].filter(Boolean).join(', '), one.at)
}

// ---- The tiles ----

export interface Tile {
  name: string
  pieces: Piece[]
  ago: boolean
  words: string
  what?: string // The second line, where there's room for one: "Wet, 12:51 pm" and "Since 12:43 pm"
  at?: string
}
const bare = (name: string): Tile => ({ name, pieces: [], ago: false, words: '' })
const diaperTypes = { wet: 'Wet', dirty: 'Dirty', both: 'Wet and dirty', unknown: '' }
function second(one: Entry, local: Local): Pick<Tile, 'what' | 'at'> {
  const what = one.kind === 'diaper' ? diaperTypes[(one as Entry<'diaper'>).d.what ?? 'unknown'] : one.kind === 'medicine' ? title(one) : ''
  const time = one.timeQuality === 'unknown' ? '' : clockTime(one.at, local)
  return { what, at: what || !time ? time : `At ${time}` }
}

function lastTile(name: string, one: Entry | undefined, { now, local }: Here): Tile {
  if (!one) return bare(name)
  const minutes = since(one.at, now)
  if (minutes === undefined) {
    const piece = whenPiece(one.at, now, local)
    return { name, pieces: [piece], ago: false, words: inWords([piece]), ...second(one, local), at: '' }
  }
  return { name, pieces: minutes ? lengthPieces(minutes) : [rightNow], ago: minutes > 0, words: ago(minutes), ...second(one, local) }
}
const from = (start: number, local: Local) => `Since ${clockTime(start, local)}`
const goingOn = (name: string, minutes: number): Tile => ({ name, pieces: minutes ? lengthPieces(minutes) : [rightNow], ago: false, words: minutes ? long(minutes) : 'Just now' })

export const diaperTile = (here: Here) => lastTile('Diaper', diaperToTell(here), here)

export function otherTile(kind: Kind, here: Here): Tile {
  const one = otherToTell(kind, here)
  return one?.running ? { ...goingOn(kindWords(kind), minutesBetween(one.at, here.now)), what: from(one.at, here.local) } : lastTile(kindWords(kind), one, here)
}

export function sleepTile({ log, now, local }: Here): Tile & { asleep: boolean } {
  const one = during(log.sleeps, now)
  const start = one?.at ?? upSince(log, now)
  if (start === undefined) return { ...bare('Sleep'), asleep: false }
  return { ...goingOn(one ? 'Asleep' : 'Awake', minutesBetween(start, now)), what: from(start, local), asleep: !!one }
}

// ---- The feed button ----

// side: it asks which one. ask: nobody has said yet how this baby is fed.
export type FeedAct = Side | 'bottle' | 'tube' | 'amount' | 'switch' | 'stop' | 'side' | 'ask'
export interface FeedButton {
  act: FeedAct
  name: string // What a tap does
  small?: string // Which side, or how much
  why?: string // Why that, where there's room for it
  line?: string // Name and side or amount in one
  full?: string // All of it, where a small key shows less
}
// What a screen reader says for it. Whoever talks to their phone says what they see, so those words are in it, in the same order: Blocks
// has the amount below the word.
export const inFull = ({ act, name, small, why, full }: FeedButton, below = false) =>
  below && act === 'bottle' && small ? `${name}, ${small}` : full ?? [name, small && lower(small), why].filter(Boolean).join(', ')
export interface FeedSay {
  main: FeedButton
  beside: FeedButton[]
  running: boolean
}

const nurse = 'Breastfeed'
const right: FeedButton = { act: 'right', name: 'Right', full: `${nurse}, start right side` }
const left: FeedButton = { act: 'left', name: 'Left', full: `${nurse}, start left side` }

// `next` where it depends on more than their own log
export function feedSay({ log, now, local }: Here, { feeds }: Pick<Family, 'feeds'>, next = nextSide(log, now)): FeedSay {
  const one = during(log.feeds, now)
  const much = (kind: 'bottle' | 'tube') => amount(lastMilk(log, kind, now).ml, local)
  // It's saved with the amount of the last one, so that's on the button.
  const usual = much('bottle')
  const bottle: FeedButton = { act: 'bottle', name: keys.bottle, ...(usual && { small: usual }), full: `Log ${usual ? `${usual} ` : ''}bottle` }
  if (one) {
    const side = sideOf(one)
    const what = side ? sideWords[side] : one.kind === 'breast' ? 'Feeding' : one.kind === 'tube' ? 'Tube feed' : 'Bottle'
    const { here, there } = side && bothSides(one) ? onSides(one, side, now) : { here: 0, there: 0 }
    return {
      running: true,
      main: { act: 'stop', name: 'End feed', small: there && side ? `${side === 'left' ? 'Left' : 'Right'} ${long(here)}, ${otherSide(side)} ${long(there)}` : `${what}, ${long(minutesBetween(one.at, now))}` },
      beside: one.kind === 'breast' ? [{ act: 'switch', name: 'Switch side' }] : [],
    }
  }
  if (feeds === 'see') return { running: false, main: { act: 'ask', name: 'Log feed', small: 'Breast, bottle or tube' }, beside: [] }
  if (feeds === 'bottle' || feeds === 'tube') {
    const [same, name] = [much(feeds), feeds === 'tube' ? 'Log tube feed' : 'Log bottle']
    return {
      running: false,
      main: { act: feeds, name, ...(same ? { small: same, why: 'same as last', line: `Log ${same} ${feeds === 'tube' ? 'by tube' : 'bottle'}` } : {}) },
      beside: [...(same ? [{ act: 'amount', name: 'Other amount' } as const] : []), ...(feeds === 'tube' ? [bottle] : [])],
    }
  }
  if (!next) return { running: false, main: { act: 'side', name: nurse, small: 'Choose left or right' }, beside: [bottle] }
  // A twin's feed can have settled it, and then there's no more to say.
  const last = nextSide(log, now) === next ? lastOf(log.feeds.filter(({ kind }) => kind === 'breast'), now) : undefined
  return {
    running: false,
    main: {
      act: next, name: nurse, small: `Start ${next} side`, line: `${nurse}, ${next} side`,
      ...(last && { why: `last ${bothSides(last) ? 'started' : 'was'} ${otherSide(next)}` }),
    },
    beside: [next === 'left' ? right : left, bottle],
  }
}

// ---- The corners ----

export interface Corner {
  before?: string
  bold: string
  rest: string
}
export const whoTheyAre = (names: readonly string[]): Corner => ({ bold: '', rest: names.every(Boolean) ? together(names) : 'Babies' })
// While Clover is paused, no ages
export const who = (child: Child | undefined, now: number, local: Local, paused = false): Corner =>
  ({ bold: child?.name || 'Baby', rest: child?.born && !paused ? age(child.born, now, local) : '' })

const degrees = (celsius: number, { units }: Local) => `${Math.round(units.temperature === 'F' ? celsius * 1.8 + 32 : celsius)}°`

// The flowers on the wall that give light at the moment. `many` is how many there are.
export const lightsOn = ([one, other]: readonly FlowerName[], many: number) => (other ? 'Lights on' : many > 1 && one ? `${one === 'left' ? 'Left' : 'Right'} light on` : 'Light on')
// Nothing if no air sensor was ever heard from. A reading keeps getting older while Clover can't be reached. `chosen` is
// the range that the family wants. The one that Clover suggests makes nothing too warm.
export function room(heard: Now | null, now: number, local: Local, atNight = false, chosen?: readonly [number, number]): Corner | undefined {
  if (!heard?.room) return undefined
  const { temperatureC, stuffy } = heard.room
  if (temperatureC.quality === 'missing' && temperatureC.age === null) return undefined
  const silent = Math.max(0, now - (heard.utc ?? now))
  if (temperatureC.quality === 'warming' && silent <= 1800) return { bold: '', rest: 'Sensor warming up' }
  const old = (temperatureC.age ?? Infinity) + silent
  if (temperatureC.value === null || temperatureC.quality === 'missing' || old > 1800) return { bold: '', rest: 'No room data' }
  const bold = `${temperatureC.quality === 'reduced' ? 'About ' : ''}${degrees(temperatureC.value, local)}`
  if (old > 120) return { bold, rest: `at ${clockTime(now - old, local)}` }
  const [is, low, high] = [temperatureC.value, ...(chosen ?? [-99, 99])].map((one) => Number.parseInt(degrees(one, local))) as [number, number, number]
  return { before: 'Room', bold: bold.replace('About', 'about'), rest: is > high ? 'too warm' : is < low ? 'too cold' : stuffy && !atNight ? 'stuffy' : '' }
}
