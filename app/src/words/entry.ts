// What the sheet of one entry says, and the forms for what takes more than a tap
import { addVolumes, isFeed, showTemperature, sideMinutes, type Entry, type Kind, type Side } from '../core/index.ts'
import { bothSides, otherSide, sideOf } from '../day/log.ts'
import { amount, contentsWords, details, diaperWords, kindWords, lengthWords, lower, minutesOf, muchWords, title, upper, weight } from './entries.ts'
import { endNames, ownTap } from './more.ts'
import { together } from './children.ts'
import { ago, clockTime, long, longDate, since, spanWords, tied, when, type Local } from './time.ts'
import { daysBetween } from '../day/line.ts'

// ---- The headline ----

// Words, or a fact by the name of its field, so that one the app only assumed can look like it
export type Part = string | { of: string; words: string }

// Numbers stay with their units, and a short name stays in one line.
const named = (words: string) => (words.length < 19 ? tied(words) : words)
const whole = (parts: Part[]) => parts.map((one) => (typeof one === 'string' ? one : one.words)).join('')
export const plain = (parts: Part[]) => whole(parts).replaceAll('\u00a0', ' ')

export interface Item {
  name: string
  unit?: string | undefined
}

export function headline(one: Entry, now: number, local: Local, item?: Item): Part[] {
  if (one.removed && one.running) return [`${item?.name || kindWords(one.kind)}, started `, tied(when(one.at, now, local))] // Its time stands still.
  const time = one.running || one.end !== undefined ? tied(long(minutesOf(one, now))) : ''
  switch (one.kind) {
    case 'breast': {
      const side = sideOf(one)
      const where = bothSides(one) ? 'both\u00a0sides' : side ? tied(lower(sideName[side])) : ''
      const what = one.running ? 'Feeding' : 'Fed'
      return [time ? `${what} ${time}` : what, ...(where ? [', ', { of: 'sides', words: where }] : [])]
    }
    case 'bottle': return one.d.ml === undefined ? ['Bottle, ', { of: 'ml', words: 'add\u00a0amount' }] : [{ of: 'ml', words: tied(amount(one.d.ml, local)) }, ' bottle']
    case 'tube': return one.d.ml === undefined ? ['Tube feed, ', { of: 'ml', words: 'add\u00a0amount' }] : [{ of: 'ml', words: tied(amount(one.d.ml, local)) }, ' by\u00a0tube']
    case 'pump': {
      const all = pumped(one, local)
      return [one.running ? `Pumping ${time}` : all ? `Pumped ${tied(all)}` : time ? `Pumped ${time}` : 'Pumped']
    }
    case 'sleep': return [one.running ? `Asleep ${time}` : time ? `Slept ${time}` : 'Slept']
    case 'diaper': return [{ of: 'what', words: diaperWords(one) }]
    case 'solids': return [upper(one.d.foods?.trim() || 'Solids')]
    case 'temperature': {
      const { value, unit } = one.d
      return [value === undefined ? kindWords('temperature') : tied(`${value.toFixed(1)} °${unit ?? ''}`)]
    }
    case 'medicine': return [named(title(one)), ...(one.d.amount ? [', ', tied(`${one.d.amount} ${one.d.unit ?? ''}`.trim())] : [])]
    case 'note': return [one.d.question ? 'Question for the doctor' : one.d.pinned ? 'Pinned note' : 'Note']
    case 'growth': {
      const { grams, lengthMm, headMm } = one.d
      return [grams !== undefined ? tied(weight(grams, local)) : lengthMm !== undefined ? tied(lengthWords(lengthMm, local)) : headMm !== undefined ? `Head ${tied(lengthWords(headMm, local))}` : title(one)]
    }
    case 'custom': {
      const name = item?.name || title(one)
      const much = one.d.value === undefined ? '' : tied(`${one.d.value} ${item?.unit ?? ''}`.trim())
      return [name, ...(much ? [', ', { of: 'value', words: much }] : time ? [', ', time] : [])]
    }
    case 'milk': return [one.d.ml === undefined ? 'Milk' : `${tied(amount(one.d.ml, local))} milk`]
    default: return [named(title(one)), ...(time ? [', ', time] : [])]
  }
}

function pumped({ d }: Entry<'pump'>, local: Local) {
  if (d.leftMl === undefined && d.rightMl === undefined) return ''
  return amount(addVolumes(d.leftMl ?? 0, d.rightMl ?? 0, local.units), local)
}

// ---- When ----

export function dayWords(utc: number, now: number, local: Local): string {
  const days = daysBetween(utc, now, local.zone)
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : longDate(utc, local)
}
// Beside the time of something that was over at once
export function agoWords(utc: number, now: number, local: Local): string {
  const minutes = since(utc, now)
  return minutes === undefined ? dayWords(utc, now, local) : lower(ago(minutes))
}

export const times = {
  started: 'Started', endedAt: 'Ended', when: 'Time',
  still: ({ kind }: Entry) => (kind === 'sleep' ? 'Still asleep' : isFeed(kind) ? 'Still feeding' : kind === 'pump' ? 'Still pumping' : 'Still running'),
  changed: (to: Side) => `Switched to ${to} side`,
  tooEarly: 'The end is before the start',
}

// ---- Whose it is ----

// Each had a feed or a sleep going, and they had been mixed up.
export const theyTraded = (one: string, other: string, asleep: boolean) => `Swapped ${asleep ? 'sleeps' : 'feeds'}: ${one} and ${other}`
export const movedTo = (names: readonly string[]) => `${names.length > 1 ? 'Now for' : 'Moved to'} ${together(names)}`
export const andSaved = (words: string) => `${words} · Saved`
export const eachHad = (amount: string) => `${amount} each`

// ---- One that already happened ----

const simply = ({ kind }: Entry) => (kind === 'breast' ? 'feed' : lower(kindWords(kind)))
export const late = {
  short: { bottle: 'Bottle', tube: 'Tube' },
  what: 'Add entry', to: (date: string) => `Add entry on ${date}`, rows: { feed: 'Feed', diaper: 'Diaper', sleep: 'Sleep', bath: 'Bath' },
  // It can be logged all the same: only the family knows which one is right.
  already: (all: readonly Entry[], local: Local) => {
    const [what, more] = [upper(simply(all[0]!)), all.length > 1]
    return `${more ? `${what}s` : `A ${lower(what)}`} from ${all.map((one) => (one.end === undefined ? `${clockTime(one.at, local)} to now` : spanWords(one.at, one.end, local))).join(' and from ')} ${more ? 'are' : 'is'} already logged`
  },
}

// ---- A feed ----

export const sideName: Record<Side, string> = { left: 'Left side', right: 'Right side' }
export const sides = {
  short: { left: 'Left', right: 'Right' } as Record<Side, string>,
  first: 'First side', less: (side: string) => `${side}, 1 minute less`, more: (side: string) => `${side}, 1 minute more`,
}

export const milk = {
  what: 'Contents', less: 'Less', more: 'More', level: 'Amount',
  contents: [['milk', 'Breast milk'], ['formula', 'Formula'], ['mixed', 'Breast milk and formula'], ['donor', 'Donor milk']] as const,
}

// ---- After pumping ----

export const pump = { title: 'Amount pumped', oneBottle: 'If the milk from both sides is in one bottle, enter all of it under Left and leave Right empty.', save: (much: string, both: boolean) => ['Save', much, both && 'in total'].filter(Boolean).join(' ') }

// ---- A diaper ----

export const diaper = {
  what: 'Type', kinds: [['wet', 'Wet'], ['dirty', 'Dirty'], ['both', 'Wet and dirty']] as const,
  colour: 'Poop color', colours: [
    ['yellow', 'Yellow'], ['brown', 'Brown'], ['green', 'Green'], ['orange', 'Orange'], ['black', 'Black'], ['red', 'Red'], ['white', 'White'], ['grey', 'Gray'],
  ] as const,
  size: (what?: string) => (what === 'wet' ? 'How much pee' : what === 'dirty' || what === 'both' ? 'How much poop' : 'How much'), sizes: [['small', 'A little'], ['medium', 'Medium'], ['large', 'A lot']] as const,
  rash: 'Rash or red skin',
}

// ---- What else there is to say ----

export const rest = {
  note: 'Note', latch: (name: string) => `How ${name || 'the baby'} latched on`, latchHint: 'For example, slowly', place: 'Place', places: ['Crib', 'Stroller', 'Bassinet'],
  otherPlace: 'Other place', change: 'Edit', kept: 'Milk stored for later', noAmount: 'Add amount', given: (by: string) => `Given by ${by}`,
}

// What ends the one that's running. `name` is what the family calls it.
export const endWords = ({ kind }: Entry, name = '') =>
  kind === 'sleep' ? 'End sleep' : isFeed(kind) ? 'End feed' : kind === 'pump' ? endNames.pump : kind === 'custom' ? ownTap(name || kindWords(kind), true, true) : `End ${lower(kindWords(kind))}`

// ---- Solids ----

export const solids = {
  title: (name?: string) => (name ? `Solids for ${name}` : 'Solids'), lately: 'Log a food again', foods: 'Foods', food: 'Food', other: 'Other food', save: 'Save solids', foodFirst: 'Add a food first',
  how: 'Preference', liked: [['liked', 'Liked it'], ['unsure', 'Not sure'], ['not today', 'Didn’t want\u00a0it']] as const,
  first: (foods: readonly string[], name: string) => `This is the first time ${name || 'the baby'} has had ${together(foods.map(lower))}`,
  reaction: 'Rash or problem after eating', more: 'Add food',
}

// ---- A note, and a number of one's own ----

export const note = {
  title: 'Note', add: 'Add note', save: 'Save note', first: 'Write something first', number: 'Type a number first',
  doctor: 'Question for the doctor', asks: 'Listed under More, Doctor visit', pin: 'Pin to the top of More',
  // A helper's note is for the parents. Clover shows it to nobody else.
  toParents: { title: 'Note to the parents', save: 'Send note', asks: 'The parents find it in their questions for the next visit', seen: (me: string) => `The parents see it at the top of More in their app, as a note from ${me || 'you'}. Other helpers can’t read it.` },
  // Days has every note, and Today the pinned ones.
  seen: (names: readonly string[], pinned: boolean) => names.length > 0 && `${together(names)} ${pinned ? `${names.length > 1 ? 'see' : 'sees'} this at the top of More` : 'can read this in the Journal\u00a0tab'}`,
}

// ---- Several at once ----

export const catchUp = {
  title: 'Add several entries', to: (date: string) => `Add to ${date}`, earlier: 'Show earlier hours', when: 'Choose a time. Each box is 15\u00a0minutes.', at: (time: string) => `Add at ${time}`, has: (time: string) => `At ${time}:`, now: (time: string) => `Added at ${time}:`, until: (from: string) => `Asleep from ${from}. Choose the end time.`, still: 'Still asleep', back: 'Cancel this sleep',
  put: { left: 'Left side', right: 'Right side', bottle: 'Bottle', tube: 'Tube', sleep: 'Sleep', wet: 'Wet', dirty: 'Dirty', both: 'Wet + dirty' },
  sides: 'Both sides', done: 'Done', added: (n: number) => (n === 1 ? '1 added' : `${n} added`),
}

// ---- What was removed ----

export const gone = {
  title: 'Recently deleted', none: 'No deleted entries', away: 'Deleted entries can’t be shown while the Clover box is offline',
  removed: (by: string, when: string, of?: string) => `${of ? 'Removed' : 'Deleted'}${by && ` by ${by}`}${when && `, ${when}`}`,
  // What isn't an entry of a day
  of: { child: 'child', person: 'person', item: 'in What to track' } as Partial<Record<Kind, string>>, noName: 'No name',
  from: (when: string) => `From ${when}`, started: (when: string) => `Started ${when}`,
  after: 'You can restore an entry for 30 days. Then it’s erased from Clover, but downloaded backups may still include it.', back: 'Restored',
}

// ---- What the app filled in ----

// What to ask about it, and how to agree. A side isn't worth a question: its button says which one before the tap.
export function guessWords(one: Entry, local: Local): { words: string; yes: string } | undefined {
  if (one.kind !== 'bottle' && one.kind !== 'tube') return undefined
  const of = (name: string) => one.assumed?.includes(name)
  const it = [of('ml') && amount(one.d.ml, local), of('contents') && lower(contentsWords[one.d.contents ?? ''] ?? '')].filter(Boolean).join(' of ')
  return it ? { words: `Saved with ${it}, as in the previous ${lower(kindWords(one.kind))}. Is that right?`, yes: `Yes, ${it}` } : undefined
}

// ---- Who, when, and what they changed ----

const milkIn = (one: Entry<'bottle' | 'tube'>, local: Local) => [tied(amount(one.d.ml, local)), one.kind === 'tube' ? 'tube feed' : 'bottle'].filter(Boolean).join(' ')
// It may be the same one, logged by somebody else.
export const otherBottle = (one: Entry<'bottle'>, by: string, local: Local) => `${by || 'Somebody'} logged another ${milkIn(one, local)} at ${clockTime(one.at, local)}`

// The form behind Edit
export const editing = {
  title: (one: Entry, item = '') => `Edit ${isFeed(one.kind) ? 'feed' : one.kind === 'pump' ? 'pumping' : one.kind === 'custom' ? item || lower(kindWords('custom')) : lower(kindWords(one.kind))}`,
  save: 'Save changes', details: 'Add details',
}

export const foot = {
  logged: (by: string, time: string) => (by ? `Logged by ${by}, ${time}` : `Logged ${time}`),
  changed: (by: string, time: string) => (by ? `Edited by ${by}, ${time}` : `Edited ${time}`),
  ended: (by: string, time: string) => (by ? `Ended by ${by}, ${time}` : `Ended ${time}`),
  remove: 'Delete', removed: 'Deleted', putBack: 'Restore',
  kept: 'You can restore it for 30 days: open Journal, scroll down and tap “Recently deleted”.',
  here: 'Not synced',
  history: 'Edit history', noHistory: 'Changes can’t be shown while the Clover box is offline',
}

const how: Record<string, string> = { underarm: 'underarm', ear: 'ear', forehead: 'forehead', rectal: 'rectal', mouth: 'oral' }
const quoted = (words: string) => `“${words}”`

// One fact of an entry, by the name of its field. Empty if nobody noted it.
export function factWords(of: string, one: Entry, now: number, local: Local): string {
  const d = one.d as Record<string, unknown>
  const words = typeof d[of] === 'string' ? (d[of] as string) : ''
  const known = words === 'unknown' ? '' : words
  switch (of) {
    case 'when': {
      const sides = factWords('sides', one, now, local)
      return `${one.end === undefined ? clockTime(one.at, local) : spanWords(one.at, one.end, local)}${sides && `, ${sides}`}`
    }
    case 'time':
    case 'start': return when(one.at, now, local)
    case 'end': return one.end === undefined ? '' : when(one.end, now, local)
    case 'sides': {
      if (one.kind !== 'breast' || !one.d.sides?.length) return ''
      const minutes = sideMinutes(one, now)
      const { side } = one.d.sides[0]!
      return [side, otherSide(side)].flatMap((on) => (minutes[on] ? `${on} ${long(minutes[on])}` : [])).join(', ') // The first side first, so that a swap shows
    }
    case 'note': return one.note ? quoted(one.note) : ''
    case 'ml': return typeof d.ml === 'number' ? amount(d.ml, local) : ''
    case 'leftMl':
    case 'rightMl': return typeof d[of] === 'number' ? `${of === 'leftMl' ? 'left' : 'right'} ${amount(d[of] as number, local)}` : ''
    case 'contents': return lower(contentsWords[known] ?? '')
    case 'what': return known === 'both' ? 'wet and dirty' : known
    case 'colour': return known === 'grey' ? 'gray' : known
    case 'size': return muchWords[known] ?? ''
    case 'how': return how[known] ?? ''
    case 'value': return typeof d.value !== 'number' ? '' : one.kind === 'temperature' ? showTemperature({ value: d.value, unit: one.d.unit ?? local.units.temperature }, local.units).text : String(d.value)
    case 'rash': return d.rash ? 'rash or red skin' : ''
    case 'kept': return d.kept ? 'stored for later' : ''
    case 'question': return d.question ? 'for the doctor' : ''
    case 'pinned': return d.pinned ? 'pinned' : ''
    case 'reason': return known && `for ${lower(known)}`
    case 'latch': return known && `latch: ${known}`
    default: return known
  }
}
export const nothing = 'none'
// Two times in one entry need their names. `of` is the field.
export const changeWords = (is: string, was: string, of = '') =>
  upper((['time', 'start', 'end'].includes(of) ? `${of} ` : '') + (was && is ? `${is} (was ${was})` : is ? `${is}, added` : `${was}, removed`))

export const versions = {
  logged: 'Logged', removed: 'Deleted', putBack: 'Restored', stopped: 'Ended', resumed: 'Resumed',
  for: (name: string) => (name ? `For ${name}` : 'For everyone'),
}

// ---- Two parents changed it ----

export const apart = {
  title: (by: string) => `${by || 'Someone'} also edited this`,
  theirs: (by: string) => (by ? `Keep ${by}’s version` : 'Keep their version'), mine: 'Keep my version',
}

export const lost = { title: 'Entry not available', why: 'This entry isn’t on this phone, and the Clover box is offline', gone: 'This entry no longer exists' }

// What the headline of a kind with a form of its own leaves out. A letter stays closed here.
export function told(one: Entry, local: Local): string {
  switch (one.kind) {
    case 'medicine': return upper(factWords('reason', one, 0, local))
    case 'temperature': return upper(factWords('how', one, 0, local))
    case 'milk': return one.d.where === 'fridge' ? 'In the fridge' : one.d.where === 'freezer' ? 'In the freezer' : ''
    case 'growth':
    case 'visit': {
      const words = details(one, 0, local)
      return words === plain(headline(one, 0, local)) ? '' : upper(words)
    }
    case 'heart':
    case 'pressed':
    case 'month':
    case 'turn':
    case 'photo': return one.d.text ?? ''
    default: return ''
  }
}
