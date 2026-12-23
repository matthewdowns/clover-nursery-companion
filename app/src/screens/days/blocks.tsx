// Blocks: each day is a strip, one under the other, and the picked one is a block of its own.
import { local } from '../../state.ts'
import { Strip } from '../../ui/strip.tsx'
import { stripName } from '../../words/days.ts'
import { until } from './day.ts'
import { dayOf, first, logOn, picked } from './model.ts'
import { DayButton, Pages } from './pages.tsx'
import { Hours } from './strip.tsx'

function Row({ n }: { n: number }) {
  const [date, weekday] = stripName(dayOf(n).from, local.value)
  return <DayButton n={n}><b data-words={date} /><small data-words={weekday} /><Strip day={logOn(n).drawn} from={0} to={24} until={until(n)} /></DayButton>
}

export const BlocksDays = () => (
  <>
    <Hours n={picked.value} />
    <Pages>{(days) => days.map((n) => (n < first.value ? <i key={n} /> : <Row key={n} n={n} />))}</Pages>
  </>
)
