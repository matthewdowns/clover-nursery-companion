// The buttons besides the feed. Each says what it means by itself, because nobody has explained it.
import { computed } from '@preact/signals'
import { unshelved } from '../../children.ts'
import type { Kind } from '../../core/index.ts'
import { asleep, items, off } from '../../state.ts'
import { open } from '../../ui/route.ts'
import { helper } from '../../words/helper.ts'
import { thingNames } from '../../words/more.ts'
import { ofBabies, things } from '../things.ts'
import { diaper, fallAsleep, other, wakeUp } from '../today/acts.ts'

export interface Key {
  id: string
  name: string
  before?: string // Only a screen reader says it.
  press: () => void
}
const may = (kind: Kind) => !off.value.has(kind)

export const changes = computed((): Key[] => !may('diaper') ? [] : [
  { id: 'wet', name: helper.wet, press: () => void diaper('wet') }, { id: 'dirty', name: helper.dirty, press: () => void diaper('dirty') },
])

export const naps = computed((): Key[] => !may('sleep') ? [] : [
  asleep.value ? { id: 'awake', name: helper.awake, press: () => void wakeUp() } : { id: 'asleep', name: helper.asleep, press: () => void fallAsleep() },
])

export const others = computed((): Key[] => [
  ...(unshelved.value ? [...changes.value, ...naps.value] : []),
  ...things.filter(({ kind }) => may(kind) && !(unshelved.value && ofBabies.has(kind))).map(({ kind, sheet, entry }) => ({ id: kind, name: thingNames[kind], press: () => (sheet ? open(sheet) : void other(entry!)) })),
  ...(may('custom') ? items.value : []).map(({ id, name, unit, timed }) => ({
    id, name, press: () => (unit ? open(`custom/${id}`) : void other({ kind: 'custom', d: { what: id }, ...(timed ? { running: true } : {}) })),
  })),
])
