// What comes right after Today on every phone: the way in, and the sheets that a helper has too. See ui/rest.ts
import type { ComponentType } from 'preact'
import '../app.tsx' // It's here long before this. Named here too, it's in one file with what the parts share, not in one of its own.
import './days/find.ts' // A helper's page and Days look for the same. Named here, it's in this file, and not in one of its own.
import '../ui/strip.tsx' // As a helper's page and Days draw the same strip
import '../ui/opens.tsx' // As a parent’s pages and a helper’s have rows that open
import { Medicine } from './care/medicine.tsx'
import { Signs } from './care/signs.tsx'
import { Temperature } from './care/temperature.tsx'
import { CustomSheet, NoteSheet } from './entry/note.tsx'
import { EntrySheet } from './entry/page.tsx'
import { SolidsSheet } from './entry/solids.tsx'
import { WhenSheet } from './entry/when.tsx'
import { Notes } from './helper/howto.tsx'
import { Lights } from './room/lights.tsx'

// By the first part of the name. The rest of it is the `id`, as in 'entry/00000000000000a1'.
export type Sheets = Record<string, ComponentType<{ id: string }>>

export { Extras } from './entry/parts.tsx'
export { Join } from './join/joining.tsx'

export const sheets: Sheets = {
  entry: EntrySheet, when: WhenSheet, solids: SolidsSheet, note: NoteSheet, custom: CustomSheet,
  medicine: Medicine, temperature: Temperature, signs: Signs, howto: Notes, lights: Lights,
}
