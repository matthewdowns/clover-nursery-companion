// What there is to log besides feeds, diapers and sleep. Today has the ones that the family chose, and Settings all of them.
import { asChosen, unshelved } from '../children.ts'
import type { Entry, Kind, NewEntry } from '../core/index.ts'
import { canChange, type items, log } from '../state.ts'
import type { IconName } from '../ui/icons.tsx'
import { endNames, openNames, ownOpen, ownTap, tapNames, type thingNames } from '../words/more.ts'
import { other, stop } from './today/acts.ts'

export interface Thing {
  kind: keyof typeof thingNames // As Settings can switch it off
  icon: IconName
  tone: 'fed' | 'slept' | 'changed' | 'written' // Whose color it has, where it has one
  sheet?: string // Without one, a tap logs it at once.
  entry?: NewEntry
}
export const things: readonly Thing[] = [
  { kind: 'pump', icon: 'pump', tone: 'fed', entry: { kind: 'pump', running: true, d: {} } },
  { kind: 'solids', icon: 'solids', tone: 'fed', sheet: 'solids' },
  { kind: 'medicine', icon: 'medicine', tone: 'changed', sheet: 'medicine' },
  { kind: 'temperature', icon: 'temperature', tone: 'changed', sheet: 'temperature' },
  { kind: 'bath', icon: 'bath', tone: 'changed', entry: { kind: 'bath', d: {} } },
  { kind: 'tummy', icon: 'tummy', tone: 'slept', entry: { kind: 'tummy', running: true, d: {} } },
  { kind: 'note', icon: 'note', tone: 'written', sheet: 'note' },
  { kind: 'photo', icon: 'photo', tone: 'written', sheet: 'photo' },
  { kind: 'heart', icon: 'heart', tone: 'written', sheet: 'heart' },
]
// With more than one child, an older one no longer has these.
export const ofBabies: ReadonlySet<Kind> = new Set<Kind>(['pump', 'tummy'])
export const unshelvedOff = (kind: Kind) => unshelved.value && ofBabies.has(kind)

// What a tap on one of them does on a helper's page. One that's running is ended, so that nobody starts it a second time.
export interface Tap {
  name: string
  sheet?: string // Without one, `act` logs it.
  act?: () => void
  ends?: Entry | undefined // It's running, and `act` ends it.
}
// The timer of this kind that runs, if this phone may end it
export const going = (kind: Kind, what?: string) => log.value.others.find((one) => one.running && one.kind === kind && (one.kind !== 'custom' || one.d.what === what) && canChange(one))

export function tapOf({ kind, sheet, entry }: Thing): Tap {
  if (sheet) return { name: openNames[kind as keyof typeof openNames], sheet }
  const [one, name] = [going(kind), kind as keyof typeof tapNames]
  return one ? { name: endNames[name], act: () => void stop(one), ends: one } : { name: tapNames[name], act: () => void other({ ...entry!, ...asChosen(entry!.kind) }) }
}

export function ownTapOf({ id, name, unit, timed }: (typeof items.value)[number]): Tap {
  if (unit) return { name: ownOpen(name), sheet: `custom/${id}` }
  const one = timed ? going('custom', id) : undefined
  return { name: ownTap(name, !!timed, !!one), ends: one, act: () => void (one ? stop(one) : other({ kind: 'custom', d: { what: id }, ...asChosen('custom'), ...(timed ? { running: true } : {}) })) }
}
