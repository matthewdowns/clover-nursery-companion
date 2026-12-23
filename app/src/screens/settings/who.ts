// Whose phones are in. Only Clover knows, so the last it said is kept for when it's out of reach.
import { computed, effect } from '@preact/signals'
import type { PhoneInList } from '../../core/index.ts'
import { clover, keep, me, people, recall } from '../../state.ts'
import { access } from '../join/asking.ts'
import { reached } from '../room/reading.ts'

const kept = 'clover.phones'
export const phones = computed(() => access.value?.phones ?? recall<PhoneInList[]>(kept) ?? [])
effect(() => {
  const mine = clover.state.value.access
  // Nothing of a family stays on a phone that's no longer in.
  if (mine === 'removed' || mine === 'notJoined' || mine === 'ended') keep(kept, null)
  else if (access.value) keep(kept, access.value.phones)
})

export const keys = computed(() => phones.value.filter((one) => one.role === 'key'))
export const phonesOf = (person: number) => phones.value.filter((one) => one.person === person && one.role !== 'key')
const isHelper = (number: number) => phonesOf(number).length > 0 && phonesOf(number).every((one) => one.role === 'helper')
const all = computed(() => people.value.filter((one) => one.number > 0).sort((a, b) => a.number - b.number))
const isIn = (number: number) => !phones.value.length || phonesOf(number).length > 0
export const parents = computed(() => all.value.filter((one) => isIn(one.number) && !isHelper(one.number)))
export const helpers = computed(() => all.value.filter((one) => isIn(one.number) && isHelper(one.number)))
export const without = computed(() => all.value.filter((one) => !isIn(one.number))) // Nobody of these has a phone that's in.
export const inHere = computed(() => [...parents.value, ...helpers.value])

// Nobody would be left to let anyone in.
export const isLast = (one: PhoneInList) => one.role === 'parent' && phones.value.filter((is) => is.role === 'parent').length < 2
export const isHere = (number: number) => number === me.value || (reached.value && phonesOf(number).some((one) => one.seen !== null && one.seen < 60))
export const isMine = (one: PhoneInList) => one.phone === clover.state.value.you?.phone
