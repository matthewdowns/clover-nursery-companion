// One entry, and the sheets for what takes more than a tap
import type { Sheets } from '../rest.ts'
import { CustomSheet, NoteSheet } from './note.tsx'
import { EntrySheet } from './page.tsx'
import { SolidsSheet } from './solids.tsx'

export const entrySheets: Sheets = {
  entry: EntrySheet, solids: SolidsSheet, note: NoteSheet, custom: CustomSheet,
}
