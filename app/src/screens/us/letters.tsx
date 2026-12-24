// Every letter there is: the ones that wait are folded in their writers' flowers, the ones that were read are open.
import { useEffect } from 'preact/hooks'
import { lettersOf } from '../../day/letters.ts'
import { clover, entries, local, me, now, personAt } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { open, swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { letter as say, letterRow } from '../../words/us.ts'
import { Blossom } from './flowers.tsx'
import { begun } from './letter.tsx'
import { writerOf } from './who.ts'

const arrow = <Icon name="later" size={18} width={2.2} />

export function Letters() {
  useEffect(() => void clover.loadKinds('letter'), [])
  const you = personAt(me.value)
  const { folded, read } = lettersOf(entries.value, you, now.value)
  const list = [...folded.map((one) => ({ one, closed: true })), ...read.map((one) => ({ one, closed: false }))]
  const draft = begun()
  return (
    <Sheet title={say.all} kind="letters" foot={!draft && <button class="wide chief" onClick={() => swap('letter')}>{say.write}</button>}>
      {list.length === 0 && !draft && <p class="aside">{say.none}</p>}
      <ul class="signed">
        {draft && <li><button onClick={() => swap('letter')}>{you && <Blossom of={you} closed />}<span><b>{say.forName(draft.to ?? '')}</b><small>{say.goOn[1]}</small></span>{arrow}</button></li>}
        {list.map(({ one, closed }) => {
          const who = writerOf(one)
          const { big, small } = letterRow(one, closed, who?.name ?? '', now.value, local.value)
          return (
            <li key={one.id}>
              <button onClick={() => open(`letter/${one.id}`)}>{who && <Blossom of={who} closed={closed} />}<span><b>{big}</b><small>{small}</small></span>{arrow}</button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
