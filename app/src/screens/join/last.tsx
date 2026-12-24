// The flowers' own question, and what Clover is and isn't
import { useState } from 'preact/hooks'
import { several } from '../../children.ts'
import { ApiError } from '../../core/index.ts'
import { child, clover } from '../../state.ts'
import { Lamp } from '../../ui/flowers.tsx'
import { begin, glowNote, notKept, shouldGlow, showMe, stayDark, truths, truthsOf, yesGlow } from '../../words/join.ts'
import { Ask } from './ask.tsx'
import type { Step } from './me.tsx'
import { light } from './save.ts'

export function Glow({ done }: Step) {
  const [shown, setShown] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const save = async (feedingGlow: 'on' | 'off') => {
    if (busy) return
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
    light('amber', { flower: 'both', level: 25, seconds: 5, after: 0 })
  }
  return (
    <Ask
      title={shouldGlow}
      answers={<div class="pick"><button class="main" aria-busy={busy} onClick={() => void save('on')}>{yesGlow}</button><button class="main" onClick={done}>{stayDark}</button></div>}
    >
      <div class="body">
        <button class="wall" onClick={show} data-flower="amber" key={shown} data-shown={shown > 0}><Lamp shape="round" /><Lamp shape="pointed" /><span class="other">{showMe}</span></button>
        <p class="aside" role="status">{failed ? notKept : glowNote}</p>
      </div>
    </Ask>
  )
}

export const Truths = ({ done }: Step) => (
  <Ask lead={truths} answers={<button class="main" onClick={done}>{begin}</button>}>
    <div class="truths">{truthsOf(child.value?.name ?? '', several.value).map(([truth, more]) => <p key={truth}><strong>{truth}</strong> {more}</p>)}</div>
  </Ask>
)
