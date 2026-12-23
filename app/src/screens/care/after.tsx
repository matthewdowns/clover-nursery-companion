// After the visit: what they measured, what they said, and when the next one is
import { useState } from 'preact/hooks'
import type { Entry } from '../../core/index.ts'
import { clover, entries, local, theChild } from '../../state.ts'
import { Field, Group, Row } from '../../ui/kit.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { other } from '../today/acts.ts'
import { change, takeAway } from './acts.ts'
import { dateOf, noon, nothing, OnDay, readSizes, Sizes } from './sizes.tsx'

export function After({ old }: { old?: Entry<'visit'> }) {
  const [typed, setTyped] = useState(nothing)
  const [percentile, setPercentile] = useState('')
  const [said, setSaid] = useState(old?.d.said ?? '')
  const [who, setWho] = useState(old?.d.with ?? '')
  const [next, setNext] = useState(old?.d.next === undefined ? '' : dateOf(old.d.next))
  const [at, setAt] = useState(old?.at)
  const sizes = readSizes(typed, local.value.units)
  const measured = !!sizes && Object.keys(sizes).length > 0
  const some = !!sizes && (measured || !!said.trim() || !!next || !!who.trim() || !!old)
  const theirs = old && entries.value.find((one) => one.kind === 'growth' && one.d.visit === old.id)

  const save = async () => {
    if (!some) return
    shut()
    const time = at === undefined ? {} : { at }
    const d = { said: said.trim() || null, with: who.trim() || null, next: next ? (old?.d.next && dateOf(old.d.next) === next ? old.d.next : noon(next)) : null }
    if (old) {
      // What they measured goes along to another day.
      if (theirs && at !== old.at && dateOf(theirs.at) === dateOf(old.at)) void change(theirs.id, time)
      return void change(old.id, { ...time, d })
    }
    // The numbers go in an entry of their own, so they're on the graph too.
    const visit = await other({ kind: 'visit', ...time, d: Object.fromEntries(Object.entries(d).filter(([, value]) => value !== null)) })
    if (visit.ok && measured) await clover.log({ kind: 'growth', ...theChild(), ...time, d: { ...sizes, where: 'visit', visit: visit.id, ...(percentile.trim() ? { percentile: percentile.trim() } : {}) } })
  }

  return (
    <Sheet title={words.afterVisit} kind="care after" foot={<button class="wide chief" disabled={!some} onClick={() => void save()}>{words.save}</button>}>
      {!old && <InView />}
      {old ? theirs && <Group title={words.measurements}><Row name={words.sizesLine(theirs.d as Entry<'growth'>['d'], local.value)} onClick={() => open(`growth/${theirs.id}`)} /></Group> : (
        <>
          <Sizes typed={typed} onType={setTyped} folded />
          {measured && <Field name={words.percentile} value={percentile} most={80} onType={setPercentile} onSave={setPercentile} />}
        </>
      )}
      <Field name={words.whatTheySaid} value={said} most={2000} long onType={setSaid} onSave={setSaid} />
      <Field name={words.nextVisit} type="date" value={next} onType={setNext} onSave={setNext} />
      <Field name={words.whoYouSaw} value={who} most={80} onType={setWho} onSave={setWho} />
      <OnDay at={at} onChange={setAt} />
      {old && <button class="quiet" onClick={() => { void takeAway(old); shut() }}>{words.remove}</button>}
    </Sheet>
  )
}
