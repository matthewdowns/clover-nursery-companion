// Setting up: one question after the other, each saved as it's answered
import { untracked, useComputed, useSignalEffect } from '@preact/signals'
import { useEffect, useState } from 'preact/hooks'
import type { ComponentType } from 'preact'
import { child, clover, me, people, personAt, setEmptied, setUpTo, settingUp } from '../../state.ts'
import { open, place } from '../../ui/route.ts'
import { waitsForClover, waitsHere } from '../../words/join.ts'
import { left } from '../data/emptied.tsx'
import { Moment, Way } from './ask.tsx'
import { asking } from './asking.ts'
import { Baby } from './family.tsx'
import { HomeScreen, There } from './homescreen.tsx'
import { Which } from './joining.tsx'
import { Name, type Step } from './me.tsx'
import { Place, Truths } from './place.tsx'
import { safari } from './rules.ts'
import { mine } from './save.ts'
import { arrive, goBack, goTo, justCame, step, useWay } from './way.ts'

const steps: Record<string, ComponentType<Step>> = {
  home: ({ done }) => <HomeScreen done={done} go={go} />, there: There,
  joined: ({ done }) => <HomeScreen done={done} go={() => go('joinedThere')} />, joinedThere: There,
  name: (at) => (mine.value || !people.value.length ? <Name {...at} /> : <Which />), child: Baby, truths: ({ done }) => <Truths done={done} go={go} />, place: Place,
}
const outside = ['joined', 'joinedThere'] // For an iPhone that was just let in. See `joining.ts`.
const answered: Record<string, () => unknown> = { name: () => mine.value?.name, child: () => child.value }
// Where units and country are changed belongs to the last page. An earlier Clover had more pages, and a phone may have stopped on one.
const partOf = (name: string) => (['place', 'others', 'feeds', 'doctors', 'glow'].includes(name) ? 'truths' : ['born', 'due', 'marks'].includes(name) ? 'child' : name === 'flower' ? 'name' : name)
const stoppedAt = () => (settingUp.value === undefined || settingUp.value in steps ? settingUp.value : partOf(settingUp.value))

// Past the baby's page. Once that's answered in here, the place kept for this phone never goes back before it. So a child who is
// here earlier than that came from another phone, or from an earlier Clover.
const isPast = (name = '') => partOf(name) === 'truths'
function reach(name: string) {
  if (isPast(name) || !isPast(settingUp.value)) setUpTo(name)
}

function go(next: string) {
  reach(next)
  goTo(next)
}

// Who's in the family already decides what to ask, so the first page waits for that. An earlier Clover's entries may come back
// meanwhile, from this phone or another one, and people first. Then it starts again with what's still missing, once no sheet
// is on top of it.
export function Setup() {
  const isKnown = useComputed(() => !!child.value && !!personAt(me.value))
  const [was] = useState(isKnown.value)
  const isShown = () => outside.includes(settingUp.value ?? '')
  const [again, setAgain] = useState(false)
  useSignalEffect(() => {
    if (again || !isKnown.value || isShown() || place.value.over.length || (isPast(settingUp.value) && !clover.restorer.state.value)) return
    setUpTo(undefined)
    setAgain(true)
  })
  // Another phone asks to join, and nothing else here says so. On `there` it's this phone's own app on the Home Screen.
  const asks = useComputed(() => (['there', 'joinedThere'].includes(step.value) || personAt(me.value)) && asking.value[0]?.request)
  useSignalEffect(() => { if (asks.value) untracked(() => { if (place.value.over.at(-1) !== 'join') open('join') }) })
  const job = clover.restorer.state.value
  if ((child.value || job?.state !== 'going') && (settingUp.value || isKnown.value || clover.state.value.caughtUp)) return <Questions key={String(again)} again={!!job || (again && !was)} />
  return <main class="asking" data-step="going"><Moment /></main>
}

function Questions({ again }: { again: boolean }) {
  // A phone that joins a family later says only who it is, if that isn't known.
  const [asks] = useState(() => {
    const first = !child.value || isPast(settingUp.value)
    return first ? ['name', 'child', 'truths'] : mine.value?.name ? [] : ['name']
  })
  const firstOpen = () => asks.find((one) => !answered[one]?.()) ?? asks.at(-1)
  const [onIPhone] = useState(() => !!safari())
  const [start] = useState(() => stoppedAt() ?? (onIPhone && !again ? 'home' : firstOpen() ?? 'name'))
  useWay(start)
  const { link } = clover.state.value

  // The phone's history may lead to a question that somebody else, or what was put back, has answered by now.
  const now = ['home', 'there', ...outside, ...asks].includes(partOf(step.value)) && step.value in steps ? step.value : start
  const nth = asks.indexOf(partOf(now))
  const before = step.value === 'else' ? now : now === 'joinedThere' ? 'joined' : now === 'there' || (!nth && onIPhone) ? 'home' : now === 'place' ? 'truths' : asks[nth - 1]

  // Today needs to know who this is, and Clover gives everyone their number. Until it has, this page stays.
  const [ends, setEnds] = useState(false)
  const known = !!child.value && !!personAt(me.value)
  useEffect(() => {
    if (!ends || !known) return
    setUpTo(undefined)
    arrive()
  }, [ends, known])
  const next = () => {
    if (now === 'place') return goBack('truths')
    const to = nth < 0 ? firstOpen() : asks[nth + 1]
    if (to) go(to)
    else setEnds(true)
  }
  const back = left.value && !child.value && now === start ? () => setEmptied(true) : before ? () => { setEnds(false); reach(before); goBack(before) } : undefined
  const One = steps[now]!
  return (
    <main class="asking" data-step={now} onClickCapture={(e) => { if (justCame()) e.stopPropagation() }}>
      <Way.Provider value={{ back, count: nth < 0 || asks.length < 2 ? undefined : [nth + 1, asks.length], note: ends && !known ? waitsForClover : link === 'away' ? waitsHere : undefined }}>
        <One key={now} done={next} first={asks.includes('child')} />
      </Way.Provider>
    </main>
  )
}
