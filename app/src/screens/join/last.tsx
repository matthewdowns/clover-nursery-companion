// The flowers' own question, and what Clover is and isn't
import { useState } from 'preact/hooks'
import { ApiError } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { Lamp } from '../../ui/flowers.tsx'
import { begin, glowFailed, glowWhy, shouldGlow, showMe, stayDark, theTruths, truths, wasShown, yesGlow } from '../../words/join.ts'
import { Ask } from './ask.tsx'
import type { Step } from './me.tsx'
import { light, lit } from './save.ts'

let chosen: 'on' | 'off' | undefined // What was answered, once somebody comes back to it
export function Glow({ done }: Step) {
  const [shown, setShown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const save = async (feedingGlow: 'on' | 'off') => {
    if (busy) return
    chosen = feedingGlow
    setBusy(true)
    setFailed(false)
    try {
      await clover.api.setSettings({ feedingGlow })
      done()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setFailed(true)
    }
    setBusy(false)
  }
  const show = () => {
    setShown(shown + 1)
    lit.value = false
    light('amber', { flower: 'both', level: 25, seconds: 5, after: 0, atNight: true })
  }
  return (
    <Ask
      title={shouldGlow} why={glowWhy}
      answers={<div class="pick"><button class="main" aria-busy={busy} aria-pressed={chosen === 'on'} onClick={() => void save('on')}>{yesGlow}</button><button class="main" aria-pressed={chosen === 'off'} onClick={() => { chosen = 'off'; clover.state.value.settings?.feedingGlow === 'on' ? void save('off') : done() }}>{stayDark}</button></div>}
    >
      <div class="body">
        <button class="wall" onClick={show} data-flower="amber" key={shown} data-shown={shown > 0}><Lamp shape="round" /><Lamp shape="pointed" /><span class="other">{showMe}</span></button>
        <p class="aside" role="status">{failed ? glowFailed : shown > 0 && lit.value && wasShown}</p>
      </div>
    </Ask>
  )
}

export const Truths = ({ done }: Step) => (
  <Ask lead={truths} answers={<button class="main" onClick={done}>{begin}</button>}>
    <div class="truths">{theTruths.map(([truth, more]) => <p key={truth}><strong>{truth}</strong> {more}</p>)}</div>
  </Ask>
)
