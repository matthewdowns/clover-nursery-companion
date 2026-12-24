// Whose phones are in. Only Clover knows, so the last it said is kept for when it's out of reach.
import { computed, effect, signal } from '@preact/signals'
import type { PhoneInList } from '../../core/index.ts'
import { clover, keep, local, me, now, people, recall } from '../../state.ts'
import { keyWords, seenSay } from '../../words/settings.ts'
import { when } from '../../words/time.ts'
import type { Health } from '../data/health.ts'
import { access } from '../join/asking.ts'
import { reached } from '../room/reading.ts'

const kept = 'clover.phones'
export const phones = computed(() => access.value?.phones ?? recall<PhoneInList[]>(kept) ?? [])

// Clover says a helper's code once. The phone that made it keeps it until somebody used it, or for the week it lasts.
export interface Code { phone: number; code: string; name: string; at: number; ends: number | null }
const madeHere = 'clover.codes'
export const codes = signal(recall<Code[]>(madeHere) ?? [])
export function keepCodes(all: Code[]) {
  codes.value = all
  keep(madeHere, all.length ? all : null)
}
effect(() => {
  const mine = clover.state.value.access
  // Nothing of a family stays on a phone that's no longer in.
  if (mine === 'removed' || mine === 'notJoined' || mine === 'ended') {
    keep(kept, null)
    keepCodes([])
  } else if (access.value) {
    const { phones: all } = access.value
    keep(kept, all)
    keepCodes(codes.peek().filter((one) => one.at + 7 * 86400 > now.peek() && !all.some((is) => is.phone === one.phone && !is.waiting)))
  }
})

export const keys = computed(() => phones.value.filter((one) => one.role === 'key'))
export const [siri, stickers, home] = keyWords.things
export const thingOf = (name: string) => keyWords.things.find((one) => name.includes(one)) // Also when it's called "Siri in the kitchen"
export const inSteps = (name: string) => [siri, stickers].includes(thingOf(name) as typeof siri)
// Keys made since the app was opened, by the phone they stand for. Clover never says one again.
export const fresh = signal<ReadonlyMap<number, string>>(new Map())
export const isBegun = (one: PhoneInList) => one.seen === null && fresh.value.has(one.phone) && inSteps(one.name)

// The one that says best how things are comes first: one that has access, then a code nobody has used, then what's over.
const rank = ({ ended, waiting }: PhoneInList) => (ended ? 2 : waiting ? 1 : 0)
export const phonesOf = (person: number) => phones.value.filter((one) => one.person === person && one.role !== 'key')
  .sort((a, b) => rank(a) - rank(b) || (a.seen ?? Infinity) - (b.seen ?? Infinity))
const isHelper = (number: number) => phonesOf(number).length > 0 && phonesOf(number).every((one) => one.role === 'helper')
const all = computed(() => people.value.filter((one) => one.number > 0).sort((a, b) => a.number - b.number))
const isIn = (number: number) => !phones.value.length || phonesOf(number).length > 0
export const parents = computed(() => all.value.filter((one) => isIn(one.number) && !isHelper(one.number)))
export const helpers = computed(() => all.value.filter((one) => isIn(one.number) && isHelper(one.number)))
export const without = computed(() => all.value.filter((one) => !isIn(one.number))) // Nobody of these has a phone that's in.
export const inHere = computed(() => [...parents.value, ...helpers.value])

// Clover only knows who was here since it last started, so a page asks when that was.
const began = signal<number | undefined>(undefined)
export const askBegan = () => void clover.api.health().then((health) => { began.value = now.peek() - (health as unknown as Health).upSeconds }, () => undefined)
export const seen = (one: PhoneInList) => seenSay(one, began.value && when(began.value, now.value, local.value))

// Nobody would be left to let anyone in.
export const isLast = (one: PhoneInList) => one.role === 'parent' && phones.value.filter((is) => is.role === 'parent').length < 2
export const isHere = (number: number) => number === me.value || (reached.value && phonesOf(number).some((one) => one.seen !== null && one.seen < 60))
export const isMine = (one: PhoneInList) => one.phone === clover.state.value.you?.phone
