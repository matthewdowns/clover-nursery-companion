// What's timed or logged with one tap, each with its button, and pumping
import { useEffect, useState } from 'preact/hooks'
import { asChosen, nameChosen, several, whose } from '../children.ts'
import type { Entry } from '../core/index.ts'
import { clover, cries, entries, expecting, items, local, log, now, off } from '../state.ts'
import { Icon, type IconName } from '../ui/icons.tsx'
import { Row } from '../ui/kit.tsx'
import { open } from '../ui/route.ts'
import { Sheet } from '../ui/sheet.tsx'
import { InView } from '../ui/whose.tsx'
import { minutesOf } from '../words/entries.ts'
import { crying, endNames, tapNames, thingNames, timers as words } from '../words/more.ts'
import { clockTime, long } from '../words/time.ts'
import { cry, other } from './today/acts.ts'
import { endTimer, EntryRow } from './today/row.tsx'
import { going, unshelvedOff } from './things.ts'

interface Line {
  key: string
  icon: IconName
  name: string
  act: string // The words on it
  press: () => void
  runs?: Entry | undefined
}
const lineOf = (key: string, icon: IconName, name: string, runs: Entry | undefined, start: Pick<Line, 'act' | 'press'>): Line =>
  runs ? { key, icon, name, runs, act: words.end, press: () => void endTimer(runs) } : { key, icon, name, ...start }

// Everything there is to time, unless the family switched it off. More says what it is, and which of it runs.
export function timed(): Line[] {
  if (expecting.value) return []
  const all: Line[] = []
  const has = (kind: 'tummy' | 'bath') => !off.value.has(kind) && !unshelvedOff(kind)
  if (has('tummy')) all.push(lineOf('tummy', 'tummy', thingNames.tummy, going('tummy'), { act: words.start, press: () => void other({ kind: 'tummy', running: true, d: {}, ...asChosen('tummy') }) }))
  if (has('bath')) all.push(lineOf('bath', 'bath', thingNames.bath, going('bath'), { act: tapNames.bath, press: () => void other({ kind: 'bath', d: {}, ...asChosen('bath') }) }))
  if (off.value.has('custom')) return all
  const cried = items.value.find((one) => one.symbol === 'crying')
  if (cries.value && !unshelvedOff('tummy')) {
    const name = cried?.name ?? crying
    all.push(lineOf('crying', 'cry', name, cried && going('custom', cried.id), { act: words.start, press: () => void cry() }))
  }
  for (const { id, name, unit, timed, symbol } of items.value) {
    if (symbol === 'crying') continue
    if (unit) all.push({ key: id, icon: 'tag', name, act: words.add, press: () => open(`custom/${id}`) })
    else all.push(lineOf(id, timed ? 'own' : 'tag', name, timed ? going('custom', id) : undefined, {
      act: timed ? words.start : words.log, press: () => void other({ kind: 'custom', d: { what: id }, ...asChosen('custom'), ...(timed ? { running: true } : {}) }),
    }))
  }
  return all
}

const soFar = (one: Entry) => words.soFar(long(minutesOf(one, now.value)))
export const runs = (one: Entry | undefined) => one && soFar(one)

export function Timers() {
  const all = timed()
  const whom = several.value ? nameChosen('tummy') : ''
  return (
    <Sheet page kind="timers" title={words.title(all.map(({ key }) => key))}>
      <InView both />
      <div class="rows">
        {all.map(({ key, icon, name, act, press, runs: one }) => (
          <div class="row" key={key}>
            <i class="round-sign"><Icon name={icon} /></i>
            <span class="name">{name}{one ? <small>{soFar(one)}{several.value && `, for ${whose(one)}`}</small> : whom && <small>{words.forWhom(whom)}</small>}</span>
            <button class="does" aria-label={words.full(act, name, several.value && one ? whose(one) : whom)} onClick={press}>{act}</button>
          </div>
        ))}
        {!off.value.has('custom') && <Row icon="plus" name={words.own} onClick={() => open('settings/own')} />}
      </div>
    </Sheet>
  )
}

export function Pumping() {
  const [, loaded] = useState(false)
  useEffect(() => { void clover.loadKinds('pump').then(() => loaded(true), () => {}) }, [])
  const on = going('pump')
  const before = entries.value.filter((one) => one.kind === 'pump' && !one.running && !one.removed).sort((a, b) => b.at - a.at)
  const running = log.value.others.findLast((one) => one.kind === 'pump' && one.running)
  return (
    <Sheet page kind="pumping" title={words.pumping}>
      {running && <section class="card now"><p class="lead">{words.pumpingNow}</p><p class="figure">{long(minutesOf(running, now.value))}</p><p class="soft">{words.since(clockTime(running.at, local.value))}</p></section>}
      {on ? <button class="wide chief" onClick={() => void endTimer(on)}>{endNames.pump}</button>
        : !running && <button class="wide chief" onClick={() => void other({ kind: 'pump', running: true, d: {} })}>{tapNames.pump}</button>}
      <button class="quiet" onClick={() => open('log/pump')}>{words.pastPumping}</button>
      <section class="group">
        <h3>{words.before}</h3>
        {before.length ? <ul class="entries">{before.slice(0, 30).map((one) => <EntryRow key={one.id} one={one} />)}</ul> : <p class="card none">{words.noPumping}</p>}
      </section>
    </Sheet>
  )
}
