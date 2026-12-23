// Medicine, temperature, growth, and the page for the doctor
import type { Sheets } from '../rest.ts'
import { Soon } from '../soon.tsx'


export const careSheets: Sheets = {
  medicine: () => <Soon title="medicine" />,
  temperature: () => <Soon title="temperature" />,
  growth: () => <Soon title="growth" />,
  doctor: () => <Soon title="doctor" />,
  hard: () => <Soon title="hard" />,
}
