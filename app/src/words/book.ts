// What the Book says. It counts nothing but joy, and it never asks twice.
import type { LookName } from '../ui/choices.ts'
import { lower, upper } from './entries.ts'
import { fullDate, monthDay, type Local } from './time.ts'

// 0 is everything from before they came.
export const monthTitle = (n: number) => (n ? `Month ${n}` : 'Before birth')

// "October 5 to November 4, 2026", from the first moment to the last one
export function dates(from: number, to: number | undefined, local: Local): string {
  if (to === undefined) return `Since ${fullDate(from, local)}`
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
// "Nine baths, 23 walks and two new foods: pear and oats."
export function gladly({ baths, own, foods }: Glad): string {
  const all = [...(baths ? [some(baths, 'bath')] : []), ...own.flatMap(owned), ...(foods.length ? [some(foods.length, 'new food')] : [])]
  const tasted = foods.length && foods.length < 4 ? `: ${list(foods.map(lower))}` : ''
  return all.length ? `${upper(list(all))}${tasted}` : ''
}

export const photosElsewhere = (n: number, name: string) => `${n} more ${n > 1 ? 'photos' : 'photo'} on ${name ? `${name}\u2019s phone` : 'another phone'}`

export const lineFor = (n: number) => (n ? `Note for month ${n}` : '')
export const closingLine = (n: number) => `Add a note for month ${n}`
export const came = (name: string, day: string, time: string) => `${name ? `${name} was born` : 'Born'} on ${day}${time && ` at ${time}`}`
export const drawing = (n: number, all: number) => `Preparing page ${n} of ${all}`
export const posterOf = (name: string, title: string, when: string) => `${[name, title, when].filter(Boolean).join(', ')}, as a picture`
export const fileName = (name: string, title: string) => `${[name, lower(title)].filter(Boolean).join(', ').replace(/[^\p{L}\p{N},'\u2019-]+/gu, ' ').slice(0, 80).trim()}.jpg`
export const dedicationHint = (name: string, from: string) => (name && from ? `For ${name}, from ${from}` : '')
export const stamped = (name: string) => `The cover shows ${name ? `${name}\u2019s` : 'the'} first full day.`

export const book = {
  of: (name: string) => (name ? `${name}\u2019s baby book` : 'Baby book'),
  baby: 'Baby',
  dedicate: 'Add dedication',
  dedication: 'Dedication',
  resting: 'The baby book is hidden together with ages and milestones. A parent can show them again in Settings, under Family details.',
  waiting: 'The baby book starts on the birth date',
  away: 'Clover is offline. Some entries may be missing.',
  letter: (by: string) => (by ? `Letter from ${by}` : 'Letter'),
  year: 'First year',
  yearNote: 'All days on one page',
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

  another: 'Add another',
  onIt: 'On this page',
  add: 'Add to baby book',
  aFirst: 'Milestone',
  aPhoto: 'Photo',
  aDay: 'Day',
  aLetter: 'Letter',
  keptDay: 'Saved day',
  takeOut: 'Save or print',

  save: 'Save picture',
  printIt: 'Print',
  hold: 'To save it to your photos, press and hold the picture',
  nothing: 'No entries',

  keepDay: 'Add day',
  keep: 'Add to baby book',
  inIt: 'In baby book',
  oneLine: 'Caption',
  takeAway: 'Remove from baby book',
}

// How to read the pictures, for whoever wasn't there
export const key: Record<LookName, string> = {
  hills: 'Each ridge is a day. Hills are time awake, and lights are feeds.',
  bloom: 'Each flower is a day, with noon at the top. Petals are feeds, and blue is sleep.',
  blocks: 'Each row is a day. Long blocks are sleep, and short ones are feeds.',
}
