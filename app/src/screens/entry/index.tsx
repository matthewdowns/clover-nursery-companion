// One entry, and the kinds that need a form
import type { Sheets } from '../rest.ts'
import { Soon } from '../soon.tsx'


export const entrySheets: Sheets = {
  entry: () => <Soon title="entry" />,
  past: () => <Soon title="past" />,
  solids: () => <Soon title="solids" />,
  note: () => <Soon title="note" />,
  custom: () => <Soon title="custom" />,
}
