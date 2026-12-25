// Temperature: digits, and right under them what the doctors say for the baby's age, whatever the number is.
// Then how it was taken, the keys and the time, whom to call, and the rest of the card. Typing moves none of it.
import { useState } from 'preact/hooks'
import { childOf, logWith, nameWith, several } from '../../children.ts'
import { readTemperature } from '../../core/index.ts'
import { childIn, clover, family, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { ItsChild } from '../../ui/its.tsx'
import { Choice, Group, Row } from '../../ui/kit.tsx'
import { after, Pad } from '../../ui/pad.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { forOne } from '../../words/children.ts'
import { details } from '../../words/entries.ts'
import { cardMonths, temperatureCard } from '../../words/health.ts'
import { recent } from '../../words/log.ts'
import { when } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { rewrite, takeAway } from './acts.ts'
import { SaveEach, useEach } from './each.tsx'
import { fits, inRange, isWhole, pointed, range, type Scale } from './reading.ts'
import { Calls, Country, HealthCard } from './told.tsx'
import { At } from './when.tsx'

type Way = (typeof words.ways)[number][0]
interface Draft {
  typed: string
  unit: Scale
  how?: Way | undefined
  at?: number | undefined
}
const readingOf = ({ typed, unit }: Draft) => {
  const read = readTemperature(pointed(typed, unit))
  return 'value' in read && inRange(read.value, unit) ? read.value : undefined
}
const week = 7 * 86400

export function Temperature({ id }: { id: string }) {
  const entry = clover.entries.value.get(id)?.entry
  const old = entry?.kind === 'temperature' ? entry : undefined
  const [was] = useState(old)
  const [first] = useState<Draft>(() => ({
    typed: old?.d.value?.toFixed(1) ?? '', unit: old?.d.unit ?? clover.units.value.temperature, how: old?.d.how === 'unknown' ? undefined : old?.d.how, at: old?.at,
  }))
  const { number, mine, set, all } = useEach(first, (was) => ({ ...was, typed: '', how: undefined }), !!old)
  const { typed, unit, how, at } = mine
  const put = (some: Partial<Draft>) => set((was) => ({ ...was, ...some }))
  const press = (key: string) => set((was) => ({ ...was, typed: after(was.typed, key, fits[was.unit]) }))

  const shown = pointed(typed, unit)
  const slipped = readingOf(mine) === undefined && !!typed && isWhole(typed, unit)
  const said = (one: Draft) => {
    const value = readingOf(one)
    return one.typed && (value === undefined ? undefined : words.reading(value, one.unit))
  }
  const [its, name] = [childOf(old), nameWith(old)]
  const whose = several.value ? name : ''
  const months = cardMonths(its, now.value, local.value)
  const before = logWith(old).others.filter((one) => one.kind === 'temperature' && one.id !== id && one.at <= now.value && now.value - one.at < week).reverse().slice(0, 5)

  const told = temperatureCard(family.value.country, months, name, unit)
  const save = () => {
    for (const [number, one] of all) {
      const value = readingOf(one)
      if (value === undefined) continue
      const { unit, how = 'unknown' as const, at } = one
      const its = { ...(at === undefined ? {} : { at }), d: { value, unit, how } }
      // What wasn't touched stays as it was. Something else than this app may have measured finer.
      if (was && one.typed === first.typed && unit === first.unit) its.d.value = was.d.value ?? value
      void (old ? rewrite(was!, its) : other({ kind: 'temperature', ...childIn(number), ...its }))
    }
    shut()
  }

  return (
    <Sheet
      page title={old && !whose ? words.changeReading : forOne(words.temperature, whose)} kind="care temperature"
      foot={<SaveEach all={all.map(([number, one]) => ({ number, words: Number.isNaN(one.at) ? undefined : said(one) }))} name={whose} first={words.temperatureFirst} wrong={slipped && words.range(...range[unit], unit)} onSave={save} />}
    >
      {old ? <ItsChild entry={old} /> : <InView />}
      <div class="reading">
        <p class="typed" aria-live="polite">{shown || <span class="none">0.0</span>}</p>{/* Never an example: somebody could take it for a reading. */}
        <button class="half" aria-label={words.otherScale(unit)} onClick={() => put({ unit: unit === 'C' ? 'F' : 'C' })}>°{unit}<Icon name="switch" size={16} width={2.2} /></button>
        <p class="fever">{told.lead}</p>
      </div>
      <Pad press={press} point />
      <Choice<Way> title={words.howTaken} value={how} options={words.ways.map(([value, name]) => ({ value, name }))} onChange={(how) => put({ how })} none={() => put({ how: undefined })} />
      <At key={number} at={at} onChange={(at) => put({ at })} old={!!old} />
      <HealthCard told={{ ...told, lead: '', calls: [] }}><Calls lines={told.calls} /><Country /></HealthCard>
      {old && <button class="quiet" onClick={() => { void takeAway(old); shut() }}>{words.remove}</button>}
      {!old && before.length > 0 && (
        <Group title={words.earlier}>
          {before.map((one) => <Row key={one.id} name={details(one, now.value, local.value)} note={when(one.at, now.value, local.value)} act={recent.edit} onClick={() => open(`temperature/${one.id}`)} />)}
        </Group>
      )}
    </Sheet>
  )
}
