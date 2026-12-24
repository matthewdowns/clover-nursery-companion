// The buttons besides the feed. Each says what it means by itself, because nobody has explained it.
import { computed } from '@preact/signals'
import { nameInView, several, unshelved } from '../../children.ts'
import type { Kind } from '../../core/index.ts'
import { asleep, items, off } from '../../state.ts'
import { open } from '../../ui/route.ts'
import { forOne } from '../../words/children.ts'
import { helper } from '../../words/helper.ts'
import { ofBabies, ownTapOf, tapOf, things, type Tap } from '../things.ts'
import { diaper, fallAsleep, wakeUp } from '../today/acts.ts'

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

// With more than one child, each says whom it's for.
const ofNobody: ReadonlySet<string> = new Set<Kind>(['pump', 'note', 'photo', 'heart'])
const keyOf = (id: string, { name, sheet, act }: Tap): Key =>
  ({ id, name: forOne(name, several.value && !ofNobody.has(id) ? nameInView.value : ''), press: () => (sheet ? open(sheet) : act!()) })
// A note to the parents has its button below, after theirs.
export const others = computed((): Key[] => [
  ...(unshelved.value ? [...changes.value, ...naps.value] : []),
  ...things.filter(({ kind }) => kind !== 'note' && may(kind) && !(unshelved.value && ofBabies.has(kind))).map((one) => keyOf(one.kind, tapOf(one))),
  ...(may('custom') ? items.value : []).map((one) => keyOf(one.id, ownTapOf(one))),
])
