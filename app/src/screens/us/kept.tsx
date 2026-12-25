// Pages of what's kept: finding what they show, and what stands at their end
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Entry, Kind } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { rest } from '../../ui/press.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Main } from '../../ui/kit.tsx'
import { saveWords } from '../../words/days.ts'
import { upper } from '../../words/entries.ts'
import { kept as say } from '../../words/us.ts'
import { Blossom } from './flowers.tsx'
import { others, writerOf } from './who.ts'

// It may be older than what's loaded, so `looking` is true until the phone and Clover have been asked. A sheet draws
// nothing until then. One that was removed stays on its page until that closes.
export function useEntry<K extends Kind>(id: string, kind: K): { one: Entry<K> | undefined; gone: boolean; looking: boolean } {
  const [looked, setLooked] = useState(false)
  useEffect(() => void clover.loadKinds(kind).finally(() => setLooked(true)), [])
  const last = useRef<Entry<K> | undefined>(undefined)
  const seen = clover.entries.value.get(id)?.entry
  if (seen?.kind === kind) last.current = seen as Entry<K>
  const one = last.current?.id === id ? last.current : undefined
  return { one, gone: !!one && !seen, looking: !!id && !one && !looked }
}

export const Missing = ({ title }: { title: string }) => <Sheet title={title}><p class="aside">{say.missing}</p></Sheet>

// A form that turned into a page, or a page into a form, begins at its top.
export function atTop(dialog: Element) {
  dialog.querySelector('.body')!.scrollTop = 0
  dialog.querySelector('h2')!.focus()
}

interface KeepProps {
  wrong: string // Why it isn't kept yet
  busy: boolean
  lacks?: string | false
  name?: string // What the button says
  go: (button: Element) => void
}
export const Keep = ({ wrong, busy, lacks, name = say.keep, go }: KeepProps) => (
  <>
    {wrong && <p class="unkept" role="alert">{wrong}</p>}
    <Main lacks={lacks} onClick={go}>{busy ? say.keeping : name}</Main>
  </>
)

interface EndingProps {
  of: Entry
  gone: boolean
  only?: boolean // It isn't yours to change, so there's only the name.
  change?: () => void
}
// Removing it asks nothing, because it can be put back right there.
export const Ending = ({ of, gone, only = false, change }: EndingProps) => {
  const who = writerOf(of)
  const save = clover.entries.value.get(of.id)?.save
  // Safari doesn't read out a line that comes in together with its words.
  const [here, setHere] = useState(false)
  useEffect(() => setHere(true), [])
  return (
    <div class="ending">
      <p>{who && others.value.length > 0 && <><Blossom of={who} />{say.by(who.name)}</>}</p>
      <small role="status">{here && save && save !== 'saved' && upper(saveWords(save))}</small>
      {!only && (
        <div>
          <span role="status">{gone && say.removed}</span>
          {gone
            ? <button onClick={(e) => { rest(e.currentTarget); void clover.putBack(of.id) }}>{say.putBack}</button>
            : <>{change && <button onClick={(e) => { change(); atTop(e.currentTarget.closest('dialog')!) }}>{say.change}</button>}<button onClick={(e) => { rest(e.currentTarget); void clover.remove(of.id) }}>{say.remove}</button></>}
        </div>
      )}
    </div>
  )
}
