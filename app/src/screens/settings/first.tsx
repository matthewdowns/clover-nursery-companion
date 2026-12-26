// The first page: a row for each thing, with what's chosen now
import { useEffect } from 'preact/hooks'
import { clover, cries, family, local, now, off, quiet } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { Card, Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { cloverWords, illSay } from '../../words/clover.ts'
import { counts } from '../../words/join.ts'
import { allPhones, colorNames, dataHas, familyHas, itsStatus, lookSay, onlyHere, pages, quietSay, roomAndLights, title, trackSay } from '../../words/settings.ts'
import { us } from '../../words/us.ts'
import { useAsked } from '../data/asked.ts'
import { ills, type Health } from '../data/health.ts'
import { lookWhoAsks } from '../join/asking.ts'
import { UnitChoices } from '../join/place.tsx'
import { share } from './keep.ts'
import { Kept } from './line.tsx'

export function First() {
  useEffect(() => void lookWhoAsks(), [])
  const state = clover.state.value
  const health = useAsked(clover.api.health, 5000).said as Health | undefined
  const all = ills(state, health)
  const itself = all?.[0] ? illSay(all[0], { health, heardAt: state.heardAt, now: now.value, local: local.value }).say : all ? cloverWords.fine : ''
  const { quietStartMinute, quietEndMinute } = quiet.value
  const door = (page: 'look' | 'track' | 'units' | 'color' | 'key') => ({ name: pages[page], onClick: () => open(`settings/${page}`) })
  return (
    <Sheet page title={title} kind="settings">
      <Card title={onlyHere}><Row {...door('look')} note={lookSay(choices.value)} /></Card>
      <Card title={allPhones}>
        <Row {...door('track')} note={trackSay(off.value, cries.value)} />
        <Row {...door('units')} note={counts(clover.units.value)} />
        <Row {...door('color')} note={colorNames[family.value.colour]} />
        <Row name={us.title} note={familyHas} onClick={() => open('us')} />
      </Card>
      <Card title={pages.clover}>
        <Row name={itsStatus} note={itself} onClick={() => open('clover')} />
        <Row name={roomAndLights} note={quietSay(quietStartMinute, quietEndMinute, local.value)} onClick={() => open('settings/room')} />
        <Row name={dataHas} onClick={() => open('data')} />
      </Card>
      <Card><Row {...door('key')} /></Card>
    </Sheet>
  )
}

export const Units = () => (
  <Sheet page title={pages.units} kind="settings">
    <Card><UnitChoices units={clover.units.value} onChange={(is) => void share('units', 'units', { ...is })} /></Card>
    <Kept of="units" />
  </Sheet>
)
