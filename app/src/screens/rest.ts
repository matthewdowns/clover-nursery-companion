// Everything else that a parent may need, also where Clover isn't. See ui/rest.ts
import '../app.tsx' // See everyone.ts
import './everyone.ts'
import { bookSheets } from './book/index.tsx'
import { careSheets } from './care/index.tsx'
import { dataSheets } from './data/index.tsx'
import { daysSheets } from './days/index.tsx'
import { entrySheets } from './entry/index.tsx'
import type { Sheets } from './everyone.ts'
import { joinSheets } from './join/index.tsx'
import { roomSheets } from './room/index.tsx'
import { settingsSheets } from './settings/index.tsx'
import { usSheets } from './us/index.tsx'

export { Book } from './book/index.tsx'
export { Days } from './days/index.tsx'
export { Setup } from './join/index.tsx'
export { RoomColumn } from './room/index.tsx'
export { OtherClover } from './data/index.tsx'

export const sheets: Sheets = { ...entrySheets, ...careSheets, ...bookSheets, ...roomSheets, ...usSheets, ...settingsSheets, ...dataSheets, ...joinSheets, ...daysSheets }
