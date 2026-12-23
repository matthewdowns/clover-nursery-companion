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
import { known, light, lit, mine, ownerOf, saveMe } from './save.ts'

export interface Step {
  done: () => void
}

export function Name({ done }: Step) {
  const [name, setName] = useState(mine.value?.name ?? '')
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
  const [pick, setPick] = useState<Pick>(() => {
    const has = person ?? picks[0]!
    return known(person?.id).colour || !ownerOf(has) ? { colour: has.colour, shape: has.shape } : picks.find((one) => !ownerOf(one))!
  })
  petal.value = pick.shape
  const lights = family.value.flowers
  useEffect(() => {
    if (lights) light(pick.colour)
    return () => { lit.value = false }
  }, [pick.colour, lights])
  const save = () => {
    void saveMe({ ...pick })
    if (lights) light(pick.colour, { flower: 'both', level: 25, seconds: 3, after: 0 })
    done()
  }
  const title = pickFlower(person?.name ?? '')
  return (
    <Ask
      title={title}
      answers={
        <>
          <div class="bed" role="radiogroup" aria-label={title}>
            {picks.map((one) => {
              const owner = ownerOf(one)
              return (
                <button
                  key={one.colour + one.shape} role="radio" aria-checked={one.colour === pick.colour && one.shape === pick.shape} disabled={!!owner}
                  aria-label={flowerName(one.colour, one.shape, owner?.name)} data-flower={one.colour} onClick={() => setPick(one)}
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
      <div class="body mine" data-flower={pick.colour}>
        <Lamp shape={pick.shape} key={pick.shape} />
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
