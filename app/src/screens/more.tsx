// Everything else there is to log, and the doors to the other places
import type { Kind, NewEntry } from '../core/index.ts'
import { baby, expecting, items, night, off, roomNow, setNight } from '../state.ts'
import { Icon, type IconName } from '../ui/icons.tsx'
import { shut, swap } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { other } from './today/acts.ts'

interface Thing {
  kind: Kind // As Settings can switch it off
  name: string
  icon: IconName
  sheet?: string // Without one, a tap logs it at once.
  entry?: NewEntry
}
const things: readonly Thing[] = [
  { kind: 'pump', name: 'Pump', icon: 'pump', entry: { kind: 'pump', running: true, d: {} } },
  { kind: 'solids', name: 'Solids', icon: 'solids', sheet: 'solids' },
  { kind: 'medicine', name: 'Medicine', icon: 'medicine', sheet: 'medicine' },
  { kind: 'temperature', name: 'Temperature', icon: 'temperature', sheet: 'temperature' },
  { kind: 'bath', name: 'Bath', icon: 'bath', entry: { kind: 'bath', d: {} } },
  { kind: 'tummy', name: 'Tummy time', icon: 'tummy', entry: { kind: 'tummy', d: {} } },
  { kind: 'note', name: 'Note', icon: 'note', sheet: 'note' },
  { kind: 'photo', name: 'Photo', icon: 'photo', sheet: 'photo' },
  { kind: 'heart', name: 'Heart', icon: 'heart', sheet: 'heart' },
]

const words = (corner: { bold?: string; rest: string } | undefined) => corner && [corner.bold, corner.rest].filter(Boolean).join(' ')

export function More() {
  const doors = [
    { name: 'Room', small: words(roomNow.value), sheet: 'room' },
    { name: 'Us', small: words(baby.value), sheet: 'us' },
    { name: 'For the doctor', small: 'The last two weeks on one page', sheet: 'doctor' },
    { name: 'Settings', small: 'Looks, family, lights', sheet: 'settings' },
  ]
  const shown = things.filter((one) => !off.value.has(one.kind) && !(expecting.value && one.kind !== 'note' && one.kind !== 'photo'))
  const own = expecting.value || off.value.has('custom') ? [] : items.value
  return (
    <Sheet
      title="Something else"
      tools={(
        <button class="shut" aria-label={night.value ? 'Leave night colors' : 'Night colors'} onClick={() => { setNight(!night.value); shut() }}>
          <Icon name={night.value ? 'sun' : 'moon'} />
        </button>
      )}
    >
      <div class="kinds">
        {shown.map(({ kind, name, icon, sheet, entry }) => (
          <button key={kind} onClick={() => (sheet ? swap(sheet) : (void other(entry!), shut()))}><Icon name={icon} size={26} />{name}</button>
        ))}
        {own.map(({ id, name, unit, timed }) => (
          <button key={id} onClick={() => (unit ? swap(`custom/${id}`) : (void other({ kind: 'custom', d: { what: id }, ...(timed ? { running: true } : {}) }), shut()))}><Icon name="own" size={26} />{name}</button>
        ))}
      </div>
      {!expecting.value && <button class="wide earlier" onClick={() => swap('past')}><Icon name="past" size={22} />Add an earlier feed or sleep</button>}
      <div class="doors" role="group" aria-label="More places">
        {doors.map(({ name, small, sheet }) => (
          <button key={name} onClick={() => swap(sheet)}><b>{name}</b> {small && <small>{small}</small>}</button>
        ))}
      </div>
      <button class="quiet" onClick={() => swap('hard')}>This is hard right now</button>
    </Sheet>
  )
}
