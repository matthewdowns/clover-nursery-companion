// Settings, copies, and starting over
import type { Sheets } from '../rest.ts'
import { Soon, SoonPage } from '../soon.tsx'

export const OtherClover = () => <SoonPage title="Another Clover" />

export const settingsSheets: Sheets = {
  settings: () => <Soon title="settings" />,
}
