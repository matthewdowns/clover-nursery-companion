// The pages of this family's Book
import { computed } from '@preact/signals'
import type { Entry } from '../../core/index.ts'
import { child, clover, entries, items, now, people } from '../../state.ts'
import { gladly } from '../../words/book.ts'
import { dayNumber, today } from '../days/model.ts'
import { firstTastes, kept, keptFor, monthsBy, pageOf, photosOn, startOf, type Inside, type Month } from './pages.ts'
import type { Stretch } from './stretch.ts'

export const months = computed(() => (child.value?.born ? monthsBy(child.value.born, today.value) : [])) // Newest first
export const before = computed((): Month => ({ n: 0, from: -Infinity, to: months.value.at(-1)?.from ?? Infinity, over: months.value.length > 0 }))
export const monthAt = (n: number) => (n ? months.value.find((one) => one.n === n) : before.value)
export const firstYear = computed(() => ({ from: months.value.at(-1)?.from ?? 0, to: child.value?.born ? startOf(child.value.born, 13) : 0 }))

export const loadKept = () => clover.loadKinds(...kept)

const number = computed(() => child.value?.number ?? 1)
const mine = computed(() => keptFor(entries.value, number.value))
export const insideOf = (month: Month): Inside => pageOf(month, mine.value, { parents: people.value.map((one) => one.name), now: now.value, dayNumber })
export const keptOn = (n: number) => mine.value.find((one): one is Entry<'pressed'> => one.kind === 'pressed' && dayNumber(one.at) === n)

export const isHere = (one: Entry<'photo'>) => !!clover.photos.names.value?.has(one.d.file!)
export const chosenPhotos = (inside: Inside) => photosOn(inside, isHere)

// What a month's page counts: baths, the joyful things that the family keeps track of, and first tastes. Never feeds, sleep or diapers.
const tasted = computed(() => firstTastes(entries.value, number.value, dayNumber))
export function gladOf(month: Month, stretch: Stretch | undefined): string {
  if (!stretch) return ''
  const own = items.value.flatMap(({ id, name }) => (stretch.glad[id] ? [{ name, n: stretch.glad[id] }] : []))
  const foods = tasted.value.filter((one) => one.day >= month.from && one.day < month.to).map((one) => one.name)
  return gladly({ baths: stretch.glad.bath ?? 0, own, foods })
}
