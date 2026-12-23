import type { Kind } from '../core/index.ts'

export const more = {
  title: 'Something else', earlier: 'Add something earlier', places: 'More places', hard: 'This is hard right now', night: 'Night colors', leaveNight: 'Leave night colors',
  feed: 'Feed', wet: 'Wet diaper', dirty: 'Dirty diaper', asleep: 'Asleep now',
} as const

// Kept by Clover as one of the family's own kinds, so the family can rename it.
export const crying = 'Crying'

export const thingNames = {
  pump: 'Pump', solids: 'Solids', medicine: 'Medicine', temperature: 'Temperature', bath: 'Bath', tummy: 'Tummy time', note: 'Note', photo: 'Photo', heart: 'Heart',
} as const satisfies Partial<Record<Kind, string>>

export const doorWords = {
  room: { name: 'Room', small: '' },
  us: { name: 'Us', small: '' },
  doctor: { name: 'For the doctor', small: 'All on one page' },
  settings: { name: 'Settings', small: 'Looks, family, phones' },
} as const
