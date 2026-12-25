// Every letter there is: a draft first, then the ones that wait, then the ones that were read
import { useEffect } from 'preact/hooks'
import { lettersOf } from '../../day/letters.ts'
import { clover, entries, local, me, now, personAt } from '../../state.ts'
import { Card, Main, Row } from '../../ui/kit.tsx'
import { open, place } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { letter as say, letterRow } from '../../words/us.ts'
import { begun } from './letter.tsx'
import { writerOf } from './who.ts'

export function Letters() {
  useEffect(() => void clover.loadKinds('letter'), [])
  const { folded, read } = lettersOf(entries.value, personAt(me.value), now.value)
  const list = [...folded.map((one) => ({ one, closed: true })), ...read.map((one) => ({ one, closed: false }))]
  const draft = place.value && begun()
  return (
    <Sheet page title={say.all} kind="us" foot={!draft && <Main onClick={() => open('letter')}>{say.write}</Main>}>
      {list.length || draft ? (
        <Card>
          {draft && <Row name={say.forName(draft.to ?? '')} note={say.goOn[1]} act={say.goOn[0]} onClick={() => open('letter')} />}
          {list.map(({ one, closed }) => {
            const { big, small } = letterRow(one, closed, writerOf(one)?.name ?? '', now.value, local.value)
            return <Row key={one.id} name={<span class="begins">{big}</span>} note={small} onClick={() => open(`letter/${one.id}`)} />
          })}
        </Card>
      ) : <Card><p>{say.none}</p></Card>}
    </Sheet>
  )
}
