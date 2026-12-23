// Every sheet by its name, such as 'more' or 'amount/00000000000000a1'
import type { ComponentType } from 'preact'
import { useEffect } from 'preact/hooks'
import { shut } from '../ui/route.ts'
import { Amount, FirstFeed } from './feed.tsx'
import { More } from './more.tsx'

const sheets: Readonly<Record<string, ComponentType<{ id: string }>>> = {
  more: More,
  feed: FirstFeed,
  amount: Amount,
}

// An old link may name a sheet that's gone.
function Gone() {
  useEffect(shut, [])
  return null
}

export function SheetNamed({ name }: { name: string }) {
  const [first = '', ...rest] = name.split('/')
  const One = sheets[first] ?? Gone
  return <One id={rest.join('/')} />
}
