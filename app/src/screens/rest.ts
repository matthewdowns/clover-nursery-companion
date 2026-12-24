// Everything that comes after Today, as one file: see ui/rest.ts
import type { ComponentType } from 'preact'
import '../app.tsx' // It's here long before this. Named here too, it's in one file with what both parts share, not in one of its own.
import { bookSheets } from './book/index.tsx'
import { careSheets } from './care/index.tsx'
import { dataSheets } from './data/index.tsx'
import { daysSheets } from './days/index.tsx'
import { entrySheets } from './entry/index.tsx'
import { joinSheets } from './join/index.tsx'
import { roomSheets } from './room/index.tsx'
import { settingsSheets } from './settings/index.tsx'
import { usSheets } from './us/index.tsx'

// By the first part of the name. The rest of it is the `id`, as in 'entry/00000000000000a1'.
export type Sheets = Record<string, ComponentType<{ id: string }>>

export { Book } from './book/index.tsx'
export { Days } from './days/index.tsx'
export { Helper } from './helper/index.tsx'
export { Join, Setup } from './join/index.tsx'
export { RoomColumn } from './room/index.tsx'
export { OtherClover } from './data/index.tsx'

export const sheets: Sheets = { ...entrySheets, ...careSheets, ...bookSheets, ...roomSheets, ...usSheets, ...settingsSheets, ...dataSheets, ...joinSheets, ...daysSheets }
