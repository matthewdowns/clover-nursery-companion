// The pages of this family's Book
import { computed, signal } from '@preact/signals'
import { childOf, type Entry } from '../../core/index.ts'
import { nameInView, several } from '../../children.ts'
import { child, children, clover, entries, items, now, people } from '../../state.ts'
import { gladly } from '../../words/book.ts'
import { dayNumber, today } from '../days/model.ts'
import { firstTastes, isEmpty, kept, keptFor, monthsBy, pageOf, photosOn, startOf, type Inside, type Month } from './pages.ts'
import type { Stretch } from './stretch.ts'

export const whose = computed(() => (several.value ? nameInView.value : '')) // Only where there's more than one Book
export const months = computed(() => (child.value?.born ? monthsBy(child.value.born, today.value) : [])) // Newest first
export const before = computed((): Month => ({ n: 0, from: -Infinity, to: months.value.at(-1)?.from ?? Infinity, over: months.value.length > 0 }))
export const monthAt = (n: number) => (n ? months.value.find((one) => one.n === n) : before.value)
export const firstYear = computed(() => ({ from: months.value.at(-1)?.from ?? 0, to: child.value?.born ? startOf(child.value.born, 13) : 0 }))

// The names that a child had before. Only Clover knows them. It's asked once a letter has a name that nobody has now.
const former = signal<{ id: string; names: readonly string[] }>()
export async function loadKept() {
  await clover.loadKinds(...kept)
  const { id = '' } = child.value ?? {}
  const named = [...children.value, ...people.value].map((one) => one.name)
  if (former.value?.id === id || !entries.value.some((one) => one.kind === 'letter' && one.d.to && !named.includes(one.d.to))) return
  try {
    const { versions } = await clover.api.history(id)
    former.value = { id, names: versions.flatMap((one) => (one.kind === 'child' ? childOf(one).name : [])) }
  } catch {
    // Those letters are there the next time.
  }
}

const number = computed(() => child.value?.number ?? 1)
const mine = computed(() => {
  const { id, name = '' } = child.value ?? {}
  const names = [name, ...(former.value && former.value.id === id ? former.value.names : [])]
  return keptFor(entries.value, { number: number.value, names, parents: people.value.map((one) => one.name) })
})
export const insideOf = (month: Month): Inside => pageOf(month, mine.value, { now: now.value, dayNumber })
// Until something was put in it, the Book says what comes into it.
export const isNew = computed(() => [before.value, ...months.value].every((one) => isEmpty(insideOf(one))))
export const keptOn = (n: number) => mine.value.find((one): one is Entry<'pressed'> => one.kind === 'pressed' && dayNumber(one.at) === n)

export const isHere = (one: Entry<'photo'>) => !!clover.photos.names.value?.has(one.d.file!)
export const chosenPhotos = (inside: Inside) => photosOn(inside, isHere)

// What a month's page counts: baths, the joyful things that the family keeps track of, and first tastes. Never feeds, sleep or diapers.
const tasted = computed(() => firstTastes(entries.value, number.value, dayNumber))
export function gladOf(month: Month, stretch: Stretch | undefined): string {
  if (!stretch) return ''
  const own = items.value.flatMap(({ id, name }) => (stretch.glad[id] ? [{ name, n: stretch.glad[id] }] : []))
  const foods = tasted.value.filter((one) => one.day >= month.from && one.day < month.to).map((one) => one.name)
  return gladly({ baths: stretch.glad.bath ?? 0, own, foods }, month.n)
}
