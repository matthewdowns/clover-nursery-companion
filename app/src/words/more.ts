import type { Kind } from '../core/index.ts'

export const more = {
  title: 'More', earlier: 'Add past entry', places: 'Pages', hard: 'Parent support', night: 'Night mode', leaveNight: 'Turn off night mode',
  feed: 'Feed', wet: 'Wet diaper', dirty: 'Dirty diaper', asleep: 'Start sleep',
} as const

// Kept by Clover as one of the family's own kinds, so the family can rename it.
export const crying = 'Crying'

export const thingNames = {
  pump: 'Pump', solids: 'Solids', medicine: 'Medicine', temperature: 'Temperature', bath: 'Bath', tummy: 'Tummy time', note: 'Note', photo: 'Photo', heart: 'Heart',
} as const satisfies Partial<Record<Kind, string>>

export const doorWords = {
  room: { name: 'Room', small: '' },
  us: { name: 'Family', small: '' },
  doctor: { name: 'For the doctor', small: 'One-page report' },
  settings: { name: 'Settings', small: 'Look, units, phones' },
} as const
