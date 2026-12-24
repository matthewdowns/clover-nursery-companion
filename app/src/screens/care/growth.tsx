// Growth: how much, how long, how round, and one plain graph for each
import { useEffect, useState } from 'preact/hooks'
import type { Entry } from '../../core/index.ts'
import { child, clover, entries, family, local, now } from '../../state.ts'
import { Choice, Field, Row } from '../../ui/kit.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView, ItsChild } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { earlyWeight } from '../../words/health.ts'
import { ageAt } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { rewrite, takeAway } from './acts.ts'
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

function Form({ old }: { old?: Entry<'growth'> }) {
  const { units } = local.value
  const [first] = useState<Typed>(() => (old ? typedOf(old.d, units) : nothing))
  const [typed, setTyped] = useState(first)
  const [at, setAt] = useState(old?.at)
  const [where, setWhere] = useState(old?.d.where)
  const [percentile, setPercentile] = useState(old?.d.percentile ?? '')
  const read = readSizes(typed, units)
  const some = !!read && Object.keys(read).length > 0
  const { born } = child.value ?? {}
  const hasBirth = entries.value.some((one) => one.kind === 'growth' && !!born && ageAt(born, one.at, local.value).days === 0)

  const save = () => {
    if (!read || !some) return
    const said = percentile.trim()
    if (old) {
      // What wasn't touched stays as it was, to the gram.
      const same = (...parts: (keyof Typed)[]) => parts.every((part) => typed[part] === first[part])
      void rewrite(old, {
        ...(at === undefined || at === old.at ? {} : { at }),
        d: {
          ...(same('first', 'ounces') ? {} : { grams: read.grams ?? null }), ...(same('length') ? {} : { lengthMm: read.lengthMm ?? null }),
          ...(same('head') ? {} : { headMm: read.headMm ?? null }), where: where ?? null, percentile: said || null,
        },
      })
    } else void other({ kind: 'growth', ...(at === undefined ? {} : { at }), d: { ...read, ...(where ? { where } : {}), ...(said ? { percentile: said } : {}) } })
    shut()
  }

  return (
    <Sheet title={old ? words.sizesOn(old.at, local.value) : words.sizes} kind="care growth" foot={<button class="wide chief" disabled={!some} onClick={save}>{words.save}</button>}>
      {old ? <ItsChild entry={old} /> : <InView />}
      <Sizes typed={typed} onType={setTyped} />
      <Choice title={words.whereWas} value={where} options={[{ value: 'visit', name: words.atVisit }, { value: 'home', name: words.atHome }]} onChange={setWhere} none={() => setWhere(undefined)} />
      <OnDay at={at} onChange={setAt} birth={!hasBirth} />
      {(where === 'visit' || percentile) && <Field name={words.percentile(percentileOf(read ?? {}))} value={percentile} hint={words.percentileHint} most={80} onType={setPercentile} onSave={setPercentile} />}
      {old && <button class="quiet" onClick={() => { void takeAway(old); shut() }}>{words.remove}</button>}
    </Sheet>
  )
}
