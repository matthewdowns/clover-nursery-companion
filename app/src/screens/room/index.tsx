// The room and the lights
import type { Sheets } from '../rest.ts'
import { Soon, SoonPage } from '../soon.tsx'

export const RoomColumn = () => <SoonPage title="Room" />

export const roomSheets: Sheets = {
  room: () => <Soon title="room" />,
}
