// Everything else there is to log, and the doors to the other places
import { names, several, unshelved } from '../children.ts'
import type { Kind } from '../core/index.ts'
import { baby, bare, cries, expecting, items, night, off, roomNow } from '../state.ts'
import { Icon, type IconName } from '../ui/icons.tsx'
import { turnNight } from '../ui/looks.ts'
import { shut, swap } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { InView } from '../ui/whose.tsx'
import { crying, doorWords, more, thingNames } from '../words/more.ts'
import { ofBabies, things, type Thing } from './things.ts'
import { cry, diaper, fallAsleep, other } from './today/acts.ts'

const daily: readonly { kind: Kind; icon: IconName; tone: Thing['tone']; name: string; act: () => void }[] = [
  { kind: 'bottle', icon: 'bottle', tone: 'fed', name: more.feed, act: () => swap('feed') },
  { kind: 'diaper', icon: 'drop', tone: 'changed', name: more.wet, act: () => { void diaper('wet'); shut() } },
  { kind: 'diaper', icon: 'drop', tone: 'changed', name: more.dirty, act: () => { void diaper('dirty'); shut() } },
  { kind: 'sleep', icon: 'moon', tone: 'slept', name: more.asleep, act: () => { void fallAsleep(); shut() } },
]

const words = (corner: { bold?: string; rest: string } | undefined) => corner && [corner.bold, corner.rest].filter(Boolean).join(' ')

export function More() {
  const doors = [
    ...(bare.value ? [] : [{ sheet: 'room', ...doorWords.room, small: words(roomNow.value) }]),
    { sheet: 'us', ...doorWords.us, small: several.value ? names.value : words(baby.value) },
    { sheet: 'doctor', ...doorWords.doctor },
    { sheet: 'settings', ...doorWords.settings },
  ]
  const older = unshelved.value // They have everything here. The first thing that's logged gives them a shelf.
  const shown = things.filter((one) => !off.value.has(one.kind) && !(expecting.value && one.kind !== 'note' && one.kind !== 'photo') && !(older && ofBabies.has(one.kind)))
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
      <InView />
      <div class="kinds">
        {shown.map(({ kind, icon, tone, sheet, entry }) => (
          <button key={kind} class={tone} onClick={() => (sheet ? swap(sheet) : (void other(entry!), shut()))}><Icon name={icon} size={26} />{thingNames[kind]}</button>
        ))}
        {older && daily.map(({ kind, icon, tone, name, act }) => !off.value.has(kind) && <button key={name} class={tone} onClick={act}><Icon name={icon} size={26} />{name}</button>)}
        {!expecting.value && !older && cries.value && <button class="slept" onClick={() => { void cry(); shut() }}><Icon name="cry" size={26} />{items.value.find((one) => one.symbol === 'crying')?.name ?? crying}</button>}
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
