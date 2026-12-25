// Who this phone belongs to
import { useState } from 'preact/hooks'
import { Flower } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { flowerName, hadOne, hello, nameFirst, nameWhy, thatsMe, whoIsThis, yourName } from '../../words/join.ts'
import { Ask, startTyping, TypedName } from './ask.tsx'
import { picks, type Pick } from './rules.ts'
import { mine, ownerOf, saveMe } from './save.ts'

export interface Step {
  done: () => void
  first?: boolean // Nobody has set this Clover up yet.
}

export function Name({ done, first }: Step) {
  const [typed, setName] = useState<string>()
  const name = typed ?? mine.value?.name ?? ''
  const save = () => {
    void saveMe({ name: name.trim() })
    done()
  }
  return (
    <Ask
      lead={hello} title={whoIsThis} why={nameWhy}
      answers={<><button class="main" onClick={() => (name.trim() ? save() : startTyping(nameFirst))}>{thatsMe}</button>{first && <button class="other" onClick={() => open('restore')}>{hadOne}</button>}</>}
    >
      <TypedName name={yourName} value={name} onType={setName} onDone={save} own />
    </Ask>
  )
}

// Twelve flowers. Those that somebody has can't be picked. Arrow keys go through them as through any group of choices.
export function Bed({ title, value, onPick }: { title: string; value: Pick; onPick: (one: Pick) => void }) {
  const isIt = (one: Pick) => one.colour === value.colour && one.shape === value.shape
  const turn = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 6, ArrowLeft: -1, ArrowUp: -6 }[e.key]
    if (!by) return
    e.preventDefault()
    const all = picks.length
    let at = picks.findIndex(isIt)
    for (let tried = 0; !tried || (ownerOf(picks[at]!) && tried < all); tried++) at = (at + by + all) % all
    onPick(picks[at]!)
    ;(e.currentTarget as HTMLElement).querySelectorAll('button')[at]!.focus()
  }
  return (
    <div class="bed" role="radiogroup" aria-label={title} onKeyDown={turn}>
      {picks.map((one) => {
        const owner = ownerOf(one)
        const chosen = isIt(one)
        return (
          <button
            key={one.colour + one.shape} role="radio" aria-checked={chosen} tabIndex={chosen ? 0 : -1} disabled={!!owner}
            aria-label={flowerName(one.colour, one.shape, owner?.name)} data-flower={one.colour} onClick={() => onPick(one)}
          >
            <Flower shape={one.shape} size={36} />
          </button>
        )
      })}
    </div>
  )
}
