// Somebody to call. It never comes up by itself, and nothing that was logged leads here.
import { family } from '../../state.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { helplines } from '../../words/health.ts'
import { us } from '../../words/us.ts'
import { CallLine } from '../care/told.tsx'

export const Helplines = () => (
  <Sheet title={us.help} kind="care helplines">
    <div class="calls">{helplines(family.value.country).map((one) => <CallLine key={one.name} {...one} />)}</div>
  </Sheet>
)
