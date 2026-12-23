// What the pictures are drawn from, read one stretch at a time and never kept as entries: two years of a log are a lot.
import { signal, type Signal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { child, clover, now, people, shapeOf } from '../../state.ts'
import { dayOf, today } from '../days/model.ts'
import { around, stretchOf, type Days, type Stretch } from './stretch.ts'

export async function read({ from, to }: Days): Promise<Stretch> {
  const days = { from, to: Math.min(to, today.value + 1) }
  const whose = { child: child.value?.number ?? 1, now: now.value, zone: clover.zone.value, dayOf, shapeOf }
  const found = await clover.between(...around(days, whose))
  return { ...stretchOf(found.entries, days, whose), all: found.all }
}

// ---- Keeping them ----

interface Kept {
  found: Signal<Stretch | undefined>
  seen: unknown // The entries as they were when it was read. After any change it's read again.
  words: string
}
const all = new Map<string, Kept>()
let turn: Promise<unknown> = Promise.resolve() // One after the other, so that the one in view doesn't wait for all of them

function look(from: number, to: number) {
  const key = [from, to, child.value?.number, clover.zone.value.offsetAt(0), clover.dayStart.value, people.value.map((one) => one.shape)].join()
  let one = all.get(key)
  if (!one) all.set(key, (one = { found: signal(undefined), seen: undefined, words: '' }))
  return one
}

function refresh(one: Kept, { from, to }: Days, wanted: () => boolean) {
  turn = turn.then(async () => {
    const seen = clover.entries.peek()
    if (one.seen === seen || !wanted()) return
    const found = await read({ from, to })
    one.seen = found.all ? seen : undefined
    const words = JSON.stringify(found)
    if (words !== one.words) one.found.value = found
    one.words = words
  }).catch(() => {})
}

// Each of these stretches as soon as it has been read. Nothing is read until `near`.
export function useStretches(stretches: readonly Days[], near = true): (Stretch | undefined)[] {
  const list = stretches.map((one) => look(one.from, one.to))
  const seen = clover.entries.value
  const live = clover.state.value.link === 'live'
  // Today goes on while someone looks at it.
  const minute = stretches.some((one) => one.to > today.value) ? Math.floor(now.value / 300) : 0
  useEffect(() => {
    let wanted = near
    if (near) list.forEach((one, i) => refresh(one, stretches[i]!, () => wanted))
    return () => { wanted = false }
  }, [...list, seen, near, live, minute])
  return list.map((one) => one.found.value)
}
