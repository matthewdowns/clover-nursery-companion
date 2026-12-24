// More than one child: whose something is, and who stands where. With one child, none of this shows anywhere.
import { computed, effect, signal, untracked } from '@preact/signals'
import { childrenOf, isFeed, membersOf, type Child, type Entry, type Kind, type NewEntry, type Outcome } from './core/index.ts'
import { alike, isOpen, sideBeside, youngest } from './day/children.ts'
import { during, isFamilys, nextSide, ofUsAll } from './day/log.ts'
import { canChange, child, children, clover, entries, expecting, log, logFor, lookAt, may, now, recall, said, tiles } from './state.ts'
import { columns } from './ui/columns.ts'
import { place } from './ui/route.ts'
import { height, textSize } from './ui/size.ts'
import { nameFor, together } from './words/children.ts'

export const several = computed(() => children.value.length > 1)
export const numberInView = computed(() => child.value?.number || 1) // Before Clover has numbered the first one, that's 1 too.

// Their name, or "Baby 2". Nobody has to be named when there's only one.
export const nameOfChild = (number: number) => nameFor(children.value.find((one) => one.number === number) ?? { name: '', number })
export const onlyName = computed(() => (several.value ? '' : child.value?.name ?? ''))
export const nameInView = computed(() => (several.value ? nameOfChild(numberInView.value) : child.value?.name ?? ''))

export const names = computed(() => (several.value ? together(children.value.map((one) => nameFor(one))) : child.value?.name ?? ''))

// Whose an entry is, where the entries of more than one child stand together
export const whose = (one: Entry) => (several.value && !isFamilys(one) ? together(childrenOf(one).map(nameOfChild)) : '')

// How the family tells them apart, as long as somebody could take one for the other
export const markOf = (number: number) => {
  const one = children.value.find((two) => two.number === number)
  return one && alike(one, children.value) ? one.mark : ''
}

// Whom a page is about: whose entry it is, or whoever is in view
export const childOf = (one?: Entry) => (one && several.value ? children.value.find(({ number }) => childrenOf(one).includes(number)) : undefined) ?? child.value
export const nameWith = (one?: Entry) => (one && several.value && !isFamilys(one) ? nameOfChild(childrenOf(one)[0]!) : nameInView.value)
export const logWith = (one?: Entry) => (one && several.value && !isFamilys(one) ? logFor(childrenOf(one)[0]!) : log.value)

// Everyone in their first year. A family that has only an older child, or is waiting, gets that one.
export const babies = computed(() => {
  const small = children.value.filter(({ born }) => born && now.value - Date.parse(born) / 1000 < 366 * 86400)
  return small.length ? small : children.value.slice(0, 1)
})

// Who has buttons of their own on Today, in the order they were born. Clover has to know them first.
export const shelves = said(() => children.value.filter((one) => one.number && isOpen(one, logFor(one.number), now.value)))
// One shelf whose child is in the picture is simply Today, with all its buttons.
export const shelved = computed(() => several.value && (shelves.value.length > 1 || (shelves.value.length === 1 && shelves.value[0]!.number !== numberInView.value)))
// Whoever is in view without one has their buttons somewhere else.
export const unshelved = computed(() => several.value && !shelves.value.some((one) => one.number === numberInView.value))
// The others stand on a line.
export const onLines = computed(() =>
  children.value.filter((one) => one.number !== child.value?.number && !(expecting.value && !one.born) && !shelves.value.some((two) => two.number === one.number)))

// Every way to feed has a button on their shelf, in a row of its own. On a low phone, or with a third child, there's only
// room for the one that's next, and what it just wrote down offers the others. In large text the page scrolls anyway.
const forTwo = { usual: 640, larger: 730, large: 560 }
export const twoRows = computed(() => {
  const lines = onLines.value.length + tiles.value.filter((kind) => ofUsAll.has(kind)).length
  return height.value >= forTwo[textSize.value] + 180 * (shelves.value.length - 2) + 57 * lines
})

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

// Today is about somebody who has a shelf, or about the one they're waiting for. So whoever looked at an older one is back
// as soon as they close that. On a large screen, Today says whose picture it is, with the shelves under it. Helpers have no
// Today, and their page has a switch of its own.
export const comeBackToShelves = () => effect(() => {
  const { tab, over } = place.value
  if (!over.length) forAllOfThem.value = false
  if (!several.value || may.value || tab !== 'today' || over.length || columns.value > 1) return
  const those = shelves.value.length ? shelves.value : children.value.filter((one) => one.number && !one.born)
  if (!those.length || those.some((one) => one.number === numberInView.value)) return
  untracked(() => {
    const kept = recall<number>('clover.child')
    lookAt((those.find((one) => one.number === kept) ?? youngest(those) ?? those[0]!).number, false)
  })
})

// ---- What was written down for the wrong one, or for both ----

// A new entry that's like this one is about the same child.
export const sameChild = (one: Entry) => (several.value && !isFamilys(one) ? { child: childrenOf(one) } : {})

// Both of them had it at once. At the breast each has a side, and what's still going ends for each of them on its own.
const shared = new Set<Kind>(['bottle', 'tube', 'solids', 'diaper', 'sleep', 'bath', 'tummy', 'note', 'custom', 'photo', 'first'])
export const canBeBoth = (one: Entry) => childrenOf(one).length > 1 || isFamilys(one) || (shared.has(one.kind) && !one.running)

// What's logged next can be both's from the start. A page with that choice says so, and once it's closed the choice is over.
export const forAllOfThem = signal(false)
const isForAll = (kind: Kind) => several.value && forAllOfThem.value && shared.has(kind)
export const asChosen = (kind: Kind) => (isForAll(kind) ? { child: children.value.map((one) => one.number) } : {})
export const nameChosen = (kind: Kind) => (isForAll(kind) ? names.value : nameInView.value)

// It was somebody else's all along. Only one feed and one sleep can run for each child, so if theirs is running as well,
// the two trade places.
export async function giveTo(one: Entry, child: number[]): Promise<{ done: Outcome; traded?: boolean }> {
  const { feeds, sleeps } = logFor(child[0]!)
  const theirs = one.running ? during<Entry>(isFeed(one.kind) ? feeds : one.kind === 'sleep' ? sleeps : [], now.value) : undefined
  const trade = !!theirs && theirs.id !== one.id
  if (trade && !canChange(theirs)) return { done: { ok: false, why: 'running', other: theirs } }
  if (trade) await clover.stop(theirs.id)
  const done = await clover.edit(one.id, { child })
  // The photo of a first goes with it.
  if (done.ok && one.kind === 'first') entries.value.forEach((each) => { if (each.kind === 'photo' && each.d.on === one.id) void clover.edit(each.id, { child }) })
  if (trade) {
    await clover.edit(theirs.id, { child: childrenOf(one) })
    await clover.keepGoing(theirs.id)
  }
  if (done.ok && child.length === 1) turnTo(child[0]!)
  return { done, traded: trade }
}

// What was written down for both, by voice or by another app, can end for one of them. The other one's goes on.
export async function endFor(one: Entry, number: number): Promise<Outcome> {
  const others = childrenOf(one).filter((each) => each !== number)
  if (!others.length || others.length === childrenOf(one).length) return clover.stop(one.id)
  const { kind, d, note, assumed } = one
  const goesOn = (at: number) => clover.log({ kind, at, running: true, child: others, d, ...(note ? { note } : {}), ...(assumed ? { assumed } : {}) } as NewEntry)
  if (canChange(one)) {
    await clover.edit(one.id, { child: [number] })
    await goesOn(one.at)
    return clover.stop(one.id)
  }
  // Helpers can't change what a parent started. So it ends, and goes on for the other one from there.
  const done = await clover.stop(one.id)
  if (done.ok) await goesOn(done.receipt.after.end ?? now.value)
  return done
}

// ---- Writing about them ----

export type About = Partial<Pick<Child, 'name' | 'born' | 'bornAt' | 'due' | 'mark'>>

// Someone new. Clover numbers them in the order they were written down, so the one who was born first comes first.
export const addChild = (about: About) => clover.log({ kind: 'child', d: { json: JSON.stringify(about) } })

// Another child who was added by mistake: today, and nothing was written down for them yet.
export const canTakeBack = ({ id, number }: Child) => number > 1 && now.value - (clover.entries.value.get(id)?.entry.loggedAt ?? 0) < 86400 &&
  !entries.value.some((one) => one.child?.includes(number))

// What another app wrote about them stays.
export function changeChild(id: string, about: About) {
  const entry = clover.entries.value.get(id)?.entry
  return clover.edit(id, { d: { json: JSON.stringify({ ...membersOf(entry), ...about }) } })
}
