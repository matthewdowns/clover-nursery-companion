// Every sheet by its name, such as 'more' or 'amount/00000000000000a1'. These come with Today, and `everyone.ts` and `rest.ts`
// have the others.
import { useEffect } from 'preact/hooks'
import { may } from '../state.ts'
import { isWhole, sheetNamed } from '../ui/rest.ts'
import { shut } from '../ui/route.ts'
import { Amount, FirstFeed } from './feed.tsx'
import { LogSheet } from './log.tsx'
import { More } from './more.tsx'
import { Fetching } from './opening.tsx'
import type { Sheets } from './everyone.ts'

export const sheets: Sheets = {
  more: More,
  feed: FirstFeed,
  amount: Amount,
  log: LogSheet,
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
  const One = (closed ? Gone : sheets[first]) ?? sheetNamed(first) ?? (isWhole.value ? Gone : undefined)
  return One ? <One id={id.join('/')} /> : <Fetching part={forHelpers.has(first) || first === 'lights' ? 'everyone' : 'rest'} />
}
