// Clover itself: how it's doing, its Wi-Fi, copies of the log, and starting over. All of it is for parents.
import { useEffect, useRef } from 'preact/hooks'
import { clover, stage } from '../../state.ts'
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

// Clover may be erased while one of these is open, or a parent takes this phone off. Then it's about nothing any longer,
// so it closes, the one on top first, and the page that says so is behind it. A restore that has begun stays.
const apart = () => stage.value === 'OtherClover' || stage.value === 'Join'

const forParents = (all: Sheets): Sheets =>
  Object.fromEntries(Object.entries(all).map(([name, Named]) => [name, ({ id }) => {
    const stays = useRef(apart()) // It was opened there.
    if (name === 'restore' && clover.restorer.state.value) stays.current = true
    const ends = apart() && !stays.current && place.value.over.at(-1) === (id ? `${name}/${id}` : name)
    useEffect(() => { if (ends) shut() }, [ends])
    return clover.state.value.you?.role === 'helper' ? <Telling {...unready('notAllowed')} /> : <Named id={id} />
  }]))
export const dataSheets = forParents({ clover: CloverItself, wifi: Network, data: Data, restore: Restore, startover: StartOver })
