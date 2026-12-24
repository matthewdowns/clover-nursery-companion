// What each entry is called and what it says, in the family's units
import { addVolumes, minutesBetween, showTemperature, showVolume, showWeight, showLength, type Entry, type Kind, type Side } from '../core/index.ts'
import { bothSides, sideOf, type Diaper, type Feed } from '../day/log.ts'
import { clockTime, long, spanWords, type Local } from './time.ts'

export const sideWords: Record<Side, string> = { left: 'Left side', right: 'Right side' }

// "RSV" and "B12" stay as they are.
export const lower = (words: string) => (/^.[\p{Ll}\s]/u.test(words) ? words.charAt(0).toLowerCase() + words.slice(1) : words)
// Two sentences have their periods, and one alone has none.
export function sentences(...all: readonly (string | false | null | undefined)[]): string {
  const each = all.filter((one) => !!one) as string[]
  const words = each.map((one) => (each.length < 2 || /[.?…:]$/.test(one) ? one : `${one}.`)).join(' ')
  return /[.?…] /.test(words) ? words : words.replace(/\.$/, '')
}
export const upper = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)

const parts: Record<string, string> = { '25': '¼', '5': '½', '75': '¾' }
export function amount(ml: number | undefined, { units }: Local): string {
  if (ml === undefined) return ''
  // From 10 ml on, tenths only come from an amount that was typed in ounces.
  const { text, unit } = showVolume(units.volume === 'ml' && ml >= 10 && (ml * 2) % 1 ? Math.round(ml) : ml, units)
  return `${unit === 'oz' ? text.replace(/^(\d+)\.(25|5|75)$/, (_, whole: string, part: string) => (whole === '0' ? '' : whole) + parts[part]) : text} ${unit}`
}

export const contentsWords: Record<string, string> = { milk: 'Breast milk', formula: 'Formula', mixed: 'Breast milk and formula', donor: 'Donor milk' }

export const muchWords: Record<string, string> = { small: 'a little', medium: 'medium amount', large: 'a lot' }
export const diaperWords = ({ d }: Diaper) =>
  ({ wet: 'Wet diaper', dirty: 'Dirty diaper', both: 'Wet and dirty diaper', unknown: 'Diaper' })[d.what ?? 'unknown']

export const minutesOf = (one: Entry, now: number) => Math.max(1, minutesBetween(one.at, one.end ?? (one.running ? now : one.at)))
const lasted = (one: Entry, now: number) => (one.running || one.end !== undefined ? long(minutesOf(one, now)) : '')

export function whereWords(one: Entry<'breast'>): string {
  const side = sideOf(one)
  if (!side) return 'Breast'
  return !bothSides(one) ? sideWords[side] : one.d.sides!.length > 2 ? 'Both sides' : side === 'right' ? 'Left then right' : 'Right then left'
}
function milkWords(one: Entry<'bottle' | 'tube'>, local: Local): string {
  const how = amount(one.d.ml, local)
  return one.kind === 'tube' ? (how ? `Tube feed, ${how}` : 'Tube feed') : how ? `${how} bottle` : 'Bottle'
}

// "Right side, 14 min", "4 oz bottle, by Ash"
export function feedWords(one: Feed, now: number, local: Local, from = ''): string {
  if (one.kind === 'breast') {
    const time = lasted(one, now)
    return time ? `${whereWords(one)}, ${time}` : whereWords(one)
  }
  return from ? `${milkWords(one, local)}, by ${from}` : milkWords(one, local)
}
// "12:54 to 1:14 pm, right side", "4 oz bottle at 12:54 pm, by Ash"
export function feedTimes(one: Feed, local: Local, from = ''): string {
  if (one.kind === 'breast') return `${one.end && one.end - one.at >= 60 ? spanWords(one.at, one.end, local) : clockTime(one.at, local)}, ${lower(whereWords(one))}`
  return `${milkWords(one, local)} at ${clockTime(one.at, local)}${from && `, by ${from}`}`
}

const names: Partial<Record<Kind, string>> = {
  breast: 'Breastfeed', bottle: 'Bottle', tube: 'Tube feed', solids: 'Solids', pump: 'Pump', diaper: 'Diaper', sleep: 'Sleep', medicine: 'Medicine',
  temperature: 'Temperature', bath: 'Bath', tummy: 'Tummy time', note: 'Note', custom: 'Other', growth: 'Weight and length', first: 'Milestone', visit: 'Doctor’s visit',
  letter: 'Letter', heart: 'Heart', pressed: 'Drawing of a day', month: 'Month note', turn: 'Handoff', photo: 'Photo', milk: 'Milk',
}
export const kindWords = (kind: Kind) => names[kind] ?? 'Entry'

// What the family named it. For one of their own kinds that comes from its `item` entry.
const typedName = (one: Entry, itemName: string) =>
  ((one.kind === 'medicine' ? one.d.name : one.kind === 'first' ? one.d.title : one.kind === 'custom' ? itemName : '') ?? '').trim()

// "400 IU", as somebody typed it
export const amountOf = ({ d }: { d: { amount?: string; unit?: string } }) => (d.amount?.trim() ? `${d.amount.trim()} ${d.unit?.trim() ?? ''}`.trim() : '')

export function title(one: Entry, itemName = ''): string {
  if (one.kind === 'diaper') return diaperWords(one)
  if (one.kind === 'note' && one.d.question) return 'Question for the doctor'
  return typedName(one, itemName) || kindWords(one.kind)
}
// The same inside a sentence: "wet diaper", but "Tylenol"
export const titleInside = (one: Entry, itemName = '') => typedName(one, itemName) || lower(title(one))
// And with an article, where it takes one: "a wet diaper", but "tummy time"
const bare: readonly Kind[] = ['solids', 'tummy', 'medicine', 'growth', 'milk']
export function oneOf(one: Entry, itemName = ''): string {
  const words = titleInside(one, itemName)
  if (typedName(one, itemName) || bare.includes(one.kind) || /^(an?|the|your) /.test(words)) return words
  return `${/^[aeiou]/.test(words) ? 'an' : 'a'} ${words}`
}

const heads = { underarm: 'underarm', ear: 'ear', forehead: 'forehead', rectal: 'rectal', mouth: 'oral', unknown: '' }
const some = (...words: (string | undefined | false)[]) => words.map((one) => one && one.trim()).filter(Boolean).join(', ')

export function weight(grams: number, { units }: Local) {
  return showWeight(grams, units).map((one) => `${one.text} ${one.unit}`).join(' ')
}
export function lengthWords(mm: number, { units }: Local) {
  const { text, unit } = showLength(mm, units)
  return `${text} ${unit}`
}

// The one line under the title. Empty when there's nothing more to say. `unit` is what the family counts one of
// their own kinds in.
export function details(one: Entry, now: number, local: Local, unit = ''): string {
  switch (one.kind) {
    case 'breast':
      return lower(feedWords(one, now, local))
    case 'bottle':
    case 'tube':
      return some(amount(one.d.ml, local), lower(contentsWords[one.d.contents ?? ''] ?? ''))
    case 'sleep':
      return some(lasted(one, now), one.d.place)
    case 'pump': {
      const { leftMl, rightMl } = one.d
      const all = leftMl === undefined || rightMl === undefined ? leftMl ?? rightMl : addVolumes(leftMl, rightMl, local.units)
      return some(amount(all, local), lasted(one, now))
    }
    case 'solids':
      return some(one.d.foods)
    case 'diaper': {
      const { what = 'unknown', size = '', colour, rash } = one.d
      return some(what === 'unknown' && 'not marked wet or dirty', muchWords[size], colour === 'grey' ? 'gray' : colour !== 'unknown' && colour, rash && 'rash or red skin')
    }
    case 'medicine': {
      const reason = one.d.reason?.trim()
      return some(amountOf(one), reason && `for ${lower(reason)}`)
    }
    case 'temperature': {
      const { value, unit: scale, how = 'unknown' } = one.d
      if (value === undefined) return ''
      if (!scale) return some(`${value.toFixed(1)}°`, heads[how]) // Nobody noted which degrees.
      const shown = showTemperature({ value, unit: scale }, local.units)
      const typed = `${value.toFixed(1)} °${scale}`
      return some(shown.typed ? typed : `${typed} (about ${shown.text} ${shown.unit})`, heads[how])
    }
    case 'growth':
      return some(
        one.d.grams !== undefined && weight(one.d.grams, local), one.d.lengthMm !== undefined && lengthWords(one.d.lengthMm, local),
        one.d.headMm !== undefined && `head ${lengthWords(one.d.headMm, local)}`,
      )
    case 'visit':
      return some(one.d.with)
    case 'custom':
      return some(one.d.value !== undefined && `${one.d.value} ${unit}`, lasted(one, now))
    default:
      return lasted(one, now)
  }
}
