// What's typed for one child stays theirs when somebody turns to another one, and one Save keeps it for all of them.
import { Main } from '../../ui/kit.tsx'
import { useRef, useState } from 'preact/hooks'
import { nameOfChild, numberInView, several } from '../../children.ts'
import { check, save, saveEach, wholeFirst } from '../../words/care.ts'
import { forOne } from '../../words/children.ts'

// `next` is what another child begins with: the same day, but no number. An entry that's there has one draft, whoever
// it's given to.
export function useEach<T>(first: T, next: (was: T) => T, single: boolean) {
  const number = single ? 0 : numberInView.value
  const [all, setAll] = useState<ReadonlyMap<number, T>>(() => new Map([[number, first]]))
  const shown = useRef(first)
  const mine = shown.current = all.get(number) ?? next(shown.current)
  // Digits may come faster than the page is drawn.
  const set = (change: (was: T) => T) => setAll((was) => new Map(was).set(number, change(was.get(number) ?? mine)))
  return { number, mine, set, all: [...all].sort(([a], [b]) => a - b) }
}

interface Ready {
  number: number
  words: string | undefined // Empty if nothing was typed, and missing if it can't be read
}
interface Props {
  all: readonly Ready[]
  name: string // Whose page it is, with more than one child
  empty?: string // As long as there's nothing to save
  first: string // What it needs before it can
  wrong?: string | false // What's wrong with the number that's in view
  onSave: () => void
}
// It says what it saves and for whom. In its place stands whatever keeps it from saving.
export function SaveEach({ all, name, empty = save, first, wrong, onSave }: Props) {
  const unread = all.find((one) => one.words === undefined)
  const other = unread && unread.number && unread.number !== numberInView.value
  if (wrong || other) return <p class="wide" role="alert">{wrong || check(nameOfChild(unread!.number))}</p>
  const some = all.filter((one) => one.words)
  return (
    <Main lacks={unread ? wholeFirst : !some.length && first} onClick={onSave}>
      {some.length ? saveEach(some.map((one) => forOne(one.words!, one.number && several.value ? nameOfChild(one.number) : name))) : forOne(empty, name)}
    </Main>
  )
}
