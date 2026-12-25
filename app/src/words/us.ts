// What the two of you say to each other, and what you keep
import type { Child, Entry, SaveState } from '../core/index.ts'
import { yearsAt, type Way } from '../day/letters.ts'
import { during, endOf, lastOf } from '../day/log.ts'
import { isQuiet, type Quiet } from '../day/night.ts'
import type { Between, Ready } from '../day/us.ts'
import { forOne, together } from './children.ts'
import { amount, details, feedWords, lower, sentences, title } from './entries.ts'
import { handOff, heartFor } from './more.ts'
import { askedYou, asks } from './slot.ts'
import { age, ageAt, clockTime, fullDate, many, shortDate, tied, when, type Local, type Piece } from './time.ts'
import { diaperSay, feedSentence, sleepSay, type Here } from './today.ts'

export const us = {
  title: 'Family', turn: 'Handoff', help: 'Helplines', send: 'Send message', here: 'online', baby: 'Baby',
  // What there is to do, and what comes of it
  letter: (names: readonly string[]) => ['Write a letter', `For ${together(names, 'or')}, to open on a later\u00a0date`] as const,
  first: ['Add milestone', 'Such as a first smile, for the baby book'], photo: ['Add photo', 'It stays on this phone'], note: ['Add note', 'Saved in the Journal\u00a0tab, under\u00a0today'],
  seen: (to: string) => `${to} will see it in the app`,
  sums: (to: string) => `${to} also sees when the last feed, diaper and sleep were`,
} as const

// "Ash", "Ash and Sam", "Ash, Sam and Jo"
export { together }

export { heartFor }

export interface Lines {
  big: string
  small?: string
  more?: string // What a tap on them leads to
}
export const quoted = (words: string) => `“${words}”`

type Names = (person: number | undefined) => string
// `isNew` is a heart that this phone hasn't shown before.
export function betweenWords(one: Between, save: SaveState | undefined, nameOf: Names, to: string, me: number | undefined, now: number, local: Local, isNew = false): Lines {
  const at = when(one.at, now, local)
  switch (one.is) {
    // Until somebody takes over, it's a question. Whoever reads that they handed off would go, and nobody is there yet.
    case 'turn': {
      const [says, { text }] = [`${nameOf(one.turn.by) || 'Someone'} asked you to take over`, one.turn.d]
      return text ? { big: quoted(text), small: `${says}, ${at}` } : { big: says, small: at }
    }
    case 'waits': {
      const { text } = one.turn.d
      return { big: `You asked ${to} to take over`, small: save === 'saved' ? `${to.includes(' ') ? 'Nobody has' : `${to} hasn’t`} answered yet\n${at}${text ? `, ${quoted(text)}` : ''}` : sentSmall({ late: true }, save, to) }
    }
    case 'taken': {
      const { by, d: { takenBy, text } } = one.turn
      const says = takenBy === me ? turn.took(nameOf(by), at) : `${nameOf(takenBy) || 'Someone'} took over ${atTime(at)}`
      return text && by !== me ? { big: quoted(text), small: says } : { big: says }
    }
    case 'heart': return heartWords(one.heart, nameOf, now, local, isNew)
  }
}
// What the other one sent
export function heartWords({ by, at, d: { text } }: Entry<'heart'>, nameOf: Names, now: number, local: Local, isNew = false): Lines {
  const [says, sentAt] = [isNew ? `New ${lower(heart.from(nameOf(by)))}` : heart.from(nameOf(by)), when(at, now, local)]
  return text ? { big: quoted(text), small: `${says}, ${sentAt}` } : { big: says, small: sentAt }
}

export const heart = {
  name: 'Heart', words: 'Message', hint: 'Add a message', more: 'Add a message to this heart',
  done: 'Done', leaving: 'Sending…', back: 'Take back the heart', reply: 'Send a heart back', earlier: 'Earlier messages', both: 'Send heart and message', message: 'Message',
  // Before the tap. The flowers may be where the baby sleeps, and at night Clover leaves them as they are.
  will: (to: string, night: boolean) => (night ? unheard(to) : `${to} will see it in the app. The nursery lights glow for a moment.`),
  // Words that nobody has sent. The heart itself may have left before.
  draft: (sent: boolean) => (sent ? 'The heart is sent. Your message isn’t sent yet.' : 'Not sent yet'),
  still: 'The message isn’t removed yet', unsay: 'Remove message',
  to: (name: string) => `Heart for ${name}`,
  from: (name: string) => (name ? `Heart from ${name}` : 'Heart'),
} as const

const theirColour = (to: string) => (to.includes(' ') ? 'their colors' : `${to}’s color`)
// Nobody has to wonder at 3 in the morning whether this just woke the other one.
export const unheard = (to: string) => `${to} will see it in the app. ${to.includes(' ') ? 'Their phones make' : `${to}’s phone makes`} no sound.`

interface Sending {
  wrong?: string // It never left, and this is why.
  glows?: boolean
  night?: boolean
  late?: boolean
}
// Where a heart is, after it has left. Clover may not have it yet. `what` it was, if that isn't said right above.
export function sentSmall({ wrong, glows, late, night }: Sending, save: SaveState | undefined, to: string, what = ''): string {
  if (wrong) return wrong
  if (save === 'notSaved') return 'Not saved. Try again.'
  if (save === 'waiting') return late ? sentences('Not synced yet.', to && `${to} will get it when the Clover box is back online.`) : heart.leaving
  const sent = `${what ? `${what} sent` : 'Sent'} to ${to}`
  return !to ? '' : glows ? `${sent}. The nursery lights glow in ${theirColour(to)} for a moment.` : save !== 'saved' ? '' : night ? `${sent}. ${unheard(to)}` : sent
}
export const sentWords = (sent: Sending, save: SaveState | undefined, to: string, text = ''): Lines =>
  ({ big: text ? quoted(text) : heart.to(to), small: sentSmall(sent, save, to), ...(sent.wrong || text ? {} : { more: heart.more }) })

// "11 weeks of Wren". Of more than one, it's how long they've all been here.
export function livedWith(children: readonly Child[], now: number, local: Local): string {
  const [here, waited] = [children.filter((one) => one.born), children.filter((one) => !one.born)]
  const names = together((waited.length ? waited : here).map((one) => one.name).filter(Boolean))
  if (waited.length || !here.length) return (names ? `Expecting ${names}` : 'Expecting')
  const old = age(here.map((one) => one.born!).sort().at(-1)!, now, local)
  return !names ? old : old.startsWith('Born') ? `${names}, ${lower(old)}` : `${names}, ${old.replace(' ', '\u00a0')}`
}

// "Jo can use Clover until 6:00 pm"
export function whoIsIn(helpers: readonly { name: string; ends?: number | null | undefined }[], now: number, local: Local): string {
  const [one] = helpers
  if (!one) return ''
  const names = together([...new Set(helpers.map(({ name }) => name))])
  return `${names} can use Clover${helpers.length === 1 && one.ends ? ` until ${lower(when(one.ends, now, local))}` : ''}`
}

// ---- Your turn ----

const atTime = (time: string) => (/^\d/.test(time) ? `at ${time}` : time) // Not before a day: "Mon 2:40 am"
export const turn = {
  known: 'Now', words: 'Note', hint: 'Add a note', gotIt: asks.takeOver, passed: 'Done', more: 'Send note', back: 'Cancel handoff',
  tell: handOff,
  told: (to: string) => (to ? `You asked ${to} to take\u00a0over` : 'Handoff'),
  unsent: 'Your note isn’t sent yet', // Only its button sends it.
  // Before that tap, and after it. `here`: somebody has the app open.
  gets: (to: string, here: boolean) => sentences(`${to} will see your request ${here ? 'right away' : 'on opening the app'}, with the last feed, diaper and sleep.`, !here && 'No notification is sent.'),
  waits: (to: string, here: boolean) => sentences(`${to.includes(' ') ? 'Nobody has' : `${to} hasn’t`} answered yet.`, !here && `${to} will see it on opening the app.`),
  open: (to: string) => `${to} is online`,
  later: (to: string) => `${to} will see this in the app`,
  taken: (by: string) => `${by} took over`,
  over: (by: string) => `${by || 'Someone'} canceled the handoff`,
  asks: askedYou,
  from: (name: string) => (name ? `Handoff from ${name}` : 'Handoff'), // Once it's over
  wrote: (name: string, time: string) => `${name || 'Someone'} wrote ${atTime(time)}`,
  at: (time: string) => `Asked ${atTime(time)}`, // Where there's no note
  took: (from: string, time: string) => `You took over${from && ` from ${from}`} ${atTime(time)}`,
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
  const [fed, changed, slept] = [feedSentence(here), diaperSay(here), sleepSay(here)]
  const feed = during(log.feeds, now) ?? lastOf(log.feeds, now)
  const diaper = lastOf(log.diapers, now)
  const sleep = lastOf(log.sleeps, now)
  const at = (utc: number) => !night && clockTime(utc, local)
  const facts: Fact[] = []
  const past = (pieces: readonly Piece[], ago: boolean) => pieces.map((one, i) => (ago && !beside && i === pieces.length - 1 ? { ...one, unit: `${one.unit} ago` } : one))
  if (fed.lead) {
    const small = !feed || feed.running ? fed.more : feedWords(feed, now, local, feed.by !== me ? nameOf(feed.by) : '')
    facts.push({ about: 'fed', name: fed.lead, big: past(fed.pieces, !!fed.ago), small })
  }
  if (diaper) facts.push({ about: 'changed', name: changed.lead, big: past(changed.pieces, changed.ago), small: [kindsOfDiaper[diaper.d.what ?? 'unknown'], at(diaper.at)].filter(Boolean).join(', ') })
  if (sleep && slept.pieces.length) facts.push({ about: 'slept', name: slept.lead, big: slept.pieces, small: night ? '' : `Since ${at(slept.asleep ? sleep.at : endOf(sleep))}` })
  return facts
}

// What else is there for whoever takes over. With more than one child, it says whose medicine that was.
export function factsReady({ medicines, milk: { fridge, freezer }, pinned }: Ready, now: number, local: Local, night: boolean, whose: (one: Entry) => string = () => ''): Fact[] {
  const whole = (words: string) => words.replace(/(\d) /g, '$1\u00a0') // A number stays with its unit.
  const more = (name: string, words: string, small?: string): Fact => ({ about: 'more', name, big: [{ n: words, unit: '' }], ...(small ? { small } : {}) })
  const [inFridge, inFreezer] = [fridge && `${amount(fridge, local)} in the fridge`, freezer && `${amount(freezer, local)} in the freezer`]
  return [
    ...medicines.map((one) => more('Medicine', forOne(title(one), whose(one)), whole([`given ${atTime(when(one.at, now, local))}`, !night && lower(details(one, now, local))].filter(Boolean).join(', ')))),
    ...(inFridge || inFreezer ? [more('Milk', inFridge || String(inFreezer), inFridge && inFreezer ? `and ${inFreezer}` : '')] : []),
    ...pinned.map((one) => more('Note', one.note ?? '', whose(one) && `for ${whose(one)}`)),
  ]
}

// ---- While you were away ----

export const away = {
  title: 'While you were away', night: 'Last night', nothing: 'No entries', add: 'Add several entries', all: (n: number) => `Show all ${n} entries`,
  since: (at: string, names: readonly string[]) => (names.length ? `Logged by ${together(names)} since ${at}` : `Since ${at}`),
  key: [['fed', 'Feed'], ['slept', 'Sleep'], ['changed', 'Diaper']], now: 'Now', // Below the strip
} as const

// ---- Letters ----

export const letter = {
  title: 'Letter', all: 'All letters', none: 'No letters yet', write: 'Write a letter', words: 'Letter', baby: 'Baby', next: 'Choose when it opens', first: 'Write the letter first', move: ['Change when it opens', 'To another date, or now'], toWhom: 'To',
  goOn: ['Continue letter', 'Draft saved on this phone'],
  opens: 'When it opens', ways: { age: 'At an age', date: 'On a date', night: 'Tonight', now: 'Now' } as Record<Way, string>, age: 'Age', day: 'Date',
  past: 'Choose a date in the future', save: 'Save letter', unfold: 'Edit letter', read: 'Read now', open: 'Open letter',
  dear: (name: string) => `Dear ${name || 'baby'},`,
  to: (name: string) => `To ${name || 'baby'}`,
  from: (name: string) => (name ? `Letter from ${name}` : 'Letter'),
  forName: (name: string) => `Letter to ${name || 'baby'}`,
  canRead: (name: string) => `${name} can read it now`,
  removed: (to: string) => ({ big: `Letter to ${to || 'baby'} deleted`, small: 'You can restore it for 30 days' }),
  opened: (at: string) => `Opened ${lower(at)}`,
} as const

interface Opening {
  way?: Way
  opens: number // 0 if it's open already
  to: string
  child: Pick<Child, 'born' | 'due'> | undefined // Whoever it's for, unless that's a parent
  paused: boolean // Then nobody speaks of ages.
  others?: readonly string[] // The other parents, who can read it too
  found?: string | undefined // Once it's saved, where it is
}
// "It opens when Wren is 18"
export function opensWords({ way, opens, to, child, paused, others = [], found }: Opening, { local, now, quiet }: { local: Local; now: number; quiet: Quiet }): Lines {
  if (way === 'date' && opens <= now) return { big: letter.past }
  if (opens <= now) return { big: way ? 'Opens now' : letter.forName(to), small: [to && !child ? us.seen(to) : 'Everyone in the family can read it', found].filter(Boolean).join('\n') }
  const day = fullDate(opens, local).replace(' ', '\u00a0') // The day stays with its month.
  const early = found ?? (to && !child ? `Hidden from ${to} until then` : `${together(['You', ...others])} can read it before then`)
  const years = child && !paused ? yearsAt(child, opens, local.zone) : 0
  if (years) {
    const big = years > 1 ? `Opens when ${to || 'the baby'} turns ${years}` : `Opens on ${to ? `${to}’s` : 'the'} first birthday`
    return { big, small: `${day}\n${early}` }
  }
  if (opens - now < 86_400 && isQuiet(opens, local.zone, quiet)) return { big: 'Opens tonight', small: `After ${clockTime(opens, local)}\n${early}` }
  return { big: `Opens on ${shortDate(opens, local, true).replaceAll(' ', '\u00a0')}`, small: early } // In large letters, the long month would push the year into a line of its own.
}

// Where a letter is found again. What the parents write to each other isn't in the baby book, and nothing is while that's hidden.
export const foundIn = (month?: string, whose = '') => `${month ? `In ${whose ? `${whose}\u2019s` : 'the'} baby book, ${tied(lower(month))}, and under` : 'Under'} Family, ${tied(letter.all)}`

// Right after Save. Clover may not have it yet, and `late` is once it had time enough.
export function savedWords(save: SaveState | undefined, late: boolean, { big, small }: Lines): Lines {
  const is = save === 'saved' ? 'Letter saved' : save === 'notSaved' ? 'Letter not saved' : late ? 'Letter not synced yet' : kept.keeping
  return { big: is, small: [big, small].filter(Boolean).join('\n') }
}

// How a letter is listed: by whom it's for while it waits, and by how it begins once it's read
export function letterRow({ at, d: { text = '', to, opens = 0 } }: Entry<'letter'>, folded: boolean, by: string, now: number, local: Local): Lines {
  if (folded) {
    const when = opens <= now ? 'Ready to open' : `Opens ${opens - now < 86_400 ? `at ${clockTime(opens, local)}` : tied(fullDate(opens, local))}`
    return { big: letter.forName(to ?? ''), small: by ? `From ${by}, ${lower(when)}` : when }
  }
  const begins = text.trim().replace(/\s+/g, ' ')
  const whose = by && to ? `${by} to ${to}` : by || to
  return { big: begins.length > 140 ? `${begins.slice(0, 139).replace(/\s\S*$/, '')}…` : begins, small: [whose, fullDate(at, local)].filter(Boolean).join(', ') }
}

// One that has arrived, and nobody has opened. `toYou` if it isn't for a child.
export function arrivedWords(one: Entry<'letter'>, by: string, toYou: boolean, now: number, local: Local): Lines {
  return toYou ? { big: letter.from(by), small: `${when(one.d.opens!, now, local)}, not opened yet` } : letterRow(one, true, by, now, local)
}

// "December 14, 2026, at 10 weeks". `whose` where there's more than one child.
export function writtenAt(at: number, child: Pick<Child, 'born'> | undefined, local: Local, timed = false, whose = ''): string {
  const old = child?.born ? age(child.born, at, local) : ''
  return [whose, fullDate(at, local), timed && clockTime(at, local), /^\d/.test(old) && `at ${old}`].filter(Boolean).join(', ')
}

// ---- Firsts and photos ----

export const kept = { keep: 'Save', keeping: 'Saving…', change: 'Edit', remove: 'Delete', removed: 'Deleted', putBack: 'Restore', missing: 'No longer available', by: (name: string) => `Added by ${name}` } as const

export const first = {
  name: 'Milestone', title: 'Title', what: 'Add a title', titleFirst: 'Add a title first', day: 'Date', time: 'Time', note: 'Note', details: 'Add details', edit: 'Edit milestone', save: 'Save milestone',
} as const

// Where a title can start, by the months from which it isn't strange to read. Nothing here is ever counted or ticked off.
const firsts: readonly (readonly [number, string])[] = [
  [0, 'First night at home'], [0, 'Held my finger'], [0, 'First bath'], [0, 'First walk outside'], [0, 'Met the grandparents'],
  [1, 'First smile'], [1, 'First laugh'], [2, 'First trip'], [4, 'First solid food'], [4, 'Rolled over'], [5, 'First tooth'],
  [6, 'First swim'], [8, 'First word'], [9, 'First steps'], [11, 'First haircut'],
]
// Six of them, the latest first, without the ones they have
export function firstsFor(child: Pick<Child, 'born' | 'due'> | undefined, used: readonly string[], now: number, local: Local): string[] {
  const from = [child?.born, child?.born && child.due].filter(Boolean).sort().at(-1)
  const months = from ? ageAt(from, now, local).months : 0
  const known = used.map((one) => one.toLowerCase())
  return firsts.filter(([month, title]) => month <= Math.max(0, months) && !known.includes(title.toLowerCase())).map(([, title]) => title).slice(-6).reverse()
}

const take = 'Add photos from a file'
export const photo = {
  name: 'Photo', save: 'Save photo', choose: 'Choose photo', another: 'Choose another', words: 'Words under the photo', hint: 'Add words under the photo',
  // A file takes them to the other parent's phone. `take` is the button that they tap there.
  send: (to: string) => `Share photos with ${to}`,
  onThis: (n: number) => (n ? `${many(n, 'photo')} to share` : 'No photos to share yet'),
  how: (to: string) => `Save the photos as a file and send ${to} the file. On ${to.includes(' ') ? 'the other phones' : `${to}’s phone`}, open Family and tap “${us.photo[0]}”, then “Share photos”, then “${take}”.`,
  all: (n: number) => `All ${many(n, 'photo')}`,
  fresh: (n: number) => `${n} not shared yet`,
  make: 'Save photos as a file', making: 'Saving photos as a file…', made: (to: string) => `File saved to this phone’s downloads. Send it to ${to} now.`,
  from: (by: string) => `Photos from ${by}`,
  elsewhere: (n: number, some: boolean, by: string) => (n ? `${many(n, 'photo')} not on this phone. ${by} can send you a file with ${n > 1 ? 'them' : 'it'}.` : some ? `All photos from ${by} are on this phone` : `${by} hasn’t added photos yet`),
  take, taking: 'Adding photos…',
} as const
// What came of a file that was chosen
export function tookIn({ added, known, strange }: { added: number; known: number; strange: number }) {
  const rest = strange ? `${strange} couldn’t be added.` : ''
  if (added) return sentences(`${many(added, 'photo')} added.`, rest)
  if (known) return sentences('These photos are already on this phone.', rest)
  return strange ? 'Couldn’t add the photos. They may be from a different Clover, or this phone may be full.' : 'This file has no photos'
}
