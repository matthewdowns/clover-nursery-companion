// Behind the line that stands in Today once a night, during a feed: where to fall asleep and where not, and someone to wake
import { useEffect, useState } from 'preact/hooks'
import { babies } from '../../children.ts'
import { family } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { sleepy } from '../../words/care.ts'
import { aBaby } from '../../words/children.ts'
import { sleepyFeed } from '../../words/health.ts'
import { refused } from '../../words/trouble.ts'
import { together, turn } from '../../words/us.ts'
import { passOn, useOnce } from '../us/acts.ts'
import { askWho, isHere, others } from '../us/who.ts'
import { CallOthers, HealthCard } from './told.tsx'

export const Sleepy = () => (
  <Sheet title={sleepy} kind="care sleepy">
    <HealthCard told={sleepyFeed(family.value.country, babies.value.length > 1 ? aBaby : babies.value[0]?.name ?? '')}><div class="calls"><CallOthers /><PassOn /></div></HealthCard>
  </Sheet>
)

// This doesn't ring. So it's only there while somebody has Clover open: anybody else has to be woken by a call.
function PassOn() {
  const [wrong, setWrong] = useState('')
  const { once } = useOnce()
  useEffect(() => void askWho(), [])
  const awake = others.value.filter((one) => isHere(one.number))
  if (!awake.length) return null
  const to = together(awake.map((one) => one.name))
  const pass = async () => {
    const done = await passOn()
    if (done.ok) swap(`turn/${done.id}`)
    else setWrong(refused(done))
  }
  return <button class="wide call" onClick={() => once(pass)}><Icon name="switch" size={22} /><span>{turn.tell(to)}<small>{wrong || turn.open(to)}</small></span></button>
}
