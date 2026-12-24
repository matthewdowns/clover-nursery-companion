// Every sheet by its name, such as 'more' or 'amount/00000000000000a1'. These come with Today, and `rest.ts` has the others.
import { useEffect } from 'preact/hooks'
import { may } from '../state.ts'
import { rest } from '../ui/rest.ts'
import { shut } from '../ui/route.ts'
import { Amount, FirstFeed } from './feed.tsx'
import { More } from './more.tsx'
import { Fetching } from './opening.tsx'
import type { Sheets } from './rest.ts'

export const sheets: Sheets = {
  more: More,
  feed: FirstFeed,
  amount: Amount,
}

// All that a helper's phone can open. The others would be empty there, because Clover doesn't send it what they show.
const forHelpers = new Set(['amount', 'feed', 'entry', 'when', 'medicine', 'temperature', 'solids', 'note', 'custom', 'signs', 'howto'])

// An old link may name a sheet that's gone.
function Gone() {
  useEffect(shut, [])
  return null
}

export function SheetNamed({ name }: { name: string }) {
  const [first = '', ...id] = name.split('/')
  const closed = may.value && !forHelpers.has(first) && !(first === 'lights' && may.value.has('lights'))
  const One = (closed ? Gone : sheets[first]) ?? (rest.value ? rest.value.sheets[first] ?? Gone : Fetching)
  return <One id={id.join('/')} />
}
