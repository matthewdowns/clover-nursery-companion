// Who logged it and what was changed since, and what to do with the whole of it
import { signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import { sameChild, whose } from '../../children.ts'
import { childrenOf, type Entry, type Outcome, type Receipt, type Seen } from '../../core/index.ts'
import { clover, items, local, may, nameOf, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { swap } from '../../ui/route.ts'
import { anotherWords, changeWords, factWords, foot, times, versions as says } from '../../words/entry.ts'
import { when } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { again, lastTouch, repeats, spanOf } from './spells.ts'

// What Log again now has just made, and of which one. Its page looks like the first one's.
export const copied = signal<{ id: string; of: string; receipt: Receipt } | undefined>(undefined)

interface Props {
  entry: Entry
  seen: Seen | undefined // Missing once it's removed
  act: (work: Promise<Outcome>) => Promise<Outcome>
  undo: { does: string; act: () => void } | undefined
}

export function Foot({ entry, seen, act, undo }: Props) {
  const [all, show] = useState(false)
  // Clover usually answers within a moment, so only a change that takes longer is said to be here.
  const waiting = seen?.save === 'waiting'
  const [here, setHere] = useState(false)
  useEffect(() => {
    if (!waiting) return setHere(false)
    const timer = setTimeout(() => setHere(true), 1200)
    return () => clearTimeout(timer)
  }, [waiting])
  const time = (utc: number) => when(utc, now.value, local.value)
  const changes = entry.rev > 1 && !may.value // Clover shows them to parents.
  const { id, by, loggedAt, editedBy, editedAt, rev } = entry
  const last = lastTouch(entry)
  const more = async () => {
    const done = await other({ ...again(entry, clover.now()), ...sameChild(entry) })
    if (!done.ok) return
    copied.value = { id: done.id, of: id, receipt: done.receipt }
    swap(`entry/${done.id}`)
  }
  const who = <span>{foot.logged(nameOf(by), time(loggedAt ?? entry.at))}<span role="status">{here && <><br />{foot.here}</>}</span>{!here && last && <><br />{(last === 'ended' ? foot.ended : foot.changed)(nameOf(editedBy), time(editedAt!))}</>}</span>
  return (
    <footer class="who">
      <div>
        {/* With its key, Undo stays the same button when the words beside it become one. */}
        {changes ? <button class="logged" aria-expanded={all} onClick={() => show(!all)}>{who}<Icon name="later" size={18} width={2.4} /></button> : <div class="logged">{who}</div>}
        {seen && undo && <button key="undo" class="undo" onClick={undo.act}>{undo.does}</button>}
      </div>
      {all && <History id={id} rev={rev} />}
      {seen && (
        <div class="whole">
          {repeats(entry) && <button onClick={more}>{anotherWords(entry, local.value, entry.kind === 'custom' ? items.value.find((one) => one.id === entry.d.what) : undefined)}</button>}
          <button onClick={() => void act(clover.remove(id))}>{foot.remove}</button>
        </div>
      )}
      {!seen && !may.value && <p class="aside">{foot.kept}</p>}
    </footer>
  )
}

const sidesOf = (one: Entry) => (one.kind === 'breast' && one.d.sides) || []
// What one version changed about the one before it
function differs(before: Entry, after: Entry): string[] {
  const moved = [...(before.at !== after.at ? [after.end === undefined && !after.running ? 'time' : 'start'] : []), ...(before.end !== after.end ? ['end'] : [])]
  const [a, b] = [before.d, after.d] as Record<string, unknown>[]
  const fields = [...new Set([...Object.keys(a!), ...Object.keys(b!)])].filter((one) => one !== 'sides' && JSON.stringify(a![one]) !== JSON.stringify(b![one]))
  return [...moved, ...(!moved.length && JSON.stringify(sidesOf(before)) !== JSON.stringify(sidesOf(after)) ? ['sides'] : []), ...(before.note !== after.note ? ['note'] : []), ...fields]
}

function History({ id, rev }: { id: string; rev: number }) {
  const [versions, setVersions] = useState<Entry[] | null>()
  useEffect(() => {
    clover.api.history(id).then((page) => setVersions(page.versions), () => setVersions(null))
  }, [id, rev])
  if (versions === undefined) return null
  if (versions === null) return <p class="aside">{foot.noHistory}</p>
  const words = (one: Entry, i: number) => {
    const before = versions[i - 1]
    if (!before) return says.logged
    if (one.removed !== before.removed) return one.removed ? says.removed : says.putBack
    if (!!before.running !== !!one.running) return one.running ? says.resumed : says.stopped
    if (before.running && sidesOf(one).length > sidesOf(before).length) return times.changed(sidesOf(one).at(-1)!.side)
    const [time, here] = [now.value, local.value]
    const given = childrenOf(before).join() === childrenOf(one).join() ? [] : [says.for(whose(one))]
    // The same minutes as on the line above. While it ran, they went as far as this change.
    const then = one.editedAt ?? time
    const evened = (it: Entry) => ({ ...it, d: { ...it.d, sides: spanOf(it, then)?.sides } }) as Entry
    const fact = (of: string, it: Entry) => (of === 'sides' ? factWords(of, evened(it), then, here) : factWords(of, it, time, here))
    return [...given, ...differs(before, one).map((of) => changeWords(fact(of, one), fact(of, before), of))].join('. ')
  }
  return (
    <ol class="versions" aria-label={foot.history}>
      {versions.map((one, i) => (
        <li key={one.rev}>{words(one, i)}<small>{[nameOf(i ? one.editedBy : one.by), when((i ? one.editedAt : one.loggedAt) ?? one.at, now.value, local.value)].filter(Boolean).join(', ')}</small></li>
      )).reverse()}
    </ol>
  )
}
