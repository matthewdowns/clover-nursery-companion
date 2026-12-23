// Behind the line that stands in Today once a night, during a feed: where to fall asleep and where not, and someone to wake
import { babies } from '../../children.ts'
import { family } from '../../state.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { sleepy } from '../../words/care.ts'
import { aBaby } from '../../words/children.ts'
import { sleepyFeed } from '../../words/health.ts'
import { CallOthers, HealthCard } from './told.tsx'

export const Sleepy = () => (
  <Sheet title={sleepy} kind="care sleepy">
    <HealthCard told={sleepyFeed(family.value.country, babies.value.length > 1 ? aBaby : babies.value[0]?.name ?? '')}><div class="calls"><CallOthers /></div></HealthCard>
  </Sheet>
)
