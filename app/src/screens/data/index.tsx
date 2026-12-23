// Clover itself: how it's doing, its Wi-Fi, copies of the log, and starting over. All of it is for parents.
import { useEffect, useRef } from 'preact/hooks'
import { clover } from '../../state.ts'
import { place, shut } from '../../ui/route.ts'
import { unready } from '../../words/data.ts'
import type { Sheets } from '../rest.ts'
import { CloverItself } from './clover.tsx'
import { Data } from './data.tsx'
import { Restore } from './restore.tsx'
import { StartOver } from './startover.tsx'
import { Telling } from './telling.tsx'
import { Network } from './wifi.tsx'

export { OtherClover } from './other.tsx'

// If a parent starts Clover over on another phone, or takes this one off, these are about nothing any longer. They
// close, the one on top first, and the page about it is behind them. A restore that has begun stays, and so does one
// from this phone's own copy.
const forParents = (all: Sheets): Sheets =>
  Object.fromEntries(Object.entries(all).map(([name, Named]) => [name, ({ id }) => {
    const { you, records, access } = clover.state.value
    const stays = useRef(id === 'back')
    if (name === 'restore' && clover.restorer.state.value) stays.current = true
    const ends = (records === 'other' || access === 'removed') && !stays.current && place.value.over.at(-1) === (id ? `${name}/${id}` : name)
    useEffect(() => { if (ends) shut() }, [ends])
    return you?.role === 'helper' ? <Telling {...unready('notAllowed')} /> : <Named id={id} />
  }]))
export const dataSheets = forParents({ clover: CloverItself, wifi: Network, data: Data, restore: Restore, startover: StartOver })
