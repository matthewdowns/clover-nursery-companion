// An open letter, with the flower of whoever wrote it. A heart can go back to it.
import type { Entry } from '../../core/index.ts'
import { children, clover, family, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { when } from '../../words/time.ts'
import { heartFor, letter as say, sentSmall, writtenAt } from '../../words/us.ts'
import { useHeart } from './acts.ts'
import { Blossom } from './flowers.tsx'
import type { Act } from './scene.tsx'
import { others, writerOf } from './who.ts'

export function Reading({ letter, acts }: { letter: Entry<'letter'>; acts: readonly Act[] }) {
  const { d, at } = letter
  const who = writerOf(letter)
  const name = who?.name ?? ''
  const theirs = others.value.some((one) => one.number === who?.number)
  const { sent, lit, send } = useHeart(who && theirs ? [who] : [])
  const child = family.value.paused ? undefined : children.value.find((one) => one.name === d.to)
  return (
    <article>
      <p class="hand">{d.text}</p>
      <footer>
        {who && <Blossom of={who} to={theirs} lit={lit} />}
        <span>{name}<small>{writtenAt(at, child, local.value)}</small>{!theirs && d.openedAt && <small>{say.opened(when(d.openedAt, now.value, local.value))}</small>}</span>
      </footer>
      {theirs && (sent
        ? <p class="aside" role="status">{sentSmall(sent, clover.entries.value.get(sent.id)?.save, name)}</p>
        : <button class="wide" onClick={(e) => void send(e.currentTarget)}><Icon name="heart" size={24} />{heartFor([name])}</button>)}
      {acts.length > 0 && <div class="ending">{acts.map(({ name, go }) => <button key={name} onClick={(e) => go(e.currentTarget)}>{name}</button>)}</div>}
    </article>
  )
}
