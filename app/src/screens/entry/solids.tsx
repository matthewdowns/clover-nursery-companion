// What they ate. The first tap on a food logs it, and everything else about it can wait.
import { useEffect, useState } from 'preact/hooks'
import { asChosen, nameChosen, nameOfChild, numberInView } from '../../children.ts'
import { childrenOf, type Entry, type EntrySet } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { Field } from '../../ui/kit.tsx'
import { swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { upper } from '../../words/entries.ts'
import { solids } from '../../words/entry.ts'
import { other } from '../today/acts.ts'
import { firsts, foodsOf, joined, known, same } from './foods.ts'

// Every meal there was, for what they know and what's new
function useMeals(number: number) {
  const [all, loaded] = useState(false)
  useEffect(() => { void clover.loadKinds('solids').then(() => loaded(true), () => {}) }, [])
  const meals = [...clover.entries.value.values()].flatMap(({ entry }) => (entry.kind === 'solids' && childrenOf(entry).includes(number) ? [entry] : []))
  return { meals, all }
}

// Foods to tap, and a field for one that isn't there yet
function Foods({ on, all, change }: { on: readonly string[]; all: readonly string[]; change: (foods: string[]) => void }) {
  const has = (food: string) => on.some((one) => one.toLowerCase() === food.toLowerCase())
  const add = (typed: string) => {
    const more = foodsOf(typed).filter((one) => !has(one))
    if (more.length) change([...on, ...more])
  }
  const shown = [...on.filter((one) => !all.some((each) => each.toLowerCase() === one.toLowerCase())), ...all]
  return (
    <>
      {shown.length > 0 && (
        <fieldset class="choice">
          <legend>{solids.foods}</legend>
          <div class="chips foods">
            {shown.map((food) => <button key={food} aria-pressed={has(food)} onClick={() => change(has(food) ? on.filter((one) => one.toLowerCase() !== food.toLowerCase()) : [...on, food])}>{upper(food)}</button>)}
          </div>
        </fieldset>
      )}
      <Field key={on.join()} name={shown.length ? solids.other : solids.food} value="" most={80} first={!shown.length} onSave={add} />
    </>
  )
}

export function SolidsSheet() {
  const { meals } = useMeals(numberInView.value)
  const [typed, type] = useState('')
  const lately = known(meals, 12)
  const foods = foodsOf(typed)
  const log = async (foods: string[]) => {
    const done = await other({ kind: 'solids', d: { foods: joined(foods) }, ...asChosen('solids') })
    if (done.ok) swap(`entry/${done.id}`)
  }
  return (
    <Sheet kind="entry fed" title={solids.title(nameChosen('solids'))} foot={<button class="wide chief" disabled={!foods.length} onClick={() => void log(foods)}>{solids.save}</button>}>
      <InView both />
      {lately.length > 0 && (
        <fieldset class="choice"><legend>{solids.lately}</legend><div class="chips foods">{lately.map((food) => <button key={food} onClick={() => void log([...foods.filter((one) => same(one) !== same(food)), food])}>{upper(food)}</button>)}</div></fieldset>
      )}
      <Field name={lately.length ? solids.other : solids.food} value="" most={80} first={!lately.length} onType={type} onSave={() => {}} />
    </Sheet>
  )
}

export function Meal({ entry, edit, more }: { entry: Entry<'solids'>; edit: (set: EntrySet) => void; more: boolean }) {
  const { meals, all } = useMeals(childrenOf(entry)[0]!)
  const foods = foodsOf(entry.d.foods ?? '')
  const fresh = all ? firsts(entry, meals) : []
  return (
    <>
      {fresh.length > 0 && <p class="first">{solids.first(fresh, nameOfChild(childrenOf(entry)[0]!))}</p>}
      <div class="three" role="group" aria-label={solids.how}>
        {solids.liked.map(([one, words]) => <button key={one} aria-pressed={entry.d.liked === one} onClick={() => edit({ d: { liked: entry.d.liked === one ? null : one } })}>{words}</button>)}
      </div>
      {more && <Foods on={foods} all={known(meals, 12)} change={(now) => edit({ d: { foods: joined(now) } })} />}
    </>
  )
}
