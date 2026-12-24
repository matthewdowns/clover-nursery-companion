// Growth: how much, how long, how round, and one plain graph for each
import { useEffect, useState } from 'preact/hooks'
import { childrenOf, type Entry } from '../../core/index.ts'
import { nameWith, several } from '../../children.ts'
import { child, childIn, clover, entries, family, local, now } from '../../state.ts'
import { ItsChild } from '../../ui/its.tsx'
import { Choice, Field, Row } from '../../ui/kit.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { forOne } from '../../words/children.ts'
import { earlyWeight } from '../../words/health.ts'
import { ageAt } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { rewrite, takeAway } from './acts.ts'
import { SaveEach, useEach } from './each.tsx'
import { Graph, GraphKey } from './graph.tsx'
import { percentileOf, pointsOf, type Measure } from './points.ts'
import { nothing, OnDay, readSizes, Sizes, typedOf, type Typed } from './sizes.tsx'
import { From } from './told.tsx'

const all = ['weight', 'length', 'head'] as const

export function Growth({ id }: { id: string }) {
  useEffect(() => void clover.loadKinds('growth'), [])
  const entry = clover.entries.value.get(id)?.entry
  return id === 'new' ? <Form /> : entry?.kind === 'growth' ? <Form key={id} old={entry} /> : <Shown />
}

function Shown() {
  const [measure, setMeasure] = useState<Measure>('weight')
  const [chosen, setChosen] = useState<string>()
  const [listed, setListed] = useState(false)
  const points = pointsOf(entries.value, measure, child.value?.number)
  const one = points.find(({ id }) => id === chosen) ?? points.at(-1)
  const { born } = child.value ?? {}
  const young = !!born && ageAt(born, now.value, local.value).days < 14
  // In the first days a line would only show what every baby does, so it waits.
  const drawn = points.length >= (young ? 3 : 2)
  const early = young && measure === 'weight' ? earlyWeight(family.value.country) : undefined

  return (
    <Sheet title={words.growth} kind="care growth" foot={<button class="wide chief" onClick={() => { setChosen(undefined); open('growth/new') }}>{words.newSizes}</button>}>
      <InView />
      <Choice<Measure> value={measure} options={all.map((value) => ({ value, name: words.sizeWords[value] }))} onChange={(next) => { setMeasure(next); setChosen(undefined) }} />
      {one ? (
        <div class="size" aria-live="polite">
          <p class="big">{words.sizeOf(one.value, measure, local.value).split(' ').map((piece, i) => (i % 2 ? <small key={i}>{piece} </small> : <b key={i}>{piece}</b>))}</p>
          <p>{words.pointWords(one, child.value, now.value, local.value)}</p>
          {one.percentile && <p>{words.percentileSaid(one.percentile)}</p>}
        </div>
      ) : <p class="nothing">{words.noneYet[measure]}</p>}
      {drawn && <div key={measure}><Graph points={points} measure={measure} chosen={one?.id} onChoose={setChosen} /><GraphKey points={points} measure={measure} /></div>}
      {early && points.length > 0 && <div class="early"><p>{early.lead}</p>{early.lines.map((line) => <p key={line}>{line}</p>)}<From from={early.from} /></div>}
      {drawn && <button class="quiet" aria-expanded={listed} onClick={() => setListed(!listed)}>{listed ? words.hideList : words.showList}</button>}
      {(listed || (!drawn && points.length > 0)) && (
        <div class="rows">
          {points.toReversed().map((each) => (
            <Row
              key={each.id} name={words.sizeOf(each.value, measure, local.value)} value={words.dateNear(each.at, now.value, local.value)}
              note={[each.where && (each.home ? words.atHome : words.atVisit), each.percentile && words.percentileSaid(each.percentile)].filter(Boolean).join('. ')}
              onClick={() => open(`growth/${each.id}`)}
            />
          ))}
        </div>
      )}
    </Sheet>
  )
}

interface Draft extends Pick<Entry<'growth'>['d'], 'where'> {
  typed: Typed
  percentile: string
  at?: number | undefined
}

function Form({ old }: { old?: Entry<'growth'> }) {
  const { units } = local.value
  const [was] = useState(old)
  const [first] = useState<Draft>(() => ({ typed: old ? typedOf(old.d, units) : nothing, percentile: old?.d.percentile ?? '', at: old?.at, where: old?.d.where }))
  const { number, mine, set, all } = useEach(first, (was) => ({ ...was, typed: nothing, percentile: '' }), !!old)
  const { typed, percentile, at, where } = mine
  const put = (some: Partial<Draft>) => set((was) => ({ ...was, ...some }))
  const read = readSizes(typed, units)
  const drafts = all.map(([number, one]) => ({ number, ...one, d: readSizes(one.typed, units) }))
  const name = several.value ? nameWith(old) : ''
  const { born } = child.value ?? {}
  const hasBirth = entries.value.some((one) => one.kind === 'growth' && childrenOf(one).includes(number) && !!born && ageAt(born, one.at, local.value).days === 0)

  const last = (measure: Measure) => {
    const one = old ? undefined : pointsOf(entries.value, measure, child.value?.number).at(-1)
    return one && words.lastOf(one, measure, now.value, local.value)
  }

  const save = () => {
    if (was) {
      if (!read) return
      const said = percentile.trim()
      // What wasn't touched stays as it was, to the gram.
      const same = (...parts: (keyof Typed)[]) => parts.every((part) => typed[part] === first.typed[part])
      void rewrite(was, {
        ...(at === undefined || at === was.at ? {} : { at }),
        d: {
          ...(same('first', 'ounces') ? {} : { grams: read.grams ?? null }), ...(same('length') ? {} : { lengthMm: read.lengthMm ?? null }),
          ...(same('head') ? {} : { headMm: read.headMm ?? null }), where: where ?? null, percentile: said || null,
        },
      })
    } else for (const { number, d, at, where, percentile } of drafts) {
      const said = percentile.trim()
      if (d && Object.keys(d).length) void other({ kind: 'growth', ...childIn(number), ...(at === undefined ? {} : { at }), d: { ...d, ...(where ? { where } : {}), ...(said ? { percentile: said } : {}) } })
    }
    shut()
  }

  return (
    <Sheet
      title={old ? words.sizesOn(old.at, local.value) : forOne(words.sizes, name)} kind="care growth"
      foot={<SaveEach all={drafts.map(({ number, d }) => ({ number, words: d && words.sizesLine(d, local.value) }))} name={name} onSave={save} />}
    >
      {old ? <ItsChild entry={old} /> : <InView />}
      <Sizes key={number} typed={typed} onType={(typed) => put({ typed })} last={last} />
      <Choice title={words.whereWas} value={where} options={[{ value: 'visit', name: words.atVisit }, { value: 'home', name: words.atHome }]} onChange={(where) => put({ where })} none={() => put({ where: undefined })} />
      <OnDay key={`day ${number}`} at={at} onChange={(at) => put({ at })} birth={!hasBirth} />
      {((where === 'visit' && read && Object.keys(read).length > 0) || percentile) && (
        <Field key={`percentile ${number}`} name={words.percentile(percentileOf(read ?? {}))} value={percentile} hint={words.percentileHint} most={80} onType={(percentile) => put({ percentile })} onSave={(percentile) => put({ percentile })} />
      )}
      {old && <button class="quiet" onClick={() => { void takeAway(old); shut() }}>{words.remove}</button>}
    </Sheet>
  )
}
