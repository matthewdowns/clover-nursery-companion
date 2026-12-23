// What the sheet of one entry says, and the forms for what takes more than a tap
import { addVolumes, showTemperature, sideSeconds, type Entry, type Side } from '../core/index.ts'
import { bothSides, sideOf } from '../day/log.ts'
import { amount, contentsWords, details, diaperWords, kindWords, lengthWords, lower, minutesOf, title, upper, weight } from './entries.ts'
import { ago, clockTime, long, longDate, since, spanWords, type Local } from './time.ts'
import { daysBetween } from '../day/line.ts'

// ---- The headline ----

// Words, or a fact by the name of its field, so that one the app only assumed can look like it
export type Part = string | { of: string; words: string }

// Numbers stay with their units, and a short name stays in one line.
const tied = (words: string) => words.replaceAll(' ', '\u00a0')
const named = (words: string) => (words.length < 19 ? tied(words) : words)
export const plain = (parts: Part[]) => parts.map((one) => (typeof one === 'string' ? one : one.words)).join('').replaceAll('\u00a0', ' ')

export interface Item {
  name: string
  unit?: string | undefined
}

export function headline(one: Entry, now: number, local: Local, item?: Item): Part[] {
  const time = one.running || one.end !== undefined ? tied(long(minutesOf(one, now))) : ''
  switch (one.kind) {
    case 'breast': {
      const side = sideOf(one)
      const where = bothSides(one) ? 'both\u00a0sides' : side ? tied(lower(sideName[side])) : ''
      const what = one.running ? 'Feeding' : 'Fed'
      return [time ? `${what} ${time}` : what, ...(where ? [', ', { of: 'sides', words: where }] : [])]
    }
    case 'bottle': return one.d.ml === undefined ? ['Bottle, ', { of: 'ml', words: 'how\u00a0much?' }] : [{ of: 'ml', words: tied(amount(one.d.ml, local)) }, ' bottle']
    case 'tube': return one.d.ml === undefined ? ['Tube feed, ', { of: 'ml', words: 'how\u00a0much?' }] : [{ of: 'ml', words: tied(amount(one.d.ml, local)) }, ' by\u00a0tube']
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
    case 'note': return [one.d.question ? 'For the doctor' : one.d.pinned ? 'Pinned note' : 'Note']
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
  now: 'now', start: 'Started', end: 'Ended',
  changed: (to: Side) => `Changed to the ${to}`,
  to: 'to',
  was: 'It was', started: 'It started', earlier: 'min earlier', ended: 'It ended', minAgo: 'min ago', ago: 'ago', took: 'It took', min: 'min',
  when: 'When was it?', whenStart: 'When did it start?', whenEnd: 'When did it end?',
  howLong: 'How long was it?', long: 'In all', save: (time: string) => `Save ${time}`, done: 'Done',
  toCome: 'That’s still to come.', tooEarly: 'That’s before it started.',
}

// ---- One that already happened ----

export const late = {
  what: 'What was it?',
  whats: {
    left: 'Fed, left side', right: 'Fed, right side', both: 'Fed, both sides', bottle: 'Had a bottle', tube: 'Tube feed',
    wet: 'Wet diaper', dirty: 'Dirty diaper', mixed: 'Wet and dirty', sleep: 'Slept',
  },
  short: { left: 'Left', right: 'Right', both: 'Both', bottle: 'Bottle', tube: 'Tube', wet: 'Wet', dirty: 'Dirty', mixed: 'Both', sleep: 'Slept' },
  lengths: { feed: [[5, '5'], [10, '10'], [20, '20'], [30, '30']], sleep: [[30, '30 min'], [60, '1 h'], [90, '1½ h'], [120, '2 h']] } as const,
}

// ---- A feed ----

export const sideName: Record<Side, string> = { left: 'Left side', right: 'Right side' }
export const sides = {
  short: { left: 'Left', right: 'Right' } as Record<Side, string>,
  too: (side: Side) => `${sideName[side]} too`,
  again: (side: Side) => `${sideName[side]} again`,
  was: (side: Side) => `It was the ${side}`,
  swap: 'Swap sides',
  minutes: (side: Side, minutes: number) => `${sideName[side]}, ${long(minutes)}`,
  which: 'Which side?', less: 'A minute less', more: 'A minute more', unit: 'min',
}

export const milk = {
  what: 'What was in it?', less: 'Less', more: 'More', level: 'Amount',
  contents: [['milk', 'Breast milk'], ['formula', 'Formula'], ['mixed', 'Both'], ['donor', 'Donor milk']] as const,
}

// ---- After pumping ----

export const pump = { title: 'How much?', save: (much: string) => `Save ${much}` }

// ---- A diaper ----

export const diaper = {
  what: 'What was in it?', kinds: [['wet', 'Wet'], ['dirty', 'Dirty'], ['both', 'Both']] as const,
  colour: 'Color', colours: [
    ['yellow', 'Yellow'], ['brown', 'Brown'], ['green', 'Green'], ['orange', 'Orange'], ['black', 'Black'], ['red', 'Red'], ['white', 'White'], ['grey', 'Gray'],
  ] as const,
  size: 'Size', sizes: [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']] as const,
  rash: 'Rash',
}

// ---- What else there is to say ----

export const rest = {
  note: 'Note', latch: 'Latch', place: 'Place',
  stop: 'Stop', switch: 'Switch', change: 'Change it', kept: 'Kept', given: (by: string) => `Given by ${by}`,
}

// ---- Solids ----

export const solids = {
  title: (name?: string) => (name ? `What did ${name} have?` : 'What was it?'), lately: 'Lately', add: 'Something new',
  how: 'How did it go?', liked: [['liked', 'Liked it'], ['unsure', 'Not sure'], ['not today', 'Not today']] as const,
  first: (foods: string[], all: number) => (foods.length === all ? 'For the first time' : `${foods.length > 1 ? `${foods.slice(0, -1).join(', ')} and ${foods.at(-1)}` : foods[0]} for the first time`),
  reaction: 'Reaction', more: 'Another food',
}

// ---- A note, and a number of one's own ----

export const note = {
  title: 'Note', hint: 'Write anything', doctor: 'Ask the doctor', pin: (name: string) => (name ? `Pin for ${name}` : 'Pin on Today'), save: 'Save',
}

// ---- Several at once ----

export const catchUp = {
  title: 'Add the day in one go', to: (date: string) => `Add to ${date}`, earlier: 'Earlier', when: 'Tap a time', until: 'Until when?', still: 'Still asleep', back: 'Never mind',
  put: { left: 'Left', right: 'Right', bottle: 'Bottle', tube: 'Tube', sleep: 'Asleep', wet: 'Wet', dirty: 'Dirty', both: 'Both' },
  sides: 'L + R', done: 'Done', added: (n: number) => (n === 1 ? '1 added' : `${n} added`),
}

// ---- What was removed ----

export const gone = {
  title: 'Recently removed', none: 'Nothing was removed in the last 30 days.', away: 'Clover keeps these, and it’s out of reach right now.',
  removed: (by: string) => (by ? `${by} removed it` : 'Removed'),
  after: 'After 30 days, Clover erases what was written in them. Copies you’ve downloaded keep it.', back: 'Back again',
}

// ---- What the app filled in ----

// What to say about it, and how to agree. What was in the bottle alone isn't worth a question.
export function guessWords(one: Entry, local: Local): { words: string; yes: string } | undefined {
  const of = one.assumed ?? []
  if ((one.kind === 'bottle' || one.kind === 'tube') && of.includes('ml') && one.d.ml !== undefined) {
    return { words: one.kind === 'tube' ? 'The same as the last tube feed' : 'The same as the last bottle', yes: `Yes, ${amount(one.d.ml, local)}` }
  }
  const all = one.kind === 'breast' && of.includes('sides') ? one.d.sides ?? [] : []
  if (all.length) return { words: 'Clover suggested this side', yes: all.length > 1 ? 'Yes, both' : `Yes, ${all[0]!.side}` } // Never "right" for "correct"
  return of.some((one) => one !== 'contents') ? { words: 'Clover filled this in', yes: 'Yes, it was' } : undefined
}

// ---- Who, when, and what they changed ----

export const foot = {
  logged: (by: string, time: string) => (by ? `${by} logged it, ${time}` : `Logged ${time}`),
  changed: (by: string, time: string) => (by ? `Changed by ${by}, ${time}` : `Changed ${time}`),
  another: 'Another like this', remove: 'Remove', putBack: 'Put back',
  kept: 'It stays under Recently removed for 30 days.',
  here: 'Only on this phone so far',
  history: 'What was changed', noHistory: 'Clover keeps the changes, and it’s out of reach right now.', undo: 'Undo',
}

const how: Record<string, string> = { underarm: 'under the arm', ear: 'in the ear', forehead: 'on the forehead', rectal: 'rectal', mouth: 'in the mouth' }
const quoted = (words: string) => `“${words}”`

// One fact of an entry, by the name of its field. Empty if nobody noted it.
export function factWords(of: string, one: Entry, now: number, local: Local): string {
  const d = one.d as Record<string, unknown>
  const words = typeof d[of] === 'string' ? (d[of] as string) : ''
  const known = words === 'unknown' ? '' : words
  switch (of) {
    case 'when': {
      const time = one.end === undefined ? clockTime(one.at, local) : spanWords(one.at, one.end, local)
      if (one.kind !== 'breast' || !one.d.sides?.length) return time
      const { left, right } = sideSeconds(one, now)
      const on = [left && `left ${long(Math.round(left / 60))}`, right && `right ${long(Math.round(right / 60))}`].filter(Boolean).join(', ')
      return `${time}, ${on}`
    }
    case 'note': return one.note ? quoted(one.note) : ''
    case 'ml': return typeof d.ml === 'number' ? amount(d.ml, local) : ''
    case 'leftMl':
    case 'rightMl': return typeof d[of] === 'number' ? `${of === 'leftMl' ? 'left' : 'right'} ${amount(d[of] as number, local)}` : ''
    case 'contents': return lower(contentsWords[known] ?? '')
    case 'what': return known === 'both' ? 'wet and dirty' : known
    case 'colour': return known === 'grey' ? 'gray' : known
    case 'how': return how[known] ?? ''
    case 'value': return typeof d.value !== 'number' ? '' : one.kind === 'temperature' ? showTemperature({ value: d.value, unit: one.d.unit ?? local.units.temperature }, local.units).text : String(d.value)
    case 'rash': return d.rash ? 'a rash' : ''
    case 'kept': return d.kept ? 'kept' : ''
    case 'question': return d.question ? 'for the doctor' : ''
    case 'pinned': return d.pinned ? 'pinned' : ''
    case 'reason': return known && `for ${lower(known)}`
    case 'latch': return known && `latch: ${known}`
    default: return known
  }
}
export const nothing = 'nothing noted'
export const changeWords = (is: string, was: string) => upper(was && is ? `${is}, not ${was}` : is ? `${is}, added` : `${was}, taken away`)

export const versions = {
  logged: 'Logged it', removed: 'Removed it', putBack: 'Put it back', stopped: 'Stopped it',
  for: (name: string) => (name ? `For ${name}` : 'For everybody'),
}

// ---- Two parents changed it ----

export const apart = {
  title: (by: string) => `${by || 'Someone'} changed this too`,
  theirs: (by: string) => (by ? `Keep ${by}’s` : 'Keep theirs'), mine: 'Use mine',
}

export const lost = { title: 'Not here', why: 'This entry isn’t on this phone, and Clover is out of reach.', gone: 'Clover no longer has this entry.' }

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
