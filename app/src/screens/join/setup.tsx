// Setting up: one question after the other, each saved as it's answered
import { useSignalEffect } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import type { ComponentType } from 'preact'
import { child, children, clover, me, personAt, setEmptied, setUpTo, settingUp, wall } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { waitsForClover, waitsHere } from '../../words/join.ts'
import { left } from '../data/emptied.tsx'
import { Moment, Way } from './ask.tsx'
import { Born, Due } from './day.tsx'
import { Baby, Feeding, Marks, Others } from './family.tsx'
import { HomeScreen, safari, There } from './homescreen.tsx'
import { Glow, Truths } from './last.tsx'
import { Name, PickFlower, PickLook, type Step } from './me.tsx'
import { answers, most, Picture, waits } from './picture.tsx'
import { Doctors, Place } from './place.tsx'
import { known, mine } from './save.ts'
import { arrive, goBack, goTo, justCame, step, useWay } from './way.ts'

const about = ['child', 'others', 'feeds', 'place', 'doctors', 'glow']
const steps: Record<string, ComponentType<Step>> = {
  home: ({ done }) => <HomeScreen done={done} go={go} />, there: There,
  name: Name, flower: PickFlower, look: PickLook, child: () => <Baby go={go} />, born: Born, due: Due, marks: Marks, others: Others, feeds: Feeding, place: Place, doctors: Doctors, glow: Glow, truths: Truths,
}
const answered: Record<string, () => unknown> = {
  name: () => mine.value?.name, flower: () => known(mine.value?.id).colour, look: () => choices.value.look, child: () => child.value,
}
// The baby's day is part of who Clover is for, and so is what tells two of them apart.
const partOf = (name: string) => (['born', 'due', 'marks'].includes(name) ? 'child' : name)

function go(next: string) {
  setUpTo(next)
  goTo(next)
}

// Who's in the family already decides what to ask, so the first page waits for that. What's put back from an earlier Clover
// brings answers along, and people first. Once they're here, it starts again with what's still missing.
export function Setup() {
  const known = !!child.value && !!personAt(me.value)
  const job = clover.restorer.state
  const [returned, setReturned] = useState(!!job.value)
  useSignalEffect(() => {
    if (returned || !job.value) return
    setUpTo(undefined)
    setReturned(true)
  })
  const comes = !known && job.value?.state === 'going'
  if (!comes && (settingUp.value || known || clover.state.value.caughtUp)) return <Questions key={String(returned && known)} returned={returned} />
  return <main class="asking" data-step="going"><Picture /><Moment /></main>
}

function Questions({ returned }: { returned: boolean }) {
  // A phone that joins a family later says only who it is, and how its day looks.
  const [all] = useState(() => {
    const first = !child.value || about.includes(partOf(settingUp.value ?? '')) || settingUp.value === 'truths'
    return [...(first || !mine.value?.name ? ['name'] : []), 'flower', 'look', ...(first ? about : [])]
  })
  const asks = all.filter((one) => one !== 'glow' || wall.value)
  const [onIPhone] = useState(() => !!safari())
  const [start] = useState(() => settingUp.value ?? (onIPhone && !returned ? 'home' : asks.find((one) => !answered[one]?.()) ?? asks[0]!))
  useWay(start)
  const { link } = clover.state.value

  // The phone's history may lead to a question that somebody else, or what was put back, has answered by now.
  const now = ['home', 'there', 'truths', ...all].includes(partOf(step.value)) ? step.value : start
  const nth = asks.indexOf(partOf(now))
  const last = asks.includes('child') ? 'truths' : asks.at(-1)
  const before = now === 'there' || (!nth && onIPhone) ? 'home' : now !== partOf(now) ? partOf(now) : now === 'home' ? undefined : asks[(nth < 0 ? asks.length : nth) - 1]

  // Today needs to know who this is, and Clover gives everyone their number. Until it has, this page stays.
  const [ends, setEnds] = useState(false)
  const known = !!child.value && !!personAt(me.value)
  useEffect(() => {
    if (!ends || !known) return
    setUpTo(undefined)
    arrive()
  }, [ends, known])
  const next = () => {
    if (now === last) return setEnds(true)
    if (now === 'born' && children.value.length > 1) return go('marks')
    go(now === 'home' || now === 'there' ? asks.find((one) => !answered[one]?.()) ?? asks[0]! : asks[nth + 1] ?? 'truths')
  }
  answers.value = now === 'truths' ? asks.length : Math.max(0, nth)
  most.value = asks.length
  waits.value = false
  const back = left.value && !child.value && now === start ? () => setEmptied(true) : before ? () => { setEnds(false); setUpTo(before); goBack(before) } : undefined
  const One = steps[now]!
  return (
    <main class="asking" data-step={now} onClickCapture={(e) => { if (justCame()) e.stopPropagation() }}>
      <Picture />
      <Way.Provider value={{ back, count: nth < 0 ? undefined : [nth + 1, asks.length], note: ends && !known ? waitsForClover : link === 'away' ? waitsHere : undefined }}>
        <One key={now} done={next} first={asks.includes('child')} />
      </Way.Provider>
    </main>
  )
}
