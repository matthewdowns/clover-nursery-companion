// More than one child: whose something is, and who stands where. With one child, none of this shows anywhere.
import { computed, effect, untracked } from '@preact/signals'
import { childrenOf, membersOf, type Child, type Entry } from './core/index.ts'
import { alike, isOpen, sideBeside, youngest } from './day/children.ts'
import { isFamilys, nextSide } from './day/log.ts'
import { child, children, clover, logFor, lookAt, now, recall, said } from './state.ts'
import { columns } from './ui/columns.ts'
import { place } from './ui/route.ts'
import { nameFor, together } from './words/children.ts'

export const several = computed(() => children.value.length > 1)
export const numberInView = computed(() => child.value?.number || 1) // Before Clover has numbered the first one, that's 1 too.

// Their name, or "Baby 2". Nobody has to be named when there's only one.
export const nameOfChild = (number: number) => nameFor(children.value.find((one) => one.number === number) ?? { name: '', number })
export const nameInView = computed(() => (several.value ? nameOfChild(numberInView.value) : child.value?.name ?? ''))

export const names = computed(() => (several.value ? together(children.value.map((one) => nameFor(one))) : child.value?.name ?? ''))

// Whose an entry is, where the entries of more than one child stand together
export const whose = (one: Entry) => (several.value && !isFamilys(one) ? together(childrenOf(one).map(nameOfChild)) : '')

// How the family tells them apart, as long as somebody could take one for the other
export const markOf = (number: number) => {
  const one = children.value.find((two) => two.number === number)
  return one && alike(one, children.value) ? one.mark : ''
}

// Everyone in their first year. A family that has only an older child, or is waiting, gets that one.
export const babies = computed(() => {
  const small = children.value.filter(({ born }) => born && now.value - Date.parse(born) / 1000 < 366 * 86400)
  return small.length ? small : children.value.slice(0, 1)
})

// Who has buttons of their own on Today, in the order they were born. Clover has to know them first.
export const shelves = said(() => children.value.filter((one) => one.number && isOpen(one, logFor(one.number), now.value)))
// One shelf whose child is in the picture is simply Today, with all its buttons.
export const shelved = computed(() => several.value && (shelves.value.length > 1 || (shelves.value.length === 1 && shelves.value[0]!.number !== numberInView.value)))
// The others stand on a line.
export const onLines = computed(() => children.value.filter((one) => one.number !== child.value?.number && !shelves.value.some((two) => two.number === one.number)))

// Somebody who looked at the older one's day must not log tonight's feed for them. So that only lasts until the phone is
// put away.
export const turnTo = (number: number) => lookAt(number, !shelves.value.length || shelves.value.some((one) => one.number === number))

export const nextSideFor = (number: number) =>
  sideBeside(children.value.filter((one) => one.number && one.number !== number).map((one) => logFor(one.number)), now.value) ?? nextSide(logFor(number), now.value)

// For a button that says whose it is: the phone turns to them first, so whatever it does is theirs.
export const forThem = (number: number, act: () => unknown) => () => {
  turnTo(number)
  void act()
}

// Today is about somebody who has a shelf. So whoever looked at an older one is back as soon as they close that. On a
// large screen, Today says whose picture it is, with the shelves under it.
export const comeBackToShelves = () => effect(() => {
  const { tab, over } = place.value
  if (tab !== 'today' || over.length || columns.value > 1 || !shelves.value.length || shelves.value.some((one) => one.number === numberInView.value)) return
  untracked(() => {
    const kept = recall<number>('clover.child')
    lookAt((shelves.value.find((one) => one.number === kept) ?? youngest(shelves.value)!).number, false)
  })
})

// ---- Writing about them ----

export type About = Partial<Pick<Child, 'name' | 'born' | 'bornAt' | 'due' | 'mark'>>

// Someone new. Clover numbers them in the order they were written down, so the one who was born first comes first.
export const addChild = (about: About) => clover.log({ kind: 'child', d: { json: JSON.stringify(about) } })

// What another app wrote about them stays.
export function changeChild(id: string, about: About) {
  const entry = clover.entries.value.get(id)?.entry
  return clover.edit(id, { d: { json: JSON.stringify({ ...membersOf(entry), ...about }) } })
}
