// An open letter, and who wrote it when. A heart can go back to it.
import type { Entry } from '../../core/index.ts'
import { children, clover, family, local, now } from '../../state.ts'
import { Card } from '../../ui/kit.tsx'
import { when } from '../../words/time.ts'
import { heartFor, letter as say, sentSmall, writtenAt } from '../../words/us.ts'
import { useHeart } from './acts.ts'
import { others, writerOf } from './who.ts'

export function Reading({ letter }: { letter: Entry<'letter'> }) {
  const { d, at } = letter
  const who = writerOf(letter)
  const name = who?.name ?? ''
  const theirs = others.value.some((one) => one.number === who?.number)
  const { sent, send } = useHeart(who && theirs ? [who] : [])
  const child = family.value.paused ? undefined : children.value.find((one) => one.name === d.to)
  return (
    <>
      <Card>
        <p class="lines">{d.text}</p>
        <p class="signed"><b>{name}</b> <small>{writtenAt(at, child, local.value)}</small>{!theirs && d.openedAt && <small>{say.opened(when(d.openedAt, now.value, local.value))}</small>}</p>
      </Card>
      {theirs && (sent
        ? <p class="aside" role="status">{sentSmall(sent, clover.entries.value.get(sent.id)?.save, name)}</p>
        : <button class="wide" onClick={() => void send()}>{heartFor([name])}</button>)}
    </>
  )
}
