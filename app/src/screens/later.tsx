// The pages in `seldom.ts`. Each comes when somebody opens it.
import type { ComponentType } from 'preact'
import { useEffect } from 'preact/hooks'
import { fetchPart, here } from '../ui/rest.ts'
import { Fetching } from './opening.tsx'

type Seldom = typeof import('./seldom.ts')

export const seldom = <Name extends keyof Seldom>(name: Name) => ((props: object) => {
  useEffect(() => void fetchPart('seldom', true), [])
  const One = here.value.seldom?.[name] as ComponentType<object> | undefined
  return One ? <One {...props} /> : <Fetching part="seldom" />
}) as Seldom[Name]
