// "Clover itself": one sentence on how it's doing, and the one most useful fix. A tap takes the front off.
import { useEffect, useState } from 'preact/hooks'
import { clover, local, now } from '../../state.ts'
import { Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { cloverWords, illSay, restartedAt, strength, updateWords, versionSay } from '../../words/clover.ts'
import { useAsked } from './asked.ts'
import { Box, lamps, type Glow } from './box.tsx'
import { ills, stopped, type Health, type Ill } from './health.ts'
import { Drawn, Inside } from './inside.tsx'
import { Command, Telling } from './telling.tsx'

const glows: Partial<Record<Ill, Glow>> = { away: 'unplugged', waking: 'off', erasing: 'off', power: 'power', parts: 'part', wifi: 'wifi', time: 'clock' }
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
  const [inside, setInside] = useState(false)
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
    : all ? { say: cloverWords.working, more: cloverWords.fine } : { say: cloverWords.title, more: '' }
  const does: Partial<Record<Ill, () => void>> = {
    away: () => open('wifi/button'), older: () => open('clover/update'), notSaving: restart, parts: restart, wifi: () => open('wifi'),
    time: () => void clover.sync.giveTime().catch(() => setDeaf(true)), lost: () => open('restore/copy'),
  }
  const here = restarting || first === 'away' || first === 'waking' || first === 'erasing' ? undefined : health // Only while it's true
  const bare = !!here && (inside || first === 'parts')
  return (
    <Telling
      say={say} more={deaf ? cloverWords.deaf : back && !restarting ? restartedAt(back, more, local.value) : more}
      foot={act && <button class={`wide ${first === 'away' ? '' : 'chief'}`} onClick={does[first!] ?? (() => open('data'))}>{act}</button>}
    >
      <div class={`clover-wall ${inside && bare ? 'tall' : ''}`}>
        <Box glow={restarting ? 'off' : (first && glows[first]) ?? 'fine'} waves={first === 'wifi' ? 1 : undefined} opened={bare}>
          {bare && <Drawn bad={stopped(here)} />}
        </Box>
      </div>
      {here && others.length > 0 && <ul class="others">{others.map((one) => <li key={one}>{illSay(one, about).say}</li>)}</ul>}
      {here && !inside && first !== 'wifi' && <div class="rows"><Row name={cloverWords.wifi} value={strength(here.wifi.signalDbm)} onClick={() => open('wifi')} /></div>}
      {here && (
        <div class="halves">
          <button class="wide" aria-expanded={inside} onClick={() => setInside(!inside)}>{inside ? cloverWords.front : cloverWords.inside}</button>
          {act !== cloverWords.restart && <button class="wide" onClick={restart}>{cloverWords.restart}</button>}
        </div>
      )}
      {here && <p class="tells">{cloverWords.restartKeeps}</p>}
      {here && inside && <Inside health={here} />}
    </Telling>
  )
}
