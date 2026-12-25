import type { Kind } from '../core/index.ts'
import { lower, upper } from './entries.ts'

export const more = {
  title: 'More', hard: 'Parent support', signs: 'When to call the doctor',
} as const

// Kept by Clover as one of the family's own kinds, so the family can rename it.
export const crying = 'Crying'

export const thingNames = {
  pump: 'Pump', solids: 'Solids', medicine: 'Medicine', temperature: 'Temperature', bath: 'Bath', tummy: 'Tummy time', note: 'Note', photo: 'Photo', heart: 'Heart', growth: 'Weight and length',
} as const satisfies Partial<Record<Kind, string>>

// What a tap does: it logs, it starts or ends a timer, or it opens a page
export const tapNames = { pump: 'Start pumping', bath: 'Log bath', tummy: 'Start tummy time' } as const satisfies Partial<Record<Kind, string>>
export const endNames = { pump: 'End pumping', bath: 'End bath', tummy: 'End tummy time' } as const satisfies Record<keyof typeof tapNames, string>
export const openNames = {
  solids: 'Add solids', medicine: 'Add medicine', temperature: 'Add body temperature', note: 'Add note', photo: 'Add photo', heart: 'Send a heart',
  growth: 'Add weight and length',
} as const satisfies Partial<Record<Kind, string>>
// Today and More come first and everything else later, so what the family's pages say too stands here.
// Nobody has the baby until somebody says so, and this only asks.
export const handOff = (to: string) => (to ? `Ask ${to} to take\u00a0over` : 'Handoff')
// A long name would push the button beside it away.
export const heartFor = ([name, ...more]: readonly string[]) => (name && name.length <= 10 && !more.length ? `Send ${name} a heart` : 'Send a heart')
export const ownTap = (name: string, timed: boolean, running: boolean) => (timed ? `${running ? 'End' : 'Start'} ${lower(name)}\u00a0timer` : `Log ${lower(name)}`)
export const ownOpen = (name: string) => `Add ${lower(name)}`

// ---- More, row by row ----

const few = (names: readonly string[]) => (names.length > 3 ? [...names.slice(0, 3), 'more'] : names).map((one, i) => (i ? lower(one) : one))
const listed = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '')
const title = (keys: readonly string[]) => upper(listed([...(keys.includes('bath') ? ['bath'] : []), ...(keys.includes('tummy') ? ['tummy time'] : []), 'timers']))
export const rows = {
  signs: 'Fever, breathing, feeding, poop color', hard: 'Take a break, helplines',
  expect: { name: 'What to expect in the first 2 weeks' },
  logFor: (name: string) => (name ? `Log for ${name}` : 'Log'),
  medicine: { name: 'Medicine', small: 'Doses and when they were given' },
  temperature: { name: 'Temperature', small: (whose: string) => (whose ? `${whose} body temperature` : 'Body temperature') },
  growth: { name: 'Growth', small: 'Weight, length and head size' },
  pump: { name: 'Pumping', small: 'Timer and amounts' },
  solids: { name: 'Solids', small: 'Foods and when they were eaten' },
  timers: title, also: (names: readonly string[]) => (names.length ? `Also ${lower(listed(few(names)))}` : undefined),
  doctor: { name: 'Doctor visit', small: 'Questions and a report to bring' },
  notes: { name: 'Notes', small: 'Your notes, pinned ones first' },
  us: 'Family', helper: { name: 'Helper', small: 'A page for a sitter or grandparent' }, helpers: 'Helpers',
  room: { name: 'Room and lights', small: 'Room temperature, humidity and night light' },
  night: { name: 'Night mode', small: 'Black screen with dim text' },
  settings: { name: 'Settings', small: 'Phones, units and backup' },
} as const

export const timers = {
  title, start: 'Start timer', end: 'End', log: 'Log', add: 'Add amount', own: 'Add your own',
  full: (act: string, name: string, whom: string) => `${act}${act.toLowerCase().endsWith(name.toLowerCase()) ? '' : `: ${name}`}${whom && ` for ${whom}`}`, soFar: (time: string) => `${time} so far`, forWhom: (name: string) => `For ${name}`,
  pumping: 'Pumping', pumpingNow: 'Pumping now', since: (time: string) => `Since ${time}`, before: 'Past pumping', pastPumping: 'Log past pumping', noPumping: 'No pumping logged yet',
} as const
