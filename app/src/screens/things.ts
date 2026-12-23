// What there is to log besides feeds, diapers and sleep. More shows all of it, and Today what the family chose.
import type { Kind, NewEntry } from '../core/index.ts'
import type { IconName } from '../ui/icons.tsx'
import type { thingNames } from '../words/more.ts'

export interface Thing {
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
// With more than one child: what an older one no longer has, and what is nobody's in particular
export const ofBabies: ReadonlySet<Kind> = new Set<Kind>(['pump', 'tummy'])
export const ofUsAll: ReadonlySet<string> = new Set<Kind>(['pump', 'heart'])
