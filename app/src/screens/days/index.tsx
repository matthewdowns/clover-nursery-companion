// Journal: one day at a time, what it adds up to and what was logged
import { useLayoutEffect } from 'preact/hooks'
import { Icon } from '../../ui/icons.tsx'
import { TabPage } from '../../ui/kit.tsx'
import { InView } from '../../ui/whose.tsx'
import { pageName, search } from '../../words/days.ts'
import type { Sheets } from '../everyone.ts'
import { ChooseDay } from './choose.tsx'
import { followDays } from './model.ts'
import { Picked } from './picked.tsx'
import { Search, startSearch } from './search.tsx'

export function Days() {
  useLayoutEffect(followDays, [])
  return (
    <TabPage name="days" title={pageName} tools={<button class="tool" aria-label={search} aria-haspopup="dialog" onClick={startSearch}><Icon name="search" /></button>}>
      <InView />
      <Picked />
    </TabPage>
  )
}

export const daysSheets: Sheets = { search: Search, choose: ChooseDay }
