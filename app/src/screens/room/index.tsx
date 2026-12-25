// The room and the lights on one page: what the air is like, the lights, and the way to what can be set
import { useEffect, useLayoutEffect } from 'preact/hooks'
import { children, expecting, family, flowers, local, may, now } from '../../state.ts'
import { columns } from '../../ui/columns.ts'
import { Card, Row } from '../../ui/kit.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { feelForWarmth } from '../../words/health.ts'
import { bandSay, betweenSay, measures, measureWords, noReading, notDetected, pageTitle, settingsRow, showDay, waking } from '../../words/room.ts'
import type { Sheets } from '../everyone.ts'
import { ask } from './history.ts'
import { followLights } from './lamp.ts'
import { LampCard, Lights } from './lights.tsx'
import { AirPage } from './list.tsx'
import { airless, airSentence, dayEnds, freshness, heard, pieceOf, reached, whose } from './reading.ts'
import { bands } from './sums.ts'

function AirCard() {
  const minute = Math.floor(now.value / 60)
  useEffect(() => { if (reached.value) void ask('day') }, [reached.value, minute])
  const { big, more, outside } = airSentence.value
  const [first, then] = big.split('\n')
  // What's usual stands in the numbers already. Without any, the sentence says why.
  const says = pieceOf('temperatureC') && first!.startsWith('Room') ? [outside || heard.value?.room?.stuffy ? then : '', more] : [first, more]
  const words = says.filter(Boolean)
  return (
    <Card kind="airis">
      <div class="three">
        {measures.map((one) => {
          const piece = pieceOf(one)
          const fresh = one === 'co2Ppm' && freshness()
          return <p key={one}>{piece ? <b>{piece.n}<small> {piece.unit}</small></b> : <b class="silent">{heard.value?.room?.[one].quality === 'warming' ? waking : noReading}</b>} <span>{measureWords[one]}{fresh && `, ${fresh}`}</span></p>
        })}
      </div>
      <div class="says">
        {words.length > 0 && <p><b>{words[0]}</b>{words[1] && <>. {words[1]}</>}</p>}
        {outside && <p>{bandSay('temperatureC', bands(family.value.room).temperatureC, local.value, whose.value)}</p>}
        {dayEnds.value && <p>{betweenSay(dayEnds.value, local.value)}</p>}
      </div>
      <Row name={showDay} onClick={() => open('air')} />
    </Card>
  )
}

function Body() {
  useEffect(followLights, [])
  const none = airless.value && !flowers.value.length
  return (
    <>
      {none ? <Card><p><b>{airSentence.value.big}</b></p><p>{airSentence.value.more}</p></Card> : !airless.value && <AirCard />}
      {!expecting.value && !airless.value && <p class="always">{feelForWarmth(children.value.map((one) => one.name)).lead}</p>}
      {flowers.value.length > 0 && <LampCard />}
      {!may.value && <Card><Row name={settingsRow} onClick={() => open('settings/sensor')} /></Card>}
      {!airless.value && <p class="always">{notDetected}</p>}
    </>
  )
}

function Room() {
  // On a wide screen it's already there, as a column.
  const beside = columns.value > 2
  useLayoutEffect(() => {
    if (!beside) return
    shut()
    document.querySelector<HTMLElement>('.third h1')?.focus()
  }, [beside])
  return beside ? null : <Sheet page title={pageTitle} kind="room"><Body /></Sheet>
}

export const RoomColumn = () => (
  <section class="place aired tabpage" aria-label={pageTitle}><div class="scroll"><header><h1 tabIndex={-1}>{pageTitle}</h1></header><Body /></div></section>
)

export const roomSheets: Sheets = { room: Room, air: AirPage }
export { Lights }
