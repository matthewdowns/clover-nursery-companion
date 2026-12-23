// One entry, and the sheets for what takes more than a tap
import type { Sheets } from '../rest.ts'
import { CustomSheet, NoteSheet } from './note.tsx'
import { EntrySheet } from './page.tsx'
import { Past } from './past.tsx'
import { PumpSheet } from './pump.tsx'
import { SolidsSheet } from './solids.tsx'
import { WhenSheet } from './when.tsx'

export const entrySheets: Sheets = {
  entry: EntrySheet, when: WhenSheet, pump: PumpSheet, past: Past, solids: SolidsSheet, note: NoteSheet, custom: CustomSheet,
}
