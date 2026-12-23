// Whose it is: a button for each child, and one for both where something can be both's. With one child there's nothing to ask.
import { useId } from 'preact/hooks'
import { markOf, nameOfChild, numberInView, several, turnTo } from '../children.ts'
import { children } from '../state.ts'
import { forAll, whomToSee, whoseIsIt } from '../words/children.ts'

interface WhoseProps {
  value: readonly number[]
  onChange: (children: number[]) => void
  both?: boolean
  title?: string // For those who can't see that it's names
}
const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((one) => b.includes(one))

export function Whose({ value, onChange, both = false, title = whoseIsIt }: WhoseProps) {
  const group = useId()
  if (!several.value) return null
  const numbers = children.value.map((one) => one.number)
  const options = [...numbers.map((one) => ({ of: [one], name: nameOfChild(one), mark: markOf(one) })), ...(both ? [{ of: numbers, name: forAll(numbers.length), mark: '' }] : [])]
  return (
    <fieldset class="whose">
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

// Turns everything on the page to one of them
export const InView = () => <Whose value={[numberInView.value]} onChange={([one]) => turnTo(one!)} title={whomToSee} />
