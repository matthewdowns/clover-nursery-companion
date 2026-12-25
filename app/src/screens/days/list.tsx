// What was logged on that day, the newest first, in the same rows as on Today
import type { Entry } from '../../core/index.ts'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { EntryRow } from '../today/row.tsx'
import { sentOn } from './day.ts'
import { sentencesOf } from './find.ts'
import { isHere, lit, logOn, stuck } from './model.ts'

export function List({ n }: { n: number }) {
  const { log: { feeds, sleeps, diapers, others: more } } = logOn(n)
  const all: Entry[] = [...feeds, ...sleeps, ...diapers, ...more, ...sentOn(n)].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1))
  // The search can lead here before the rest of the day has come.
  const led = isHere(n) || stuck.value ? lit.value?.id : undefined
  const box = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => {
    const line = led && box.current?.querySelector<HTMLElement>(`[data-id="${led}"]`)
    if (!line) return
    line.scrollIntoView({ block: 'center' })
    requestAnimationFrame(() => line.querySelector('button')?.focus({ preventScroll: true })) // The search has shut by then.
    const timer = setTimeout(() => { lit.value = undefined }, 1600)
    return () => clearTimeout(timer)
  }, [led])
  if (!all.length) return null
  return <ul class="entries" ref={box}>{all.map((one) => <EntryRow key={one.id} one={one} inDay said={sentencesOf(one)} lit={one.id === led} />)}</ul>
}
