// For you: somebody to call. It never comes up by itself, and nothing that was logged leads here.
import { family, me, personAt } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Call } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { helplines } from '../../words/health.ts'
import { help as say, us } from '../../words/us.ts'
import { Said } from './said.tsx'
import { Scene } from './scene.tsx'

export function ForYou() {
  const you = personAt(me.value)
  return (
    <Sheet title={us.help} kind="us heart help">
      <Scene cells={you ? [{ who: you, to: true }] : []} words={<Said lines={{ big: say.big }} />} />
      <div class="hotlines">
        {helplines(family.value.country).map(({ name, number, url, note }) => (number
          ? <Call key={name} name={name} number={number} note={[number, note].filter(Boolean).join('\n')} />
          : <a key={name} class="wide call" href={url} target="_blank" rel="noreferrer"><Icon name="call" size={22} /><span>{name}<small>{note}</small></span></a>))}
      </div>
    </Sheet>
  )
}
