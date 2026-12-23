// Letting a phone in, and setting up
import type { Sheets } from '../rest.ts'
import { Soon, SoonPage } from '../soon.tsx'

export const Join = () => <SoonPage title="Joining" />
export const Setup = () => <SoonPage title="Setting up" />

export const joinSheets: Sheets = {
  join: () => <Soon title="join" />,
  born: () => <Soon title="born" />,
}
