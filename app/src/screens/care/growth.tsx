// Growth: how much, how long, how round, and one plain graph for each
import { useEffect, useState } from 'preact/hooks'
import { childrenOf, type Entry } from '../../core/index.ts'
import { nameWith, several } from '../../children.ts'
import { child, childIn, clover, entries, family, local, now } from '../../state.ts'
import { ItsChild } from '../../ui/its.tsx'
import { Icon } from '../../ui/icons.tsx'
import { Choice, Field, Group, Row } from '../../ui/kit.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { forOne } from '../../words/children.ts'
import { lower } from '../../words/entries.ts'
import { recent } from '../../words/log.ts'
import { earlyWeight } from '../../words/health.ts'
import { ageAt } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { rewrite, takeAway } from './acts.ts'
import { SaveEach, useEach } from './each.tsx'
import { Graph } from './graph.tsx'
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
  const [graph, setGraph] = useState(false)
  const number = child.value?.number
  const latest = all.map((of) => ({ of, one: pointsOf(entries.value, of, number).at(-1) }))
  const listed = entries.value.filter((one): one is Entry<'growth'> => one.kind === 'growth' && childrenOf(one).includes(number ?? 1) && !!words.sizesLine(one.d, local.value)).sort((a, b) => b.at - a.at)
  const { born } = child.value ?? {}
  const young = !!born && ageAt(born, now.value, local.value).days < 14
  // In the first days a line would only show what every baby does, so it waits.
  const least = young ? 3 : 2
  const drawn = all.filter((of) => pointsOf(entries.value, of, number).length >= least)
  const shown = drawn.includes(measure) ? measure : drawn[0]
  const points = shown ? pointsOf(entries.value, shown, number) : []
  const one = points.find(({ id }) => id === chosen) ?? points.at(-1)
  const early = young && latest[0]!.one ? earlyWeight(family.value.country) : undefined

  return (
    <Sheet page title={words.growth} kind="care growth">
      <InView />
      <div class="card latest">
        {latest.map(({ of, one }) => (
          <div key={of}><span>{words.sizeWords[of]}</span><b>{one ? words.sizeOf(one.value, of, local.value) : '–'}</b><small>{one ? words.dateNear(one.at, now.value, local.value) : words.noneSince}</small></div>
        ))}
      </div>
      {early && <div class="card early"><p>{early.lead}</p>{early.lines.map((line) => <p key={line}>{line}</p>)}<From from={early.from} /></div>}
      <button class="wide chief" onClick={() => open('growth/new')}>{words.newSizes}</button>
      {listed.length > 0 && (
        <Group title={words.list}>
          {listed.map((each) => (
            <Row
              key={each.id} name={words.sizesLine(each.d, local.value)} act={recent.edit} onClick={() => open(`growth/${each.id}`)}
              note={[words.dateNear(each.at, now.value, local.value), each.d.where && lower(each.d.where === 'home' ? words.atHome : words.atVisit)].filter(Boolean).join(', ')}
            />
          ))}
        </Group>
      )}
      {shown && one && (
        <>
          <div class="rows"><button class="row" aria-expanded={graph} onClick={() => setGraph(!graph)}><span class="name">{graph ? words.hideGraph : words.showGraph}</span><Icon name={graph ? 'minus' : 'plus'} size={20} /></button></div>
          {graph && (
            <div class="card grown">
              {drawn.length > 1 && <Choice<Measure> value={shown} options={drawn.map((value) => ({ value, name: words.sizeWords[value] }))} onChange={(next) => { setMeasure(next); setChosen(undefined) }} />}
              <p aria-live="polite"><b>{words.sizeOf(one.value, shown, local.value)}</b> {words.pointWords(one, child.value, now.value, local.value)}</p>
              <Graph key={shown} plain points={points} measure={shown} chosen={one.id} onChoose={setChosen} />
            </div>
          )}
        </>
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
  const [adds, setAdds] = useState(!!old && !!(old.d.where || old.d.percentile))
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
      title={old ? words.sizesOn(old.at, local.value) : forOne(words.sizes, name)} kind="logs care growth"
      foot={<SaveEach all={drafts.map(({ number, d }) => ({ number, words: d && words.sizesLine(d, local.value) }))} name={name} first={words.sizeFirst} onSave={save} />}
    >
      {old ? <ItsChild entry={old} /> : <InView />}
      <Sizes key={number} typed={typed} onType={(typed) => put({ typed })} last={last} />
      <OnDay key={`day ${number}`} at={at} onChange={(at) => put({ at })} birth={!hasBirth} />
      <div class="extras">
        <button class="opener" aria-expanded={adds} onClick={() => setAdds(!adds)}><Icon name={adds ? 'minus' : 'plus'} size={20} />{words.details}</button>
        {adds && (
          <div class="its">
            <Choice title={words.whereWas} value={where} options={[{ value: 'visit', name: words.atVisit }, { value: 'home', name: words.atHome }]} onChange={(where) => put({ where })} none={() => put({ where: undefined })} />
            {((where === 'visit' && read && Object.keys(read).length > 0) || percentile) && (
              <Field key={`percentile ${number}`} name={words.percentile(percentileOf(read ?? {}))} value={percentile} hint={words.percentileHint} most={80} onType={(percentile) => put({ percentile })} />
            )}
          </div>
        )}
      </div>
      {old && <button class="quiet" onClick={() => { void takeAway(old); shut() }}>{words.remove}</button>}
    </Sheet>
  )
}
