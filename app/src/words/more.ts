import type { Kind } from '../core/index.ts'
import { lower } from './entries.ts'

export const more = {
  title: 'More', earlier: 'Add past entry', places: 'Pages', hard: 'Parent support', night: 'Turn on night\u00a0mode', leaveNight: 'Turn off night\u00a0mode',
  feed: 'Feed', wet: 'Log wet diaper', dirty: 'Log dirty diaper', asleep: 'Start sleep',
} as const

// Kept by Clover as one of the family's own kinds, so the family can rename it.
export const crying = 'Crying'

export const thingNames = {
  pump: 'Pump', solids: 'Solids', medicine: 'Medicine', temperature: 'Temperature', bath: 'Bath', tummy: 'Tummy time', note: 'Note', photo: 'Photo', heart: 'Heart',
} as const satisfies Partial<Record<Kind, string>>

// What a tap does, where it saves at once. The others open the page with their name.
export const tapNames = { pump: 'Start pumping', bath: 'Log bath', tummy: 'Log tummy\u00a0time' } as const satisfies Partial<Record<Kind, string>>
export const endPump = 'End pumping'
export const ownTap = (name: string, timed: boolean, running: boolean) => (timed ? `${running ? 'End' : 'Start'} ${lower(name)}\u00a0timer` : `Log ${lower(name)}`)

export const doorWords = {
  room: { name: 'Room', small: '' },
  us: { name: 'Family', small: '' },
  doctor: { name: 'Doctor report', small: 'One-page summary' },
  settings: { name: 'Settings', small: 'Look, units, phones' },
} as const
