// What the two of you say to each other, and what you keep
import type { Child, Entry, SaveState } from '../core/index.ts'
import { yearsAt, type Way } from '../day/letters.ts'
import { during, endOf, lastOf } from '../day/log.ts'
import { isQuiet, type Quiet } from '../day/night.ts'
import type { Between, Ready } from '../day/us.ts'
import { forOne, together } from './children.ts'
import { amount, details, feedWords, lower, title } from './entries.ts'
import { age, ageAt, clockTime, fullDate, many, when, type Local, type Piece } from './time.ts'
import { diaperTile, feedSentence, sleepTile, type Here } from './today.ts'

export const us = {
  title: 'Us', turn: 'Your turn', letter: 'Letter', first: 'First', photo: 'Photo', note: 'Note', heart: 'A heart', help: 'For you',
  write: 'Write a letter', words: 'Add a few words', send: 'Send the words', here: 'here now', baby: 'The baby',
} as const

// "Ash", "Ash and Sam", "Ash, Sam and Jo"
export { together }

// A long name would push the button beside it away.
export const heartFor = ([name, ...more]: readonly string[]) => (name && name.length <= 10 && !more.length ? `Send ${name} a heart` : 'Send a heart')

export interface Lines {
  big: string
  small?: string
  more?: string // What a tap on them leads to
}
export const quoted = (words: string) => `“${words}”`

type Names = (person: number | undefined) => string
export function betweenWords(one: Between, save: SaveState | undefined, nameOf: Names, to: string, now: number, local: Local): Lines {
  const at = when(one.at, now, local)
  switch (one.is) {
    case 'turn': return { big: one.turn.d.text ? quoted(one.turn.d.text) : 'It’s your turn', small: `${nameOf(one.turn.by)}, ${at}` }
    case 'waits': return { big: turn.tell(to), small: save === 'saved' ? turn.later(to) : sentSmall({ late: true }, save, to) }
    case 'taken': return { big: turn.taken(nameOf(one.turn.d.takenBy) || to), small: at }
    case 'heart': {
      const [by, { text }] = [nameOf(one.heart.by), one.heart.d]
      return text ? { big: quoted(text), small: `${by}, ${at}` } : { big: `A heart from ${by}`, small: at }
    }
  }
}

export const heart = {
  name: 'A heart', words: 'A few words', hint: 'A few words, if you like', plain: 'A heart for you',
  sent: 'Sent', leaving: 'On its way', back: 'Take back', reply: 'Send one back', earlier: 'Before that',
  to: (name: string) => `A heart for ${name}`,
  from: (name: string) => (name ? `From ${name}` : 'A heart'),
} as const

interface Sending {
  wrong?: string // It never left, and this is why.
  glows?: boolean
  late?: boolean
}
// Where a heart is, after it has left. Clover may not have it yet.
export function sentSmall({ wrong, glows, late }: Sending, save: SaveState | undefined, to: string): string {
  if (wrong) return wrong
  if (save === 'notSaved') return 'It isn’t saved. You can try again from Today.'
  if (save === 'waiting' && late) return 'On this phone. It’ll go to Clover when it’s back.'
  return !to ? '' : glows ? (to.includes(' and ') ? `The flowers glow for ${to}.` : `${to}’s flower is glowing.`) : save === 'saved' ? `${to} will see it when they open Clover.` : ''
}
export const sentWords = (sent: Sending, save: SaveState | undefined, to: string, text = ''): Lines =>
  ({ big: text ? quoted(text) : heart.to(to), small: sentSmall(sent, save, to), ...(sent.wrong || text ? {} : { more: us.words }) })

// "11 weeks of Wren". Of more than one, it's how long they've all been here.
export function livedWith(children: readonly Child[], now: number, local: Local): string {
  const [here, waited] = [children.filter((one) => one.born), children.filter((one) => !one.born)]
  const names = together((waited.length ? waited : here).map((one) => one.name).filter(Boolean))
  if (waited.length || !here.length) return `Waiting for ${names || 'the baby'}`
  const old = age(here.map((one) => one.born!).sort().at(-1)!, now, local)
  return !names ? old : old.startsWith('Born') ? `${names} ${children.length > 1 ? 'are' : 'is'} here` : `${old} of ${names}`
}

export const help = { big: 'Someone to talk to' } as const

// "Jo is helping until 6:00 pm"
export function whoIsIn(helpers: readonly { name: string; ends?: number | null | undefined }[], now: number, local: Local): string {
  const [one] = helpers
  if (!one) return ''
  const names = together([...new Set(helpers.map(({ name }) => name))])
  return `${names} ${names === one.name ? 'is' : 'are'} helping${helpers.length === 1 && one.ends ? ` until ${lower(when(one.ends, now, local))}` : ''}`
}

// ---- Your turn ----

export const turn = {
  known: 'How things are', words: 'Anything else', hint: 'Anything else to pass on', gotIt: 'Got it', passed: 'Passed on', back: 'Take back',
  tell: (to: string) => (to ? `Your turn, ${to}` : 'Your turn'),
  open: (to: string) => `${to} has Clover open.`,
  later: (to: string) => `${to} will see this when they open Clover.`,
  taken: (by: string) => `${by} has got it`,
  over: (by: string) => `${by || 'They'} took it back.`,
  from: (name: string) => (name ? `From ${name}` : ''),
} as const

export interface Fact {
  about: 'fed' | 'changed' | 'slept' | 'more'
  name: string
  big: readonly Piece[]
  small?: string
}
const kindsOfDiaper = { wet: 'Wet', dirty: 'Dirty', both: 'Wet and dirty', unknown: '' }

// The last feed, diaper and sleep of one baby. At night, only what somebody needs who can hardly read. `beside` when
// another baby's stand next to them.
export function factsOf(here: Here, night: boolean, beside = false): Fact[] {
  const { log, now, local, me, nameOf } = here
  const [fed, changed, slept] = [feedSentence(here), diaperTile(here), sleepTile(here)]
  const feed = during(log.feeds, now) ?? lastOf(log.feeds, now)
  const diaper = lastOf(log.diapers, now)
  const sleep = lastOf(log.sleeps, now)
  const at = (utc: number) => !night && clockTime(utc, local)
  const facts: Fact[] = []
  if (fed.lead) {
    const last = fed.ago && !beside ? fed.pieces.length - 1 : -1
    const small = !feed || feed.running ? fed.more : feedWords(feed, now, local, feed.by !== me ? nameOf(feed.by) : '')
    facts.push({ about: 'fed', name: fed.lead, big: fed.pieces.map((one, i) => (i === last ? { ...one, unit: `${one.unit} ago` } : one)), small })
  }
  if (diaper) facts.push({ about: 'changed', name: changed.name, big: changed.pieces, small: [kindsOfDiaper[diaper.d.what ?? 'unknown'], at(diaper.at)].filter(Boolean).join(', ') })
  if (sleep && slept.words) facts.push({ about: 'slept', name: slept.name, big: slept.pieces, small: night ? '' : `Since ${at(slept.asleep ? sleep.at : endOf(sleep))}` })
  return facts
}

// What else is there for whoever takes over. With more than one child, it says whose medicine that was.
export function factsReady({ medicines, milk: { fridge, freezer }, pinned }: Ready, now: number, local: Local, night: boolean, whose: (one: Entry) => string = () => ''): Fact[] {
  const whole = (words: string) => words.replace(/(\d) /g, '$1\u00a0') // A number stays with its unit.
  const more = (name: string, words: string, small?: string): Fact => ({ about: 'more', name, big: [{ n: words, unit: '' }], ...(small ? { small } : {}) })
  const [inFridge, inFreezer] = [fridge && `${amount(fridge, local)} in the fridge`, freezer && `${amount(freezer, local)} in the freezer`]
  return [
    ...medicines.map((one) => more('Medicine', forOne(title(one), whose(one)), whole([when(one.at, now, local), !night && lower(details(one, now, local))].filter(Boolean).join(', ')))),
    ...(inFridge || inFreezer ? [more('Milk', inFridge || String(inFreezer), inFridge && inFreezer ? `and ${inFreezer}` : '')] : []),
    ...pinned.map((one) => more('Note', one.note ?? '', whose(one) && `for ${whose(one)}`)),
  ]
}

// ---- While you were away ----

export const away = {
  title: 'While you were away', night: 'Last night', nothing: 'Nothing written yet', add: 'Add what you did', more: (n: number) => `and ${n} more`,
  since: (at: string, names: readonly string[]) => (names.length ? `Since ${at}, by ${together(names)}` : `Since ${at}`),
} as const

// ---- Letters ----

export const letter = {
  title: 'A letter', all: 'All letters', none: 'No letters yet', write: 'Write a letter', words: 'Your letter', baby: 'the baby', next: 'Next', toWhom: 'To',
  opens: 'It opens', ways: { age: 'At an age', date: 'On a date', night: 'Tonight', now: 'Right away' } as Record<Way, string>, age: 'How old they’ll be', day: 'The day',
  past: 'Pick a day that’s still to come.', unfold: 'Unfold', read: 'Read it now', open: 'Open it',
  waits: 'It isn’t locked. It’s only waiting.',
  dear: (name: string) => `Dear ${name || 'you'},`,
  to: (name: string) => `To ${name || 'the baby'}`,
  from: (name: string) => (name ? `A letter from ${name}` : 'A letter'),
  forName: (name: string) => `A letter for ${name || 'the baby'}`,
  canRead: (name: string) => `${name} can read it now`,
  opened: (at: string) => `Opened ${lower(at)}`,
} as const

interface Opening {
  way?: Way
  opens: number // 0 if it's open already
  to: string
  child: Pick<Child, 'born' | 'due'> | undefined // Whoever it's for, unless that's a parent
  paused: boolean // Then nobody speaks of ages.
}
// "It opens when Wren is 18"
export function opensWords({ way, opens, to, child, paused }: Opening, { local, now, quiet }: { local: Local; now: number; quiet: Quiet }): Lines {
  if (way === 'date' && opens <= now) return { big: letter.past }
  if (opens <= now && way && to && !child) return { big: `${to} can read it right away`, small: turn.later(to) }
  if (opens <= now) return { big: way ? 'It opens right away' : 'It’s open', small: 'For anyone here to read.' }
  const day = fullDate(opens, local)
  const years = child && !paused ? yearsAt(child, opens, local.zone) : 0
  if (years) {
    const big = years > 1 ? `It opens when ${to || 'the baby'} is ${years}` : `It opens on ${to ? `${to}’s` : 'their'} first birthday`
    return { big, small: `${day}\n${letter.waits}` }
  }
  if (opens - now < 86_400 && isQuiet(opens, local.zone, quiet)) return { big: 'It opens for the next night feed', small: `From ${clockTime(opens, local)}\n${letter.waits}` }
  return { big: `It opens on ${day}`, small: letter.waits }
}

// How a letter is listed: by whom it's for while it waits, and by how it begins once it's read
export function letterRow({ at, d: { text = '', to, opens = 0 } }: Entry<'letter'>, folded: boolean, by: string, now: number, local: Local): Lines {
  if (folded) return { big: letter.to(to ?? ''), small: opens <= now ? 'Open now' : `Opens ${opens - now < 86_400 ? `at ${clockTime(opens, local)}` : fullDate(opens, local)}` }
  const begins = text.trim().replace(/\s+/g, ' ')
  const whose = by && to ? `${by} to ${to}` : by || to
  return { big: begins.length > 72 ? `${begins.slice(0, 70).trim()}…` : begins, small: [whose, fullDate(at, local)].filter(Boolean).join(', ') }
}

// "December 14, 2026, at 10 weeks". `whose` where there's more than one child.
export function writtenAt(at: number, child: Pick<Child, 'born'> | undefined, local: Local, timed = false, whose = ''): string {
  const old = child?.born ? age(child.born, at, local) : ''
  return [whose, fullDate(at, local), timed && clockTime(at, local), /^\d/.test(old) && `at ${old}`].filter(Boolean).join(', ')
}

// ---- Firsts and photos ----

export const kept = { keep: 'Keep it', keeping: 'Keeping it', kept: 'Kept', change: 'Change it', remove: 'Remove', removed: 'Removed', putBack: 'Put back', missing: 'It isn’t here anymore.' } as const

export const first = {
  name: 'A first', title: 'What it was', what: 'What was it?', day: 'The day', time: 'Add the time', note: 'A few words', hint: 'A few words, if you like',
} as const

// Where a title can start, by the months from which it isn't strange to read. Nothing here is ever counted or ticked off.
const firsts: readonly (readonly [number, string])[] = [
  [0, 'First night at home'], [0, 'Held my finger'], [0, 'First bath'], [0, 'First walk'], [0, 'Met the grandparents'],
  [1, 'First smile'], [1, 'First laugh'], [2, 'First trip'], [4, 'First taste'], [4, 'Rolled over'], [5, 'First tooth'],
  [6, 'First swim'], [8, 'First word'], [9, 'First steps'], [11, 'First haircut'],
]
// Six of them, the latest first, without the ones they have
export function firstsFor(child: Pick<Child, 'born' | 'due'> | undefined, used: readonly string[], now: number, local: Local): string[] {
  const from = [child?.born, child?.born && child.due].filter(Boolean).sort().at(-1)
  const months = from ? ageAt(from, now, local).months : 0
  const known = used.map((one) => one.toLowerCase())
  return firsts.filter(([month, title]) => month <= Math.max(0, months) && !known.includes(title.toLowerCase())).map(([, title]) => title).slice(-6).reverse()
}

export const photo = {
  name: 'A photo', choose: 'Choose a photo', another: 'Choose another', words: 'A few words', hint: 'A few words, if you like',
  // Handing them over
  send: (to: string) => `Send photos to ${to}`,
  onThis: (n: number) => (n ? `${many(n, 'photo')} on this phone` : 'No photos on this phone yet'),
  how: (to: string) => `Make a file and send it to ${to} any way you like. On their phone, choose it on this same page.`,
  all: (n: number) => `All ${n}`,
  fresh: (n: number) => `${n} new`,
  make: 'Make the file', making: 'Making the file', made: 'The file is in this phone’s downloads.',
  from: (by: string) => `From ${by}`,
  elsewhere: (n: number, some: boolean, by: string) => (n ? `${many(n, 'photo')} on ${by}’s phone, not on this one` : some ? `Everything from ${by} is here.` : 'No photos yet'),
  take: 'Choose a file', taking: 'Reading the file',
} as const
// What came of a file that was chosen
export function tookIn({ added, known, strange }: { added: number; known: number; strange: number }) {
  const rest = strange ? ` ${strange} couldn’t be added.` : ''
  if (added) return `${many(added, 'photo')} ${added === 1 ? 'is' : 'are'} here now.${rest}`
  if (known) return `You had these already.${rest}`
  return strange ? 'None of them could be added. They may be another family’s, or this phone may be full.' : 'There’s nothing in that file.'
}
