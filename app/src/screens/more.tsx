// Everything else there is to log, and the doors to the other places
import type { NewEntry } from '../core/index.ts'
import { baby, bare, cries, expecting, items, night, off, roomNow } from '../state.ts'
import { Icon, type IconName } from '../ui/icons.tsx'
import { turnNight } from '../ui/looks.ts'
import { shut, swap } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { crying, doorWords, more, thingNames } from '../words/more.ts'
import { cry, other } from './today/acts.ts'

interface Thing {
  kind: keyof typeof thingNames // As Settings can switch it off
  icon: IconName
  tone: 'fed' | 'slept' | 'changed' | 'written' // Whose color it has, where a look gives it one
  sheet?: string // Without one, a tap logs it at once.
  entry?: NewEntry
}
export const things: readonly Thing[] = [
  { kind: 'pump', icon: 'pump', tone: 'fed', entry: { kind: 'pump', running: true, d: {} } },
  { kind: 'solids', icon: 'solids', tone: 'fed', sheet: 'solids' },
  { kind: 'medicine', icon: 'medicine', tone: 'changed', sheet: 'medicine' },
  { kind: 'temperature', icon: 'temperature', tone: 'changed', sheet: 'temperature' },
  { kind: 'bath', icon: 'bath', tone: 'changed', entry: { kind: 'bath', d: {} } },
  { kind: 'tummy', icon: 'tummy', tone: 'slept', entry: { kind: 'tummy', d: {} } },
  { kind: 'note', icon: 'note', tone: 'written', sheet: 'note' },
  { kind: 'photo', icon: 'photo', tone: 'written', sheet: 'photo' },
  { kind: 'heart', icon: 'heart', tone: 'written', sheet: 'heart' },
]

const words = (corner: { bold?: string; rest: string } | undefined) => corner && [corner.bold, corner.rest].filter(Boolean).join(' ')

export function More() {
  const doors = [
    ...(bare.value ? [] : [{ sheet: 'room', ...doorWords.room, small: words(roomNow.value) }]),
    { sheet: 'us', ...doorWords.us, small: words(baby.value) },
    { sheet: 'doctor', ...doorWords.doctor },
    { sheet: 'settings', ...doorWords.settings },
  ]
  const shown = things.filter((one) => !off.value.has(one.kind) && !(expecting.value && one.kind !== 'note' && one.kind !== 'photo'))
  const owns = !expecting.value && !off.value.has('custom')
  const own = owns ? items.value.filter((one) => one.symbol !== 'crying') : []
  return (
    <Sheet
      title={more.title}
      tools={(
        <button class="shut" aria-label={night.value ? more.leaveNight : more.night} onClick={() => turnNight(!night.value, shut)}>
          <Icon name={night.value ? 'sun' : 'moon'} />
        </button>
      )}
    >
      <div class="kinds">
        {shown.map(({ kind, icon, tone, sheet, entry }) => (
          <button key={kind} class={tone} onClick={() => (sheet ? swap(sheet) : (void other(entry!), shut()))}><Icon name={icon} size={26} />{thingNames[kind]}</button>
        ))}
        {!expecting.value && cries.value && <button class="slept" onClick={() => { void cry(); shut() }}><Icon name="cry" size={26} />{items.value.find((one) => one.symbol === 'crying')?.name ?? crying}</button>}
        {own.map(({ id, name, unit, timed }) => (
          <button key={id} class="slept" onClick={() => (unit ? swap(`custom/${id}`) : (void other({ kind: 'custom', d: { what: id }, ...(timed ? { running: true } : {}) }), shut()))}><Icon name="own" size={26} />{name}</button>
        ))}
      </div>
      <div class="also">
        {!expecting.value && <button onClick={() => swap('past')}><Icon name="past" size={24} />{more.earlier}</button>}
        <button onClick={() => swap('hard')}><Icon name="help" size={24} />{more.hard}</button>
      </div>
      <div class="doors" role="group" aria-label={more.places}>
        {doors.map(({ name, small, sheet }) => (
          <button key={name} onClick={() => swap(sheet)}><b>{name}</b> {small && <small>{small}</small>}</button>
        ))}
      </div>
    </Sheet>
  )
}
