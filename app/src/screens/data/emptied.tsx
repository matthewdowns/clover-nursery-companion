// Where a phone rests that has started Clover over. Some do that in grief and some before they give Clover away, so this
// asks for nothing. For whoever did it to make room, the way back in is here.
import { useEffect } from 'preact/hooks'
import { clover, setEmptied } from '../../state.ts'
import { dataWords, startWords } from '../../words/data.ts'
import { Unlit } from './box.tsx'
import { Command, OnPage } from './telling.tsx'

export function Emptied({ onPut }: { onPut: () => void }) {
  useEffect(() => void clover.restorer.dismiss(), []) // One that was stopped before was about entries that are gone.
  return (
    <OnPage
      say={startWords.done} more={startWords.doneMore}
      foot={<><button class="wide" onClick={onPut}>{dataWords.restore}</button><button class="wide" onClick={() => setEmptied(false)}>{startWords.again}</button></>}
    >
      <Unlit />
      <p class="commands">{startWords.handOn}<Command words={startWords.command} /></p>
    </OnPage>
  )
}
