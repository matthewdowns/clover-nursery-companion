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
  title: 'Family', turn: 'Handoff', letter: 'Letter', first: 'Milestone', photo: 'Photo', note: 'Note', heart: 'Heart', help: 'Support',
  write: 'Write a letter', words: 'Add a message', send: 'Send message', here: 'online', baby: 'Baby',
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
    case 'turn': return { big: one.turn.d.text ? quoted(one.turn.d.text) : 'Handoff', small: `${nameOf(one.turn.by)}, ${at}` }
    case 'waits': return { big: turn.tell(to), small: save === 'saved' ? turn.later(to) : sentSmall({ late: true }, save, to) }
    case 'taken': return { big: turn.taken(nameOf(one.turn.d.takenBy) || to), small: at }
    case 'heart': {
      const [by, { text }] = [nameOf(one.heart.by), one.heart.d]
      return text ? { big: quoted(text), small: `${by}, ${at}` } : { big: `Heart from ${by}`, small: at }
    }
  }
}

export const heart = {
  name: 'Heart', words: 'Message', hint: 'Add a message', plain: 'Heart',
  sent: 'Sent', leaving: 'Sending…', back: 'Unsend', reply: 'Send a heart back', earlier: 'Earlier',
  to: (name: string) => `Heart for ${name}`,
  from: (name: string) => (name ? `From ${name}` : 'Heart'),
} as const

interface Sending {
  wrong?: string // It never left, and this is why.
  glows?: boolean
  late?: boolean
}
// Where a heart is, after it has left. Clover may not have it yet.
export function sentSmall({ wrong, glows, late }: Sending, save: SaveState | undefined, to: string): string {
  if (wrong) return wrong
  if (save === 'notSaved') return 'Not saved. Try again.'
  if (save === 'waiting' && late) return 'Not synced yet'
  return !to ? '' : glows ? (to.includes(' and ') ? `The lights are on for ${to}` : `${to}’s light is on`) : save === 'saved' ? `Sent to ${to}` : ''
}
export const sentWords = (sent: Sending, save: SaveState | undefined, to: string, text = ''): Lines =>
  ({ big: text ? quoted(text) : heart.to(to), small: sentSmall(sent, save, to), ...(sent.wrong || text ? {} : { more: us.words }) })

// "11 weeks of Wren". Of more than one, it's how long they've all been here.
export function livedWith(children: readonly Child[], now: number, local: Local): string {
  const [here, waited] = [children.filter((one) => one.born), children.filter((one) => !one.born)]
  const names = together((waited.length ? waited : here).map((one) => one.name).filter(Boolean))
  if (waited.length || !here.length) return (names ? `Expecting ${names}` : 'Expecting')
  const old = age(here.map((one) => one.born!).sort().at(-1)!, now, local)
  return !names ? old : old.startsWith('Born') ? `${names}, ${lower(old)}` : `${names}, ${old}`
}

export const help = { big: 'Support lines for parents' } as const

// "Jo is helping until 6:00 pm"
export function whoIsIn(helpers: readonly { name: string; ends?: number | null | undefined }[], now: number, local: Local): string {
  const [one] = helpers
  if (!one) return ''
  const names = together([...new Set(helpers.map(({ name }) => name))])
  return `${names} ${names === one.name ? 'has' : 'have'} access${helpers.length === 1 && one.ends ? ` until ${lower(when(one.ends, now, local))}` : ''}`
}

// ---- Your turn ----

export const turn = {
  known: 'Summary', words: 'Note', hint: 'Add a note', gotIt: 'Accept', passed: 'Sent', back: 'Cancel handoff',
  tell: (to: string) => (to ? `Hand off to ${to}` : 'Hand off'),
  open: (to: string) => `${to} is online`,
  later: (to: string) => `${to} sees this in the app`,
  taken: (by: string) => `${by} accepted`,
  over: (by: string) => `${by || 'Someone'} canceled this`,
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
  title: 'While you were away', night: 'Last night', nothing: 'No entries', add: 'Add entry', more: (n: number) => `+${n} more`,
  since: (at: string, names: readonly string[]) => (names.length ? `Since ${at}, by ${together(names)}` : `Since ${at}`),
} as const

// ---- Letters ----

export const letter = {
  title: 'Letter', all: 'All letters', none: 'No letters yet', write: 'Write a letter', words: 'Letter', baby: 'Baby', next: 'Next', toWhom: 'To',
  opens: 'Opens', ways: { age: 'At an age', date: 'On a date', night: 'Tonight', now: 'Now' } as Record<Way, string>, age: 'Age', day: 'Date',
  past: 'Choose a date in the future.', unfold: 'Open', read: 'Read now', open: 'Open',
  dear: (name: string) => `Dear ${name || 'you'},`,
  to: (name: string) => `To ${name || 'baby'}`,
  from: (name: string) => (name ? `Letter from ${name}` : 'Letter'),
  forName: (name: string) => `Letter for ${name || 'baby'}`,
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
  if (opens <= now && way && to && !child) return { big: `${to} can read it now`, small: turn.later(to) }
  if (opens <= now) return { big: 'Open now', small: 'Everyone in the family can read it' }
  const day = fullDate(opens, local)
  const early = to && !child ? `Hidden from ${to} until then` : 'Anyone in the family can open it early'
  const years = child && !paused ? yearsAt(child, opens, local.zone) : 0
  if (years) {
    const big = years > 1 ? `Opens when ${to || 'the baby'} turns ${years}` : `Opens on ${to ? `${to}’s` : 'the'} first birthday`
    return { big, small: `${day}\n${early}` }
  }
  if (opens - now < 86_400 && isQuiet(opens, local.zone, quiet)) return { big: 'Opens at the next night feed', small: `From ${clockTime(opens, local)}\n${early}` }
  return { big: `Opens on ${day}`, small: early }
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

export const kept = { keep: 'Save', keeping: 'Saving…', kept: 'Saved', change: 'Edit', remove: 'Delete', removed: 'Deleted', putBack: 'Restore', missing: 'No longer available' } as const

export const first = {
  name: 'Milestone', title: 'Title', what: 'Title', day: 'Date', time: 'Add time', note: 'Note', hint: 'Add a note',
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
  name: 'Photo', choose: 'Choose a photo', another: 'Choose another', words: 'Caption', hint: 'Add a caption',
  // Handing them over
  send: (to: string) => `Send photos to ${to}`,
  onThis: (n: number) => (n ? `${many(n, 'photo')} on this phone` : 'No photos on this phone'),
  how: (to: string) => `Export a file, send it to ${to}, and import it on this page on their phone.`,
  all: (n: number) => `All ${n}`,
  fresh: (n: number) => `${n} new`,
  make: 'Export', making: 'Exporting…', made: 'Saved to this phone’s downloads',
  from: (by: string) => `From ${by}`,
  elsewhere: (n: number, some: boolean, by: string) => (n ? `${many(n, 'photo')} from ${by} not on this phone` : some ? `All photos from ${by} are on this phone` : 'No photos'),
  take: 'Import', taking: 'Importing…',
} as const
// What came of a file that was chosen
export function tookIn({ added, known, strange }: { added: number; known: number; strange: number }) {
  const rest = strange ? ` ${strange} couldn’t be added.` : ''
  if (added) return `${many(added, 'photo')} added.${rest}`
  if (known) return `Already on this phone.${rest}`
  return strange ? 'Couldn’t add the photos. They may belong to another family, or this phone may be full.' : 'This file has no photos.'
}
