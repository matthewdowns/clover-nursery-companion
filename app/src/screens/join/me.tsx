// Who this phone belongs to: a name, a flower, and a look
import { useEffect, useState } from 'preact/hooks'
import { clover, family } from '../../state.ts'
import { choices, looks, type LookName } from '../../ui/choices.ts'
import { Lamp } from '../../ui/flowers.tsx'
import { Flower } from '../../ui/icons.tsx'
import { pickLook } from '../../ui/looks.ts'
import { eachPhone, flowerName, hello, howLook, lookUp, noLights, pickFlower, thatsMe, thisOne, use, whoIsThis, withLights, yourName } from '../../words/join.ts'
import { lookWords } from '../../words/looks.ts'
import { Ask, startTyping, TypedName } from './ask.tsx'
import { LookChooser } from './looks.tsx'
import { petal } from './picture.tsx'
import { picks, type Pick } from './rules.ts'
import { light, lit, mine, ownerOf, saveMe } from './save.ts'

export interface Step {
  done: () => void
}

export function Name({ done }: Step) {
  const [typed, setName] = useState<string>()
  const name = typed ?? mine.value?.name ?? ''
  const save = () => {
    void saveMe({ name: name.trim() })
    done()
  }
  return (
    <Ask lead={hello} title={whoIsThis} answers={<button class="main" onClick={() => (name.trim() ? save() : startTyping())}>{thatsMe}</button>}>
      <TypedName name={yourName} value={name} onType={setName} onDone={save} own />
    </Ask>
  )
}

export function PickFlower({ done }: Step) {
  const person = mine.value
  const had = person ?? picks[0]!
  const [wish, setWish] = useState<Pick>()
  // If somebody has it, or takes it while they look, it's the next one that's free.
  const { colour, shape } = [wish, had, ...picks].find((one) => one && !ownerOf(one)) ?? had
  petal.value = shape
  const lights = family.value.flowers
  useEffect(() => {
    if (lights) light(colour)
    return () => { lit.value = false }
  }, [colour, lights])
  const save = () => {
    void saveMe({ colour, shape })
    if (lights) light(colour, { flower: 'both', level: 25, seconds: 3, after: 0 })
    done()
  }
  // Arrow keys go through them as through any group of choices, and pass over those that are taken.
  const turn = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 6, ArrowLeft: -1, ArrowUp: -6 }[e.key]
    if (!by) return
    e.preventDefault()
    const all = picks.length
    let at = picks.findIndex((one) => one.colour === colour && one.shape === shape)
    for (let tried = 0; !tried || (ownerOf(picks[at]!) && tried < all); tried++) at = (at + by + all) % all
    setWish(picks[at]!)
    ;(e.currentTarget as HTMLElement).querySelectorAll('button')[at]!.focus()
  }
  const title = pickFlower(person?.name ?? '')
  return (
    <Ask
      title={title}
      answers={
        <>
          <div class="bed" role="radiogroup" aria-label={title} onKeyDown={turn}>
            {picks.map((one) => {
              const owner = ownerOf(one)
              const chosen = one.colour === colour && one.shape === shape
              return (
                <button
                  key={one.colour + one.shape} role="radio" aria-checked={chosen} tabIndex={chosen ? 0 : -1} disabled={!!owner}
                  aria-label={flowerName(one.colour, one.shape, owner?.name)} data-flower={one.colour} onClick={() => setWish(one)}
                >
                  <Flower shape={one.shape} size={36} />
                </button>
              )
            })}
          </div>
          <button class="main" onClick={save}>{thisOne}</button>
        </>
      }
    >
      <div class="body mine" data-flower={colour}>
        <Lamp shape={shape} key={shape} />
        <p class="aside"><span role="status">{lit.value && lights ? lookUp : ''}</span><button onClick={() => void clover.share('family', { flowers: !lights })}>{lights ? noLights : withLights}</button></p>
      </div>
    </Ask>
  )
}

export function PickLook({ done }: Step) {
  const [near, setNear] = useState<LookName>(choices.value.look ?? looks[0])
  return (
    <Ask
      lead={eachPhone} title={howLook}
      answers={<button class="main" onClick={(e) => { pickLook(near, { x: e.clientX, y: e.clientY }); done() }}>{use(lookWords[near].name)}</button>}
    >
      <div class="body"><LookChooser near={setNear} /><p class="aside">{lookWords[near].note}</p></div>
    </Ask>
  )
}
