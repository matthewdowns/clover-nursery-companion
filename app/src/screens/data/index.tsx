// Clover itself: how it's doing, its Wi-Fi, copies of the log, and starting over
import type { Sheets } from '../rest.ts'
import { Soon, SoonPage } from '../soon.tsx'
import { CloverItself } from './clover.tsx'
import { Network } from './wifi.tsx'

export const OtherClover = () => <SoonPage title="Another Clover" />

export const dataSheets: Sheets = {
  clover: CloverItself,
  wifi: Network,
  data: () => <Soon title="data" />,
}
