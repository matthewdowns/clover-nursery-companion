// When it was: one field, or two for whatever lasted. The phone's own picker opens in them.
import { useState } from 'preact/hooks'
import { canRun, type Entry, type EntrySet } from '../../core/index.ts'
import { clover, now } from '../../state.ts'
import { fieldOf, timeIn } from '../../ui/kit.tsx'
import { times } from '../../words/entry.ts'
import { form } from '../../words/log.ts'
import { long } from '../../words/time.ts'
import { between, setOf, spanOf, tidy } from './spells.ts'

export type Wrong = string | undefined

// Whether it may have gone on for a while. For a bottle, only what was in it matters.
const lasts = (one: Entry) => one.end !== undefined || !!one.running || (canRun(one.kind) && one.kind !== 'bottle' && one.kind !== 'tube' && !(one.kind === 'custom' && one.d.value !== undefined))

export function Times({ entry, edit, amiss }: { entry: Entry; edit: (set: EntrySet) => void; amiss: (wrong: Wrong) => void }) {
  const [two] = useState(() => lasts(entry))
  const [is, type] = useState(() => ({ at: fieldOf(entry.at), end: entry.end === undefined ? '' : fieldOf(entry.end) }))
  const [ran] = useState(!!entry.running)
  const change = (which: 'at' | 'end', words: string) => {
    const next = { ...is, [which]: words }
    type(next)
    // One that wasn't touched keeps its seconds.
    const [at, end] = [which === 'at' ? timeIn(next.at) : next.at === fieldOf(entry.at) ? entry.at : timeIn(next.at), next.end ? timeIn(next.end) : undefined]
    const time = clover.now()
    const wrong = at === undefined || (next.end && end === undefined) ? form.noTime : at > time + 60 || (end ?? 0) > time + 60 ? form.future : end !== undefined && end < at ? times.tooEarly : undefined
    amiss(wrong)
    if (wrong || at === undefined) return
    if (!two) return edit({ at })
    if (end === undefined) return ran ? edit({ ...sidesFor(at, Math.max(time, at), true), at, end: null, running: true }) : edit({ at, end: null })
    edit({ ...sidesFor(at, end, false), at, end, ...(ran ? { running: null } : {}) } as EntrySet)
  }
  // The sides of a feed go along with it.
  const sidesFor = (at: number, end: number, running: boolean): EntrySet => {
    const span = entry.kind === 'breast' && entry.d.sides?.length ? spanOf(entry.end === undefined ? { ...entry, running: true } : entry, now.value) : undefined
    return span ? { d: setOf(tidy(between(span, at, end, running))).d! } : {}
  }
  const field = (which: 'at' | 'end', name: string) => (
    <label class="field"><span>{name}</span><input type="datetime-local" value={is[which]} max={fieldOf(now.value)} onInput={(e) => change(which, e.currentTarget.value)} /></label>
  )
  const { end = entry.running ? now.value : undefined } = entry
  return (
    <div class="fromto">
      {field('at', two ? times.started : times.when)}
      {two && field('end', times.endedAt)}
      {two && <p class="aside" aria-live="off">{entry.running ? times.still(entry) : ''}{entry.running && ', '}{end !== undefined && long(Math.max(0, Math.round((end - entry.at) / 60)))}</p>}
    </div>
  )
}
