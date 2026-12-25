// When it was: one field, or two for whatever lasted. The phone's own picker opens in them.
import { useRef, useState } from 'preact/hooks'
import { canRun, type Entry, type EntrySet } from '../../core/index.ts'
import { clover, now } from '../../state.ts'
import { fieldOf, timeIn } from '../../ui/kit.tsx'
import { times } from '../../words/entry.ts'
import { form } from '../../words/log.ts'
import { long } from '../../words/time.ts'
import { sidesFor } from './spells.ts'

export type Wrong = string | undefined

// Whether it may have gone on for a while. For a bottle, only what was in it matters.
const lasts = (one: Entry) => one.end !== undefined || !!one.running || (canRun(one.kind) && one.kind !== 'bottle' && one.kind !== 'tube' && !(one.kind === 'custom' && one.d.value !== undefined))

export function Times({ entry, edit, amiss }: { entry: Entry; edit: (set: EntrySet) => void; amiss: (wrong: Wrong) => void }) {
  const [was] = useState(entry) // As the page found it
  const [two] = useState(() => lasts(entry))
  const [is, type] = useState(() => ({ at: fieldOf(entry.at), end: entry.end === undefined ? '' : fieldOf(entry.end) }))
  const ran = !!was.running
  // The sides as they were before any time was typed. On the way to the right one, a picker passes times that would cut them off.
  const from = useRef(entry)
  const made = useRef<unknown>(undefined)
  if (entry.kind === 'breast' && entry.d.sides !== made.current) from.current = entry
  // The fields know no seconds. A time that's typed keeps those it had, so that what's only moved lasts as long as before.
  const read = (field: string, had: number | undefined) => {
    const at = timeIn(field, had)
    return at === undefined || had === undefined ? at : at + (had % 60)
  }
  const change = (which: 'at' | 'end', words: string) => {
    const next = { ...is, [which]: words }
    type(next)
    const [at, typed] = [read(next.at, was.at), next.end ? read(next.end, was.end) : undefined]
    const end = typed !== undefined && at !== undefined && typed < at && next.end === next.at ? at : typed
    const time = clover.now()
    // What has ended had an end, and an empty field isn't one.
    const wrong = at === undefined || (end === undefined && (next.end || was.end !== undefined)) ? form.noTime : at > time + 60 || (end ?? 0) > time + 60 ? form.future : end !== undefined && end < at ? times.tooEarly : undefined
    amiss(wrong)
    if (wrong || at === undefined) return
    if (!two) return edit({ at })
    if (end === undefined && !ran) return edit({ at, end: null })
    const sides = sidesFor(from.current, at, end ?? Math.max(time, at), end === undefined, now.value)
    made.current = (sides.d as { sides?: unknown } | undefined)?.sides
    edit((end === undefined ? { ...sides, at, end: null, running: true } : { ...sides, at, end, ...(ran ? { running: null } : {}) }) as EntrySet)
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
