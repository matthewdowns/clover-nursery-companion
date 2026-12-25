// When a dose or a temperature was: the same choice as for a feed. One that's there already has its time in a field.
import { useState } from 'preact/hooks'
import { clover, now } from '../../state.ts'
import { fieldOf, momentOf, timeIn, When, type Moment } from '../../ui/kit.tsx'
import { typeTheTime, whenTitle } from '../../words/care.ts'
import { form } from '../../words/log.ts'

interface Props {
  at: number | undefined // Without it it's now, whenever Save is tapped. NaN is a time that can't be.
  onChange: (at: number | undefined) => void
  old?: boolean
  sure?: boolean // If Clover isn't sure of the time, somebody has to say.
}
export function At({ at, onChange, old = false, sure = true }: Props) {
  const [is, set] = useState<Moment>(() => (at ? { when: 'other', time: fieldOf(at) } : {}))
  const [wrong, setWrong] = useState('')
  const say = (to: Moment) => {
    const next = { ...is, ...to }
    set(next)
    const time = old || !sure ? timeIn(next.time ?? '', at || undefined) ?? form.noTime : momentOf(next)
    const said = typeof time === 'string' ? time : time > clover.now() + 60 && sure ? form.future : ''
    setWrong(said)
    onChange(said ? NaN : (next.when ?? '0') === '0' && !old && sure ? undefined : time as number)
  }
  return (
    <>
      {old || !sure
        ? <label class="field at"><span>{sure ? whenTitle : typeTheTime}</span><input type="datetime-local" value={is.time ?? ''} max={sure ? fieldOf(now.value) : undefined} onInput={(e) => say({ when: 'other', time: e.currentTarget.value })} /></label>
        : <When value={is} onChange={say} />}
      {wrong && <p class="amiss" role="alert">{wrong}</p>}
    </>
  )
}
