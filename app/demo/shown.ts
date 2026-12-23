// How much of an entry Clover shows. Whoever asks for the log gets all of it. `now` cuts it short, and a helper sees
// only what caring for the baby takes.
import { kinds } from '../src/core/kinds.ts'
import type { Entry, Kind } from '../src/core/types.ts'

const bytes = (text: string) => new TextEncoder().encode(text).length
const mostShown = 60

function cut(text: string): string {
  let out = ''
  for (const one of text) {
    if (bytes(out + one) > mostShown) break
    out += one
  }
  return out
}

const stamps = ['loggedAt', 'timeQuality', 'source', 'editedAt', 'editedBy', 'editedPhone', 'removedAt', 'seq']
const without = (entry: Entry, names: readonly string[]) =>
  Object.fromEntries(Object.entries(entry).filter(([name]) => !names.includes(name))) as unknown as Entry

export function shortened(entry: Entry): Entry {
  const { note, d, ...rest } = without(entry, stamps)
  let short = false
  const fit = <T>(value: T) => {
    if (typeof value !== 'string' || bytes(value) <= mostShown) return value
    short = true
    return cut(value)
  }
  const details = Object.fromEntries(Object.entries(d).map(([name, value]) => [name, fit(value)]))
  return { ...rest, ...(note === undefined ? {} : { note: fit(note) }), d: details, ...(short ? { short } : {}) } as Entry
}

// Kinds whose words a helper needs
const told: readonly Kind[] = ['medicine', 'item', 'child', 'person', 'units', 'howTo', 'contacts']

export function forCare(entry: Entry): Entry {
  const { fields } = kinds[entry.kind]
  const seen = Object.entries(entry.d).filter(([name]) => {
    const is = fields[name]?.is
    return is === 'text' ? told.includes(entry.kind) && name !== 'reason' : is !== 'entry' && is !== 'person'
  })
  return { ...without(entry, [...stamps, 'by', 'phone', 'assumed', 'note']), d: Object.fromEntries(seen) } as Entry
}

// Whether a search finds the text, in the note or in anything written in `d`
export function says({ kind, note, d }: Entry, text: string): boolean {
  const lower = (words: unknown) => String(words).replace(/[A-Z]/g, (one) => one.toLowerCase())
  const written = Object.entries(d).filter(([name]) => kinds[kind].fields[name]?.is === 'text').map(([, value]) => value)
  return [note ?? '', ...written].some((one) => lower(one).includes(lower(text)))
}
