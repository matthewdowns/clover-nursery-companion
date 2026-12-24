// Clover itself: how it's doing, its Wi-Fi, copies of the log, and starting over. All of it is for parents.
import { clover } from '../../state.ts'
import { unready } from '../../words/data.ts'
import type { Sheets } from '../everyone.ts'
import { CloverItself } from './clover.tsx'
import { Data } from './data.tsx'
import { Restore } from './restore.tsx'
import { StartOver } from './startover.tsx'
import { Telling } from './telling.tsx'
import { Network } from './wifi.tsx'

export { OtherClover } from './other.tsx'

const forParents = (all: Sheets): Sheets =>
  Object.fromEntries(Object.entries(all).map(([name, Named]) => [
    name, ({ id }) => (clover.state.value.you?.role === 'helper' ? <Telling {...unready('notAllowed')} /> : <Named id={id} />),
  ]))
export const dataSheets = forParents({ clover: CloverItself, wifi: Network, data: Data, restore: Restore, startover: StartOver })
