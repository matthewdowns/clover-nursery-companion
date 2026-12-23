// Where a phone rests that has started Clover over. Some do that in grief and some before they give Clover away, so this
// asks for nothing. For whoever did it to make room, the way back in is here.
import { signal } from '@preact/signals'
import { me, personAt, setEmptied } from '../../state.ts'
import { open, shut } from '../../ui/route.ts'
import { dataWords, startWords } from '../../words/data.ts'
import { letSomeoneIn, letThemIn } from '../../words/join.ts'
import { asking } from '../join/asking.ts'
import { Unlit } from './box.tsx'
import { Command, OnPage } from './telling.tsx'

export const left = signal(false) // To set it up again, so its first question leads back here.

// Another phone may still have everything, and this is the one that's in. Whoever holds it says first who they are, since
// Clover would take the other one for them.
export function LetIn({ chief = false }: { chief?: boolean }) {
  const [one] = asking.value
  return one ? <button class={`wide ${chief ? 'chief' : ''}`} onClick={() => (personAt(me.value) ? open('join') : shut())}>{one.name ? letThemIn(one.name) : letSomeoneIn}</button> : null
}

export function Emptied({ onPut }: { onPut: () => void }) {
  return (
    <OnPage
      say={startWords.done} more={startWords.doneMore}
      foot={<><LetIn chief /><button class="wide" onClick={onPut}>{dataWords.restore}</button><button class="wide" onClick={() => { left.value = true; setEmptied(false) }}>{startWords.again}</button></>}
    >
      <Unlit />
      {!asking.value.length && <p class="commands">{startWords.handOn}<Command words={startWords.command} /></p>}
    </OnPage>
  )
}
