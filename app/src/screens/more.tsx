// Everything else there is to log, and the doors to the other places
import { numberInView, several, shelves } from '../children.ts'
import type { Kind, NewEntry } from '../core/index.ts'
import { baby, bare, expecting, items, night, off, roomNow, setNight } from '../state.ts'
import { Icon, type IconName } from '../ui/icons.tsx'
import { shut, swap } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { InView } from '../ui/whose.tsx'
import { doorWords, more, thingNames } from '../words/more.ts'
import { diaper, fallAsleep, other } from './today/acts.ts'

interface Thing {
  kind: keyof typeof thingNames // As Settings can switch it off
  icon: IconName
  sheet?: string // Without one, a tap logs it at once.
  entry?: NewEntry
}
export const things: readonly Thing[] = [
  { kind: 'pump', icon: 'pump', entry: { kind: 'pump', running: true, d: {} } },
  { kind: 'solids', icon: 'solids', sheet: 'solids' },
  { kind: 'medicine', icon: 'medicine', sheet: 'medicine' },
  { kind: 'temperature', icon: 'temperature', sheet: 'temperature' },
  { kind: 'bath', icon: 'bath', entry: { kind: 'bath', d: {} } },
  { kind: 'tummy', icon: 'tummy', entry: { kind: 'tummy', d: {} } },
  { kind: 'note', icon: 'note', sheet: 'note' },
  { kind: 'photo', icon: 'photo', sheet: 'photo' },
  { kind: 'heart', icon: 'heart', sheet: 'heart' },
]

const ofBabies: ReadonlySet<Kind> = new Set<Kind>(['pump', 'tummy'])
const daily: readonly { kind: Kind; icon: IconName; name: string; act: () => void }[] = [
  { kind: 'bottle', icon: 'bottle', name: more.feed, act: () => swap('feed') },
  { kind: 'diaper', icon: 'drop', name: more.wet, act: () => { void diaper('wet'); shut() } },
  { kind: 'diaper', icon: 'drop', name: more.dirty, act: () => { void diaper('dirty'); shut() } },
  { kind: 'sleep', icon: 'moon', name: more.asleep, act: () => { void fallAsleep(); shut() } },
]

const words = (corner: { bold?: string; rest: string } | undefined) => corner && [corner.bold, corner.rest].filter(Boolean).join(' ')

export function More() {
  const doors = [
    ...(bare.value ? [] : [{ sheet: 'room', ...doorWords.room, small: words(roomNow.value) }]),
    { sheet: 'us', ...doorWords.us, small: words(baby.value) },
    { sheet: 'doctor', ...doorWords.doctor },
    { sheet: 'settings', ...doorWords.settings },
  ]
  // Somebody without a shelf on Today has everything here. It opens with the first of these.
  const older = several.value && !shelves.value.some((one) => one.number === numberInView.value)
  const shown = things.filter((one) => !off.value.has(one.kind) && !(expecting.value && one.kind !== 'note' && one.kind !== 'photo') && !(older && ofBabies.has(one.kind)))
  const own = expecting.value || off.value.has('custom') ? [] : items.value
  return (
    <Sheet
      title={more.title}
      tools={(
        <button class="shut" aria-label={night.value ? more.leaveNight : more.night} onClick={() => { setNight(!night.value); shut() }}>
          <Icon name={night.value ? 'sun' : 'moon'} />
        </button>
      )}
    >
      <InView />
      <div class="kinds">
        {shown.map(({ kind, icon, sheet, entry }) => (
          <button key={kind} onClick={() => (sheet ? swap(sheet) : (void other(entry!), shut()))}><Icon name={icon} size={26} />{thingNames[kind]}</button>
        ))}
        {older && daily.map(({ kind, icon, name, act }) => !off.value.has(kind) && <button key={name} onClick={act}><Icon name={icon} size={26} />{name}</button>)}
        {own.map(({ id, name, unit, timed }) => (
          <button key={id} onClick={() => (unit ? swap(`custom/${id}`) : (void other({ kind: 'custom', d: { what: id }, ...(timed ? { running: true } : {}) }), shut()))}><Icon name="own" size={26} />{name}</button>
        ))}
      </div>
      {!expecting.value && <button class="wide earlier" onClick={() => swap('past')}><Icon name="past" size={22} />{more.earlier}</button>}
      <div class="doors" role="group" aria-label={more.places}>
        {doors.map(({ name, small, sheet }) => (
          <button key={name} onClick={() => swap(sheet)}><b>{name}</b> {small && <small>{small}</small>}</button>
        ))}
      </div>
      <button class="quiet" onClick={() => swap('hard')}>{more.hard}</button>
    </Sheet>
  )
}
