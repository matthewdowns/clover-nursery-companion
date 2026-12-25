// After the visit: what they measured, what they said, and when the next one is
import type { ComponentChildren } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { nameOfChild, numberInView, several } from '../../children.ts'
import type { Entry } from '../../core/index.ts'
import { childIn, children, clover, entries, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Field, Group, Main, Row } from '../../ui/kit.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { keep } from '../today/acts.ts'
import { rewrite, takeAway } from './acts.ts'
import { visits } from './facts.ts'
import { percentileOf } from './points.ts'
import { dateOf, noon, nothing, OnDay, readSizes, SizeFields, type Typed } from './sizes.tsx'

interface Draft {
  typed: Typed
  percentile: string
  said: string
  who: string
  next?: string // Only once somebody changed it
  at?: number | undefined
}
const blank: Draft = { typed: nothing, percentile: '', said: '', who: '' }

// The appointment there is already stays in the field, so that saving today's visit doesn't lose it. Who empties it means it.
const planned = (number: number, at = now.value) => {
  const last = visits(number)[0]
  return last?.d.next && last.at <= at && dateOf(last.d.next) > dateOf(now.value) ? dateOf(last.d.next) : ''
}
const read = (number: number, one: Draft) => {
  const sizes = readSizes(one.typed, local.value.units)
  const measured = !!sizes && Object.keys(sizes).length > 0
  const was = planned(number, one.at)
  const next = one.next ?? was
  return { sizes, measured, next, some: !!sizes && (measured || !!one.said.trim() || !!one.who.trim() || next !== was) }
}

export const After = ({ old }: { old?: Entry<'visit'> }) => (old ? <Change old={old} /> : <New />)

// With more than one child, each keeps what was typed for them when somebody turns to the other, and one tap saves all of it.
function New() {
  const [drafts, setDrafts] = useState<Readonly<Record<number, Draft>>>({})
  useEffect(() => void clover.loadKinds('visit'), [])
  const number = numberInView.value
  const is = drafts[number] ?? blank
  const put = (part: Partial<Draft>) => setDrafts((all) => ({ ...all, [number]: { ...blank, ...all[number], ...part } }))
  const { sizes, measured, next } = read(number, is)
  const written = Object.entries(drafts).map(([key, one]) => ({ of: Number(key), one, ...read(Number(key), one) }))
  const full = written.filter((one) => one.some)

  const save = async () => {
    shut()
    // The one in view comes last, because an open page shows the last receipt.
    for (const { of, one, sizes, measured, next } of full.sort((a, b) => Number(a.of === number) - Number(b.of === number))) {
      const its = { ...childIn(of), ...(one.at === undefined ? {} : { at: one.at }) }
      const d = Object.fromEntries(Object.entries({ said: one.said.trim(), with: one.who.trim(), next: next && noon(next) }).filter(([, value]) => value))
      const visit = clover.log({ kind: 'visit', ...its, d })
      // The numbers go in an entry of their own, so they're on the graph too. Undo takes back both.
      const percentile = one.percentile.trim()
      const numbers = measured
        ? visit.then((done) => (done.ok ? clover.log({ kind: 'growth', ...its, d: { ...sizes, where: 'visit', visit: done.id, ...(percentile ? { percentile } : {}) } }) : done))
        : undefined
      await keep('other', visit, undefined, numbers)
      await numbers
    }
  }

  const unread = written.find((one) => !one.sizes)
  const names = several.value ? children.value.filter((one) => full.some(({ of }) => of === one.number)).map((one) => nameOfChild(one.number)) : []
  return (
    <Sheet
      title={words.addVisit} kind="logs care after"
      foot={unread && unread.of !== number ? <p class="wide">{words.checkFirst(nameOfChild(unread.of))}</p> : <Main lacks={unread ? words.wholeFirst : !full.length && words.anyFirst} onClick={save}>{words.saveVisit(names)}</Main>}
    >
      <InView />
      <Fields
        key={number} is={{ ...is, next }} put={put}
        more={(
          <fieldset disabled={!measured}>
            <Field name={words.percentile(percentileOf(sizes ?? {}))} value={is.percentile} most={80} onType={(percentile) => put({ percentile })} hint={measured ? words.percentileHint : words.weightFirst} />
          </fieldset>
        )}
      >
        <SizeFields typed={is.typed} onType={(typed) => put({ typed })} />
      </Fields>
    </Sheet>
  )
}

function Change({ old }: { old: Entry<'visit'> }) {
  const [was] = useState(old)
  const [is, setIs] = useState({ said: old.d.said ?? '', who: old.d.with ?? '', next: old.d.next === undefined ? '' : dateOf(old.d.next), at: old.at as number | undefined })
  const theirs = entries.value.find((one): one is Entry<'growth'> => one.kind === 'growth' && one.d.visit === old.id)
  const save = () => {
    shut()
    const time = is.at === undefined ? {} : { at: is.at }
    // What they measured goes along to another day.
    const along = theirs && is.at !== was.at && dateOf(theirs.at) === dateOf(was.at) ? clover.edit(theirs.id, time) : undefined
    const next = !is.next ? null : was.d.next && dateOf(was.d.next) === is.next ? was.d.next : noon(is.next)
    void rewrite(was, { ...time, d: { said: is.said.trim() || null, with: is.who.trim() || null, next } }, along)
  }
  return (
    <Sheet title={words.visitOn(old.at, local.value)} kind="logs care after" foot={<button class="wide chief" onClick={save}>{words.saveVisit([])}</button>}>
      <Fields is={is} put={(part) => setIs((all) => ({ ...all, ...part }))}>
        {theirs && <Group title={words.sizes}><Row name={words.sizesLine(theirs.d, local.value)} onClick={() => open(`growth/${theirs.id}`)} /></Group>}
      </Fields>
      <button class="quiet" onClick={() => { void takeAway(old); shut() }}>{theirs ? <>{words.visitOnly}<small>{words.itsSizes}</small></> : words.removeVisit}</button>
      {theirs && <button class="quiet" onClick={() => { void takeAway(old, clover.remove(theirs.id)); shut() }}>{words.visitAndSizes}<small>{words.sizesLine(theirs.d, local.value)}</small></button>}
    </Sheet>
  )
}

type Written = Pick<Draft, 'said' | 'who' | 'next' | 'at'>
function Fields({ is, put, more, children: before }: { is: Written; put: (part: Partial<Written>) => void; more?: ComponentChildren; children: ComponentChildren }) {
  const [adds, setAdds] = useState(!more)
  const field = (part: 'said' | 'who' | 'next') => ({ value: is[part] ?? '', onType: (words: string) => put({ [part]: words }) })
  return (
    <>
      {before}
      <Field name={words.whatTheySaid} most={2000} long {...field('said')} />
      <Field name={words.nextVisit} type="date" {...field('next')} />
      <div class="extras">
        <button class="opener" aria-expanded={adds} onClick={() => setAdds(!adds)}><Icon name={adds ? 'minus' : 'plus'} size={20} />{words.details}</button>
        {adds && (
          <div class="its">
            {more}
            <Field name={words.whoYouSaw} most={80} {...field('who')} />
            <OnDay title={words.visitDay} at={is.at} onChange={(at) => put({ at })} />
          </div>
        )}
      </div>
    </>
  )
}
