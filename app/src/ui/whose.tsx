// Whose it is: a button for each child, and one for both where something can be both's. With one child there's nothing to ask.
import { useId } from 'preact/hooks'
import { forAllOfThem, markOf, nameOfChild, numberInView, several, turnTo } from '../children.ts'
import type { Child } from '../core/index.ts'
import { children } from '../state.ts'
import { forAll, whomToSee, whoseIsIt } from '../words/children.ts'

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
