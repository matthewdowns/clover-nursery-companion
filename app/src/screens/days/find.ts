// Finds what people wrote. Small and large letters, accents and the order of the words don't matter.
import type { Entry, Kind } from '../../core/index.ts'
import { title } from '../../words/entries.ts'

// One letter in, one letter out, so that a place in the plain words is the same place in the written ones
const plain = (words: string) => Array.from(words, (letter) => letter.normalize('NFD').charAt(0).toLowerCase()).join('')
export const wordsIn = (typed: string) => plain(typed).split(/\s+/).filter(Boolean)

// Nobody looks for all the feeds, only for what was written beside one. Clover may still have older ones than this phone, too.
const everyday = new Set<Kind>(['breast', 'bottle', 'tube', 'sleep', 'diaper', 'pump'])

const there = (all: (string | undefined)[]) => all.filter((words) => !!words) as string[]
// The sentences in an entry
export const sentencesOf = (one: Entry) => there([one.note, one.kind === 'solids' ? one.d.reaction : one.kind === 'visit' ? one.d.said : one.kind === 'heart' || one.kind === 'turn' || one.kind === 'letter' || one.kind === 'photo' ? one.d.text : ''])
// And everything else that someone typed
export function textsOf(one: Entry, itemName = ''): string[] {
  const name = everyday.has(one.kind) || (one.kind === 'note' && !one.d.question) ? '' : title(one, itemName)
  return there([name, one.kind === 'solids' ? one.d.foods : one.kind === 'medicine' ? one.d.reason : one.kind === 'visit' ? one.d.with : one.kind === 'sleep' ? one.d.place : '', ...sentencesOf(one)])
}

// A child's name finds what was written about them, not each of their feeds.
export function matches(one: Entry, words: readonly string[], itemName = '', who = '', whose = ''): boolean {
  if (!words.length) return true
  const all = [...textsOf(one, itemName), everyday.has(one.kind) ? '' : who].map(plain)
  // Whoever looks for the pediatrician finds the doctor.
  const says = (word: string) => all.some((text) => text.includes(word) || (/^pa?edia/.test(word) && text.includes('doctor')))
  const isTheirs = (word: string) => plain(whose).split(' ').some((name) => name.startsWith(word))
  return words.every((word) => says(word) || isTheirs(word)) && (!everyday.has(one.kind) || !!one.note || words.some(says))
}

export interface Part { text: string; hit: boolean }
const long = 150

// A text in parts, with what was looked for apart. Of a long one, it starts shortly before the first of them.
export function marked(text: string, words: readonly string[]): Part[] {
  const [letters, low] = [Array.from(text), plain(text)]
  const hits = letters.map(() => false)
  for (const word of words) for (let i = low.indexOf(word); i >= 0; i = low.indexOf(word, i + 1)) hits.fill(true, i, i + word.length)
  const first = hits.indexOf(true)
  const from = letters.length > long && first > 60 ? low.indexOf(' ', first - 40) + 1 : 0
  const parts: Part[] = from ? [{ text: '\u2026 ', hit: false }] : []
  for (let i = from; i < letters.length; i++) {
    const last = parts.at(-1)
    if (last && last.hit === hits[i]) last.text += letters[i]
    else parts.push({ text: letters[i]!, hit: hits[i]! })
  }
  return parts
}
