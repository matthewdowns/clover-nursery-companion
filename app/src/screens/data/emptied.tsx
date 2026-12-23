// Where a phone rests that has started Clover over. Some do that in grief and some before they give Clover away, so this
// asks for nothing. For whoever did it to make room, the way back in is here.
import { useEffect } from 'preact/hooks'
import { setEmptied } from '../../state.ts'
import { open } from '../../ui/route.ts'
import { dataWords, startWords } from '../../words/data.ts'
import { Box } from './box.tsx'
import { Said } from './telling.tsx'

export function Emptied() {
  useEffect(() => () => setEmptied(false), []) // Somebody has put entries back, or set it up on another phone.
  return (
    <main class="place telling other-clover">
      <h1><Said say={startWords.done} /></h1>
      <p class="tells">{startWords.doneMore}</p>
      <div class="clover-wall"><Box glow="off" named={false} /></div>
      <p class="commands">{startWords.handOn}<code class="copied">{startWords.command}</code></p>
      <div class="ways-on">
        <button class="wide" onClick={() => open('restore')}>{dataWords.restore}</button>
        <button class="wide" onClick={() => setEmptied(false)}>{startWords.again}</button>
      </div>
    </main>
  )
}
