// What they ate. The first tap on a food logs it, and everything else about it can wait.
import { useEffect, useState } from 'preact/hooks'
import { nameInView, numberInView } from '../../children.ts'
import { childrenOf, type Entry, type EntrySet } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { Field } from '../../ui/kit.tsx'
import { swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { upper } from '../../words/entries.ts'
import { solids } from '../../words/entry.ts'
import { other } from '../today/acts.ts'
import { firsts, foodsOf, joined, known } from './foods.ts'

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
        <div class="chips foods" role="group" aria-label={solids.lately}>
          {shown.map((food) => <button key={food} aria-pressed={has(food)} onClick={() => change(has(food) ? on.filter((one) => one.toLowerCase() !== food.toLowerCase()) : [...on, food])}>{upper(food)}</button>)}
        </div>
      )}
      <Field key={on.join()} name={solids.add} value="" most={80} first={!shown.length} onSave={add} />
    </>
  )
}

export function SolidsSheet() {
  const { meals } = useMeals(numberInView.value)
  const log = async (foods: string[]) => {
    const done = await other({ kind: 'solids', d: { foods: joined(foods) } })
    if (done.ok) swap(`entry/${done.id}`)
  }
  return <Sheet kind="entry fed" title={solids.title(nameInView.value)}><InView /><Foods on={[]} all={known(meals, 12)} change={(foods) => void log(foods)} /></Sheet>
}

export function Meal({ entry, edit, more }: { entry: Entry<'solids'>; edit: (set: EntrySet) => void; more: boolean }) {
  const { meals, all } = useMeals(childrenOf(entry)[0]!)
  const foods = foodsOf(entry.d.foods ?? '')
  const fresh = all ? firsts(entry, meals) : []
  return (
    <>
      {fresh.length > 0 && <p class="first">{solids.first(fresh, foods.length)}</p>}
      <div class="three" role="group" aria-label={solids.how}>
        {solids.liked.map(([one, words]) => <button key={one} aria-pressed={entry.d.liked === one} onClick={() => edit({ d: { liked: entry.d.liked === one ? null : one } })}>{words}</button>)}
      </div>
      {more && <Foods on={foods} all={known(meals, 12)} change={(now) => edit({ d: { foods: joined(now) } })} />}
    </>
  )
}
