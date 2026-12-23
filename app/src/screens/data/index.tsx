// Clover itself: how it's doing, its Wi-Fi, copies of the log, and starting over
import type { Sheets } from '../rest.ts'
import { Soon, SoonPage } from '../soon.tsx'

export const OtherClover = () => <SoonPage title="Another Clover" />

export const dataSheets: Sheets = {
  clover: () => <Soon title="clover" />,
  wifi: () => <Soon title="wifi" />,
  data: () => <Soon title="data" />,
}
