// What the Book says. It counts nothing but joy, and it never asks twice.
import type { LookName } from '../ui/choices.ts'
import { lower, upper } from './entries.ts'
import { fullDate, monthDay, type Local } from './time.ts'

// With more than one child, each page says whose it is: "Wren, month 3".
export const ofWhom = (name: string, title: string) => (name ? `${name}, ${lower(title)}` : title)
// 0 is everything from before they came.
export const monthTitle = (n: number) => (n ? `Month ${n}` : 'Before birth')

// "October 5 to November 4, 2026", from the first moment to the last one
export function dates(from: number, to: number | undefined, local: Local): string {
  if (to === undefined) return `Since ${fullDate(from, local)}`
  if (fullDate(from, local) === fullDate(to, local)) return fullDate(to, local)
  const year = (utc: number) => fullDate(utc, local).slice(-4)
  return `${year(from) === year(to) ? monthDay(from, local) : fullDate(from, local)} to ${fullDate(to, local)}`
}

const list = (all: readonly string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '')
const some = (n: number, one: string) => `${n} ${n > 1 ? `${one.replace(/y$/, 'ie')}s` : one}`

// A family can keep track of anything, also of something hard. Only what's surely a joy is counted here, and only these
// have a plural that surely reads well.
const joys = /\b(walk|stroll|outing|story|book|song|swim|dance|cuddle|game|picnic|puddle|adventure)$/i
const joyful = /\b(walk|outside|outdoors|fresh air|swimming|singing|dancing|reading|music|play|playtime|park|playground|garden|beach|zoo|library|skin.to.skin)\b/i
const owned = ({ name, n }: { name: string; n: number }) => (joys.test(name) ? [some(n, lower(name))] : joyful.test(name) ? [`${lower(name)} ${n} times`.replace(/ 1 times$/, ' 1 time')] : [])

interface Glad {
  baths: number
  own: readonly { name: string; n: number }[] // All that the family keeps track of itself
  foods: readonly string[] // Tasted for the first time
}
// "9 baths, 23 walks and 2 new foods in month 3: pear and oats"
export function gladly({ baths, own, foods }: Glad, month: number): string {
  const all = [...(baths ? [some(baths, 'bath')] : []), ...own.flatMap(owned), ...(foods.length ? [some(foods.length, 'new food')] : [])]
  const tasted = foods.length && foods.length < 4 ? `: ${list(foods.map(lower))}` : ''
  return all.length ? `${upper(list(all))} in month ${month}${tasted}` : ''
}

export const photosElsewhere = (n: number, name: string) => `${n} more ${n > 1 ? 'photos' : 'photo'} on ${name ? `${name}\u2019s phone` : 'another phone'}`

// `by` is somebody else, whose words these are.
export const lineFor = (n: number, by = '') => (n ? `Note for month ${n}${by && `, by ${by}`}` : '')
export const writtenBy = (name: string) => name && `Written by ${name}`
export const closingLine = (n: number) => `Add a note for month ${n}`
export const justOver = (n: number) => `Month ${n} is over. Add a note?` // The Book opened there by itself.
export const came = (name: string, day: string, time: string) => `${name ? `${name} was born` : 'Born'} on ${day}${time && ` at ${time}`}`
export const drawing = (n: number, all: number) => `Preparing page ${n} of ${all}`
export const posterOf = (name: string, title: string, when: string) => `${[name, title, when].filter(Boolean).join(', ')}, as a drawing`
export const fileName = (name: string, title: string) => `${[name, lower(title)].filter(Boolean).join(', ').replace(/[^\p{L}\p{N},'\u2019-]+/gu, ' ').slice(0, 80).trim()}.jpg`
export const dedicationHint = (name: string, from: string) => (name && from ? `For ${name}, from ${from}` : '')
export const drawingOf = (what: string) => `Drawing of ${what}`
export const edit = (n: number) => (n ? `Edit or add to month ${n}` : 'Edit or add to this page')
// A letter is dated today, so only this month has it.
export const addThings = (now: boolean) => `Add note, photo or ${now ? 'letter' : 'milestone'}`
// Of a month by its number, or of a day
export const noPicture = (of?: number | 'day') => `No feeds or sleep were logged${of === 'day' ? ' on this day' : of ? ` in month ${of}` : ''}, so there\u2019s\u00a0no\u00a0drawing`

export const book = {
  of: (name: string) => (name ? `${name}\u2019s baby book` : 'Baby book'),
  baby: 'Baby',
  dedicate: 'Add dedication',
  dedication: 'Dedication on the cover',
  // While Clover is paused
  hidden: 'The baby book is hidden',
  hiddenBy: (name: string, mine: boolean) => `${mine ? 'You hid it' : name ? `${name} hid it` : 'It’s hidden'} together with ages and milestones, on all phones. Nothing\u00a0is\u00a0deleted.`,
  showAgain: 'Show again on all phones',
  waiting: 'The baby book starts on the birth date',
  away: 'The Clover box is offline. Some entries may be missing.',
  letter: (by: string) => (by ? `Letter from ${by}` : 'Letter'),
  comes: 'Photos, letters and milestones you save appear here, with a drawing of each month',
  shows: (look: LookName) => `The cover shows the first full day you logged${look === 'bloom' ? ', with noon at\u00a0the\u00a0top' : ''}`,
  born: (date: string) => `Born ${date}`,
  editCover: 'Edit cover',
  orPrint: 'Edit cover or print book',
  year: 'First year',
  theYear: 'the first year',
  yearNote: 'All days so far on one page',
  printed: 'Printed baby book',
  printedNote: 'All pages, with space for photos',

  write: 'Add note',
  notNow: 'Not now',

  printAll: 'Print baby book',
  printedAbout: 'Title page, birth details, every month, growth, and blank pages for notes. A4 or US Letter.',
  noPrinter: 'If no printer is listed, open Clover in Safari and print from there',
  blanks: ['Where', 'People present', 'Weather', 'How we chose the name'],
  grown: 'Growth',
  signed: 'With love from',

  nothingYet: 'Nothing here yet',
  onIt: 'In the baby book',
  add: 'Add to the baby book',
  aFirst: 'Milestone',
  aPhoto: 'Photo',
  aDay: 'Drawing of a day',
  drawnFrom: 'Drawn from the day\u2019s sleep and feeds',
  aLetter: 'Letter',
  takeOut: 'Save or print drawing',

  save: 'Save drawing',
  printIt: 'Print drawing',
  hold: 'To save it to your photos, press and hold the drawing',

  keepIt: 'Add a drawing of this day to the baby book',
  editIt: 'Edit this day\u2019s drawing in the baby book',
  oneLine: 'Caption',
  takeAway: 'Remove from the baby book',
}

// How to read the pictures, for whoever wasn't there. On paper they always have the colors of the day.
export const each: Record<LookName, string> = { hills: 'Each row of hills is a day', bloom: 'Each flower is a day', blocks: 'Each row is a day' }
const key: Record<LookName, string> = {
  hills: 'Hills are time awake, and lights are feeds.',
  bloom: 'Petals are feeds, and blue is sleep.',
  blocks: 'Long blocks are sleep, and short ones are feeds.',
}
// `hours` are those of a single day, such as "6 am to 6 am".
export const reads = (look: LookName, days: number, hours = '') => `${days > 1 ? `${each[look]}. ` : ''}${hours ? key[look].replace(/\.$/, `, from ${hours}.`) : key[look]}`
