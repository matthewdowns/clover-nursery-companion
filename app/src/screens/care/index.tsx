// Medicine, temperature, growth, the page for the doctor, and what to read when it's new or hard
import type { Sheets } from '../rest.ts'
import { Soon } from '../soon.tsx'
import { Medicine } from './medicine.tsx'
import { Temperature } from './temperature.tsx'

export const careSheets: Sheets = {
  medicine: Medicine,
  temperature: Temperature,
  growth: () => <Soon title="growth" />,
  doctor: () => <Soon title="doctor" />,
  hard: () => <Soon title="hard" />,
}
