// Who logged it and what was changed since, and what to do with the whole of it
import { signal } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import { sameChild, whose } from '../../children.ts'
import { childrenOf, type Entry, type Outcome, type Seen } from '../../core/index.ts'
import { clover, local, may, nameOf, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { swap } from '../../ui/route.ts'
import { changeWords, factWords, foot, versions as says } from '../../words/entry.ts'
import { when } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { again, repeats } from './spells.ts'

export const repeated = signal('') // The entry that Log again now has just made. Its page looks like the first one's.

interface Props {
  entry: Entry
  seen: Seen | undefined // Missing once it's removed
  act: (work: Promise<Outcome>) => Promise<Outcome>
  undo: (() => void) | undefined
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
  const { id, by, loggedAt, editedBy, editedAt, rev } = entry
  const more = async () => {
    const done = await other({ ...again(entry, clover.now()), ...sameChild(entry) })
    if (!done.ok) return
    repeated.value = done.id
    swap(`entry/${done.id}`)
  }
  return (
    <footer class="who">
      <div>
        <button aria-expanded={all} disabled={rev < 2} onClick={() => show(!all)}>
          <span>{foot.logged(nameOf(by), time(loggedAt ?? entry.at))}{here ? <><br />{foot.here}</> : rev > 1 && editedAt && <><br />{foot.changed(nameOf(editedBy), time(editedAt))}</>}</span>
          {rev > 1 && <Icon name="later" size={18} width={2.4} />}
        </button>
        {seen && undo && <button class="undo" onClick={undo}>{foot.undo}</button>}
      </div>
      {all && <History id={id} rev={rev} />}
      <div class="whole">
        {seen && repeats.has(entry.kind) && !entry.running && <button onClick={more}>{foot.another}</button>}
        {seen ? <button onClick={() => void act(clover.remove(id))}>{foot.remove}</button>
          : <button class="wide chief" onClick={() => void act(clover.putBack(id))}>{foot.putBack}</button>}
      </div>
      {!seen && !may.value && <p class="aside">{foot.kept}</p>}
    </footer>
  )
}

// What one version changed about the one before it
function differs(before: Entry, after: Entry): string[] {
  const times = (one: Entry) => JSON.stringify([one.at, one.end, one.kind === 'breast' && one.d.sides])
  const [a, b] = [before.d, after.d] as Record<string, unknown>[]
  const fields = [...new Set([...Object.keys(a!), ...Object.keys(b!)])].filter((one) => one !== 'sides' && JSON.stringify(a![one]) !== JSON.stringify(b![one]))
  return [...(times(before) !== times(after) ? ['when'] : []), ...(before.note !== after.note ? ['note'] : []), ...fields]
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
    if (before.running && !one.running) return says.stopped
    const [time, here] = [now.value, local.value]
    const given = childrenOf(before).join() === childrenOf(one).join() ? [] : [says.for(whose(one))]
    return [...given, ...differs(before, one).map((of) => changeWords(factWords(of, one, time, here), factWords(of, before, time, here)))].join('. ')
  }
  return (
    <ol class="versions" aria-label={foot.history}>
      {versions.map((one, i) => (
        <li key={one.rev}>{words(one, i)}<small>{[nameOf(i ? one.editedBy : one.by), when((i ? one.editedAt : one.loggedAt) ?? one.at, now.value, local.value)].filter(Boolean).join(', ')}</small></li>
      )).reverse()}
    </ol>
  )
}
