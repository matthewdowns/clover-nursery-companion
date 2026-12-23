// When it was, on one line. It's nearly always now, and a tap opens the rest.
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { When } from '../../ui/when.tsx'
import { nowWords, typeTheTime, whenTitle } from '../../words/care.ts'
import { when } from '../../words/time.ts'

// Without `at` it's now, whenever Save is tapped. If Clover isn't `sure` of the time, somebody has to say.
export function At({ at, onChange, sure = true }: { at: number | undefined; onChange: (at: number) => void; sure?: boolean }) {
  const [opened, setOpened] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => box.current?.scrollIntoView({ block: 'center' }), [opened])
  if (opened) return <div ref={box}><When at={at ?? now.value} onChange={onChange} title={whenTitle} /></div>
  return (
    <button class="row at" onClick={() => setOpened(true)}>
      <span class="name">{whenTitle}</span>
      <span class="value">{at === undefined ? (sure ? nowWords(now.value, local.value) : typeTheTime) : when(at, now.value, local.value)}</span>
      <Icon name="later" size={18} width={2.2} />
    </button>
  )
}
