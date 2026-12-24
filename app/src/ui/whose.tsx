// Whose it is: a button for each child, and one for both where something can be both's. With one child there's nothing to ask.
import { useId, useState } from 'preact/hooks'
import { canBeBoth, forAllOfThem, giveTo, markOf, nameOfChild, numberInView, several, turnTo } from '../children.ts'
import { childrenOf, type Child, type Entry } from '../core/index.ts'
import { isFamilys } from '../day/log.ts'
import { children, clover, local } from '../state.ts'
import { andSaved, eachHad, forAll, movedTo, theyTraded, whomToSee, whoseIsIt } from '../words/children.ts'
import { amount } from '../words/entries.ts'
import { refused } from '../words/trouble.ts'

interface WhoseProps {
  value: readonly number[]
  onChange: (children: number[]) => void
  both?: boolean
  title?: string // For those who can't see that it's names
  among?: readonly Child[] // Leaves the others out
}
const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((one) => b.includes(one))

export function Whose({ value, onChange, both = false, title = whoseIsIt, among = children.value }: WhoseProps) {
  const group = useId()
  if (!several.value || among.length < 2) return null
  const numbers = among.map((one) => one.number)
  const options = [...numbers.map((one) => ({ of: [one], name: nameOfChild(one), mark: markOf(one) })), ...(both ? [{ of: numbers, name: forAll(numbers.map(nameOfChild)), mark: '' }] : [])]
  return (
    <fieldset class="ofwhom">
      <legend class="unseen">{title}</legend>
      {options.map(({ of, name, mark }) => (
        <label key={of.join()} style={{ '--letters': name.length }}>
          <input type="radio" name={group} checked={same(of, value)} onChange={() => onChange(of)} />
          <b>{name}</b>{mark && <small>{mark}</small>}
        </label>
      ))}
    </fieldset>
  )
}

// Turns everything on the page to one of them. With `both`, what's logged there can be both's.
export const InView = ({ among = children.value, both = false }: { among?: readonly Child[]; both?: boolean }) => (
  <Whose
    value={both && forAllOfThem.value ? among.map((one) => one.number) : [numberInView.value]} title={whomToSee} among={among} both={both}
    onChange={(those) => { forAllOfThem.value = those.length > 1; if (those.length === 1) turnTo(those[0]!) }}
  />
)

// In an entry that's there: a tap puts it right, wherever it had gone wrong.
export function ItsChild({ entry }: { entry: Entry }) {
  const [words, say] = useState('')
  const [moved, setMoved] = useState(false)
  if (!several.value || entry.kind === 'pump') return null
  const has = isFamilys(entry) ? children.value.map((one) => one.number) : childrenOf(entry)
  const give = async (child: number[]) => {
    const { done, traded } = await giveTo(entry, child)
    const names = child.map(nameOfChild)
    setMoved(done.ok)
    say(!done.ok ? refused(done) : traded ? theyTraded(names[0]!, nameOfChild(has[0]!), entry.kind === 'sleep') : movedTo(names))
  }
  const each = has.length > 1 && (entry.kind === 'bottle' || entry.kind === 'tube') && entry.d.ml !== undefined ? eachHad(amount(entry.d.ml, local.value)) : ''
  return (
    <>
      <Whose value={has} onChange={(child) => void give(child)} both={canBeBoth(entry)} />
      <p class="gave" role="status">{moved && clover.entries.value.get(entry.id)?.save === 'saved' ? andSaved(words) : words || each}</p>
    </>
  )
}
