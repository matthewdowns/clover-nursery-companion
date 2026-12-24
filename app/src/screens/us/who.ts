// Who's in this family: its parents, and the helpers they let in
import { computed, signal } from '@preact/signals'
import type { Entry, PhoneInList } from '../../core/index.ts'
import { isTheirs } from '../../day/log.ts'
import { clover, keep, me, now, people, personAt, recall } from '../../state.ts'

const said = signal(recall<PhoneInList[] | undefined>('clover.phones'))
const phones = computed(() => said.value ?? [])
export const known = computed(() => !!said.value)
let heardAt = 0

// Only Clover knows whose phone is a helper's.
export async function askWho() {
  try {
    const answer = await clover.api.access()
    heardAt = clover.now()
    said.value = answer.phones
    keep('clover.phones', said.value)
  } catch {
    // Then it's as it was the last time.
  }
}

const has = (person: number, role: PhoneInList['role']) => phones.value.some((one) => one.person === person && one.role === role)
// Whoever has no phone here can't see anything that's sent to them.
export const parents = computed(() => people.value.filter(({ number, helps }) => (known.value ? has(number, 'parent') || number === me.value : !helps)))
// Whom a letter can be for, also while they have no phone here
export const writeTo = computed(() => people.value.flatMap(({ number, helps, name }) => (helps || number === me.value ? [] : name)))
export const others = computed(() => parents.value.filter((one) => one.number !== me.value))

export const writerOf = (one: Entry) => personAt(isTheirs(one, me.value) ? one.by : me.value)

// Who has the app in front of them. An open page speaks to Clover every 15 seconds.
export const isHere = (person: number) => phones.value.some((one) => one.person === person && one.seen !== null && one.seen + now.value - heardAt < 60)
export const helpers = computed(() => phones.value.filter((one) => one.role === 'helper' && !one.ended && !one.waiting))
