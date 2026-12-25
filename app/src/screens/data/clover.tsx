// "Clover itself": how it's doing in one sentence, and the one most useful fix. What's inside is one tap away.
import { useEffect, useState } from 'preact/hooks'
import { clover, local, now } from '../../state.ts'
import { Card, Row } from '../../ui/kit.tsx'
import { Opens } from '../../ui/opens.tsx'
import { open } from '../../ui/route.ts'
import { cloverWords, illSay, restartedAt, strength, updateWords, versionSay } from '../../words/clover.ts'
import { useAsked } from './asked.ts'
import { Box, lamps, type Glow } from './box.tsx'
import { ills, stopped, type Health, type Ill } from './health.ts'
import { Drawn, Inside } from './inside.tsx'
import { Command, Page, Telling } from './telling.tsx'

const glows: Partial<Record<Ill, Glow>> = { power: 'power', parts: 'part', wifi: 'wifi', time: 'clock' }
const longest = 60_000 // Milliseconds that a restart may take, before it counts as out of reach

function Update() {
  const health = useAsked(clover.api.health, 60_000).said as Health | undefined
  return (
    <Telling say={updateWords.title} more={versionSay(health?.version)}>
      <ol class="commands">{updateWords.steps.map((step, i) => <li key={step}>{step}<Command words={updateWords.commands[i]!} /></li>)}</ol>
      <p class="tells">{updateWords.back}</p>
    </Telling>
  )
}

export const CloverItself = ({ id }: { id: string }) => (id === 'update' ? <Update /> : <Doing />)

function Doing() {
  const [asked, setAsked] = useState<number>() // How long it had been on when it was asked to restart
  const [back, setBack] = useState<number>() // When it was back
  const [deaf, setDeaf] = useState(false)
  const restarting = asked !== undefined
  const health = useAsked(clover.api.health, restarting ? 1000 : 5000).said as Health | undefined
  useEffect(() => {
    if (!restarting || !health || health.upSeconds >= asked) return
    setAsked(undefined)
    setBack(now.value)
  }, [health])
  useEffect(() => {
    const timer = setTimeout(() => setAsked(undefined), longest)
    return () => clearTimeout(timer)
  }, [asked])

  const restart = () => {
    setDeaf(false)
    setAsked(health?.upSeconds ?? 0)
    clover.api.restart().catch(() => {
      setAsked(undefined)
      setDeaf(true)
    })
  }
  const state = clover.state.value
  const all = ills(state, health)
  const about = { health, heardAt: state.heardAt, now: now.value, local: local.value, lit: lamps().length > 0 }
  const [first, ...others] = all ?? []
  const { say, more, act } = restarting ? { say: cloverWords.restarting, more: cloverWords.restartMore }
    : first ? illSay(first, about)
    : all ? { say: cloverWords.working, more: cloverWords.fine } : { say: '', more: '' }
  const does: Partial<Record<Ill, () => void>> = {
    away: () => open('wifi/button'), older: () => open('clover/update'), notSaving: restart, parts: restart, wifi: () => open('wifi'),
    time: () => void clover.sync.giveTime().catch(() => setDeaf(true)), lost: () => open('restore/copy'),
  }
  const here = restarting || first === 'away' || first === 'waking' || first === 'erasing' ? undefined : health // Only while it's true
  const broken = first === 'parts'
  return (
    <Page
      title={cloverWords.title} say={say} more={deaf ? cloverWords.deaf : back && !restarting ? restartedAt(back, more, local.value) : more}
      act={(
        <>
          {here && others.length > 0 && <ul class="others">{others.map((one) => <li key={one}>{illSay(one, about).say}</li>)}</ul>}
          {act && <button class={`wide ${first === 'away' ? '' : 'chief'}`} onClick={does[first!] ?? (() => open('data'))}>{act}</button>}
          {here && act !== cloverWords.restart && <button class="wide" onClick={restart}>{cloverWords.restart}</button>}
          {here && <p class="note">{cloverWords.restartKeeps}</p>}
        </>
      )}
    >
      {here && first !== 'wifi' && <Card><Row name={cloverWords.wifi} value={strength(here.wifi.signalDbm)} onClick={() => open('wifi')} /></Card>}
      {here && (
        <Opens key={String(broken)} name={cloverWords.inside} isOpen={broken}>
          <div class="clover-wall tall"><Box glow={(first && glows[first]) ?? 'fine'} waves={first === 'wifi' ? 1 : undefined} opened><Drawn bad={stopped(here)} /></Box></div>
          <Inside health={here} />
        </Opens>
      )}
    </Page>
  )
}
