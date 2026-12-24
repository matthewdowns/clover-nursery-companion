// Entries from before, and what became of them. What a helper can log has its sheets in everyone.ts.
import type { Sheets } from '../everyone.ts'
import { CatchUp } from './catchup.tsx'
import { Removed } from './gone.tsx'
import { Past } from './past.tsx'
import { PumpSheet } from './pump.tsx'

export const entrySheets: Sheets = {
  pump: PumpSheet, past: Past, catchup: CatchUp, removed: Removed,
}
