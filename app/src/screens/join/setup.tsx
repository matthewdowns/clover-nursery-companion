// Setting up: one question after the other, each saved as it's answered
import { useEffect, useState } from 'preact/hooks'
import type { ComponentType } from 'preact'
import { ApiError, phoneZoneSetting } from '../../core/index.ts'
import { child, children, clover, family, me, personAt, setUpTo, settingUp } from '../../state.ts'
import { choices } from '../../ui/choices.ts'
import { waitsForClover, waitsHere } from '../../words/join.ts'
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

// A new Clover runs on UTC until somebody tells it where it is.
async function giveZone() {
  const zone = phoneZoneSetting()
  if (!zone || clover.state.value.zone?.name || clover.state.value.link !== 'live') return
  try {
    await clover.api.setSettings({ zone })
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
  }
}

// Who's in the family already decides what to ask, so the first page waits for that.
export function Setup() {
  const known = !!child.value && !!personAt(me.value)
  if (settingUp.value || known || clover.state.value.caughtUp) return <Questions />
  return <main class="asking" data-step="going"><Picture /><Moment /></main>
}

function Questions() {
  // A phone that joins a family later says only who it is, and how its day looks.
  const [all] = useState(() => {
    const first = !child.value || about.includes(partOf(settingUp.value ?? '')) || settingUp.value === 'truths'
    return [...(first || !mine.value?.name ? ['name'] : []), 'flower', 'look', ...(first ? about : [])]
  })
  const asks = all.filter((one) => one !== 'glow' || family.value.flowers)
  const [onIPhone] = useState(() => !!safari())
  const [start] = useState(() => settingUp.value ?? (onIPhone ? 'home' : asks.find((one) => !answered[one]?.()) ?? asks[0]!))
  useWay(start)
  const { link, zone } = clover.state.value
  useEffect(() => void giveZone(), [link, zone?.name])

  const now = steps[step.value] ? step.value : start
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
  const One = steps[now]!
  return (
    <main class="asking" data-step={now} onClickCapture={(e) => { if (justCame()) e.stopPropagation() }}>
      <Picture />
      <Way.Provider value={{ back: before === undefined ? undefined : () => { setEnds(false); setUpTo(before); goBack(before) }, count: nth < 0 ? undefined : [nth + 1, asks.length], note: ends ? waitsForClover : link === 'away' ? waitsHere : undefined }}>
        <One key={now} done={next} />
      </Way.Provider>
    </main>
  )
}
