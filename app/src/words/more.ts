import type { Kind } from '../core/index.ts'
import { lower } from './entries.ts'

export const more = {
  title: 'More', earlier: 'Add past entry', places: 'Pages', hard: 'Parent support', signs: 'When to call the doctor', night: 'Turn on dark\u00a0screen', leaveNight: 'Turn off dark\u00a0screen',
  feed: 'Feed', wet: 'Log wet diaper', dirty: 'Log dirty diaper', asleep: 'Start sleep',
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
  solids: 'Add solids', medicine: 'Add medicine', temperature: 'Add temperature', note: 'Add note', photo: 'Add photo', heart: 'Send a heart',
  growth: 'Add weight and length',
} as const satisfies Partial<Record<Kind, string>>
// Today and More come first and everything else later, so what the family's pages say too stands here.
export const handOff = (to: string) => (to ? `Hand off to ${to}` : 'Hand off')
// A long name would push the button beside it away.
export const heartFor = ([name, ...more]: readonly string[]) => (name && name.length <= 10 && !more.length ? `Send ${name} a heart` : 'Send a heart')
export const ownTap = (name: string, timed: boolean, running: boolean) => (timed ? `${running ? 'End' : 'Start'} ${lower(name)}\u00a0timer` : `Log ${lower(name)}`)
export const ownOpen = (name: string) => `Add ${lower(name)}`

export const doorWords = {
  room: { name: 'Room', small: '' },
  us: { name: 'Family', small: '' },
  doctor: { name: 'For the doctor', small: 'One-page report' },
  settings: { name: 'Settings', small: 'Appearance, phones, backup' },
} as const
