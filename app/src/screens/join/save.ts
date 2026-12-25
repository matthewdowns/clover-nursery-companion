// Keeping the answers. Each goes to Clover as it's given.
import { computed, effect, signal } from '@preact/signals'
import { ApiError, membersOf, type FlowerColour, type FlowerName, type Members } from '../../core/index.ts'
import { child, clover, me, people, personAt } from '../../state.ts'
import { amber, lamps } from '../../ui/flowers.tsx'
import { freeFlower, type Pick } from './rules.ts'

// This phone's own person. Until Clover has numbered them, they're one that has no number yet.
export const mine = computed(() => personAt(me.value) ?? people.value.find((one) => !one.number))

const entryOf = (id: string | undefined) => (id ? clover.entries.value.get(id)?.entry : undefined)
export const known = (id: string | undefined) => membersOf(entryOf(id))

function write(kind: 'person' | 'child', id: string | undefined, members: Members, at?: number) {
  const json = JSON.stringify({ ...known(id), ...members })
  return id ? clover.edit(id, { d: { json } }) : clover.log({ kind, d: { json }, ...(at === undefined ? {} : { at }) })
}
export const savePerson = (members: Members, id?: string) => write('person', id, members)
export const saveMe = (members: Members) => savePerson({ ...(known(mine.value?.id).colour ? {} : freeFlower(others())), ...members }, mine.value?.id)
const others = () => people.value.filter((one) => one.id !== mine.value?.id)
// Of two that are written down together, the first one is a second older: that's their order until Clover has numbered them.
export const saveChild = (members: Members, id?: string, at?: number) => write('child', id, members, at)

// Who picked this one already. A flower that somebody has only because of their number can still be taken.
export const ownerOf = ({ colour, shape }: Pick) =>
  people.value.find((one) => one.id !== mine.value?.id && known(one.id).colour && one.colour === colour && one.shape === shape)

// Someone new, by the number that Clover gives them. Throws ApiError if it doesn't in time.
export async function newPerson(name: string, helps?: true): Promise<number> {
  const kept = await clover.log({ kind: 'person', d: { json: JSON.stringify({ name: name.trim(), helps, ...freeFlower(people.value) }) } })
  const number = await new Promise<number>((tell) => {
    const timer = setTimeout(() => end(0), 8000)
    const stop = effect(() => {
      const one = kept.ok && people.value.find(({ id }) => id === kept.id)
      if (!kept.ok || (one && one.number)) queueMicrotask(() => end(one ? one.number : 0))
    })
    const end = (is: number) => {
      clearTimeout(timer)
      stop()
      tell(is)
    }
  })
  if (!number) throw new ApiError('away', 0, '')
  return number
}

// ---- The flowers on the wall ----

export const lit = signal(false) // Clover said that it's showing the colour.
let waiting: ReturnType<typeof setTimeout> | undefined

interface Wish {
  flower?: FlowerName | 'both'
  level?: number // Much dimmer than usual, marigold and peony are the same red on the wall.
  seconds?: number
  after?: number // Milliseconds
  atNight?: boolean // Also in quiet hours. Nobody sleeps beside a Clover that has no baby yet.
}
export function light(colour: FlowerColour | 'amber', { flower = 'left', level = 60, seconds = 10, after = 300, atNight = !child.value?.born }: Wish = {}) {
  clearTimeout(waiting)
  waiting = setTimeout(async () => {
    try {
      const { shown } = await clover.api.cue({ flower, level, seconds, colour: colour === 'amber' ? amber : lamps[colour], atNight })
      lit.value = shown
    } catch (error) {
      lit.value = false
      if (!(error instanceof ApiError)) throw error
    }
  }, after)
}
