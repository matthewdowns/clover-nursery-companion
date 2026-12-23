// A change that isn't on Clover: the other parent changed the same thing, or Clover said no.
import type { Entry, EntrySet, Seen, Waiting } from '../../core/index.ts'
import { clover, local, nameOf, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { apart, factWords, nothing } from '../../words/entry.ts'
import { notSaved, type Remedy } from '../../words/trouble.ts'

const remedies: Partial<Record<Remedy, (n: number) => unknown>> = {
  tryAgain: (n) => clover.tryAgain(n), letGo: (n) => clover.letGo(n), keepMine: (n) => clover.keepMine(n), stopOther: (n) => clover.stopOther(n),
}

const whenFields = ['at', 'end', 'running', 'sides']
// The facts this phone wanted to change
function wished({ change }: Waiting): string[] {
  if (change.op === 'stop' || change.op === 'switch') return ['when']
  if (change.op !== 'edit') return []
  const names = [...Object.keys(change.set).filter((one) => one !== 'd' && one !== 'assumed'), ...Object.keys(change.set.d ?? {})]
  return [...new Set(names.map((one) => (whenFields.includes(one) ? 'when' : one)))]
}
function withMine(theirs: Entry, { change }: Waiting): Entry {
  if (change.op === 'stop') return { ...theirs, end: change.end }
  if (change.op !== 'edit') return theirs
  const { d, ...set } = change.set as EntrySet & { d?: object }
  return { ...theirs, ...set, d: { ...theirs.d, ...d } } as Entry
}

export function Apart({ seen }: { seen: Seen }) {
  const held = seen.held!
  const theirs = held.held?.entry ?? seen.entry
  const by = nameOf(theirs.editedBy ?? theirs.by)
  const say = (one: Entry) => wished(held).map((of) => factWords(of, one, now.value, local.value)).filter(Boolean).join(', ') || nothing
  if (held.held?.why === 'conflict' && wished(held).length) {
    const both = [say(theirs), say(withMine(theirs, held))]
    const size = both.some((one) => one.length > 14) ? 'long' : ''
    return (
      <section class="apart" aria-label={apart.title(by)}>
        <h3>{apart.title(by)}</h3>
        <div>
          <button onClick={() => void clover.letGo(held.n)}><b class={size}>{both[0]}</b><span>{apart.theirs(by)}</span></button>
          <button onClick={() => void clover.keepMine(held.n)}><b class={size}>{both[1]}</b><span>{apart.mine}</span></button>
        </div>
      </section>
    )
  }
  const { words, remedies: ways } = notSaved(held, seen, by)
  return (
    <section class="apart">
      <p><Icon name="warning" size={22} />{words}</p>
      <div>{ways.map(({ act, name }) => <button key={act} onClick={() => void remedies[act]?.(held.n)}><span>{name}</span></button>)}</div>
    </section>
  )
}
