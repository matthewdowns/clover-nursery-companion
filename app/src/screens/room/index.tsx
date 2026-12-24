// The room and the lights
import { useEffect, useLayoutEffect } from 'preact/hooks'
import { flowers } from '../../state.ts'
import { columns } from '../../ui/columns.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import type { Sheets } from '../rest.ts'
import { Air } from './air.tsx'
import { followLights, isHeard } from './lamp.ts'
import { dusk, Lamp, lampTitle, Strip } from './lights.tsx'
import { AirList } from './list.tsx'
import { airless, airSentence } from './reading.ts'

function Lights() {
  useEffect(followLights, [])
  return <div {...dusk()}><Sheet title={lampTitle.value} kind="lights"><Lamp /></Sheet></div>
}

function Room() {
  // On a wide screen it's already there, as a column.
  const beside = columns.value > 2
  useLayoutEffect(() => {
    if (!beside) return
    shut()
    document.querySelector<HTMLElement>('.third [role=slider]')?.focus()
  }, [beside])
  useEffect(followLights, [])
  if (beside) return null
  if (airless.value && flowers.value.length) return <Lights />
  return <Sheet title={airSentence.value.big} kind="room" foot={isHeard.value && <Strip />}>{airless.value ? <p class="always">{airSentence.value.more}</p> : <Air />}</Sheet>
}

export function RoomColumn() {
  useEffect(followLights, [])
  const isLamp = airless.value && isHeard.value
  return (
    <section class="place aired">
      <header><h1>{isLamp ? lampTitle : airSentence.value.big}</h1></header>
      {isLamp && <div class="aircard lights" {...dusk()}><Lamp /></div>}
      {airless.value ? !isLamp && <p class="always">{airSentence.value.more}</p> : <div class="aircard"><Air />{isHeard.value && <Strip />}</div>}
    </section>
  )
}

export const roomSheets: Sheets = { room: Room, lights: Lights, air: AirList }
