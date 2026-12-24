// Temperature: digits, and right under them what the doctors say for the baby's age, whatever the number is.
// Then how it was taken, and the rest of the card.
import { useEffect, useState } from 'preact/hooks'
import { childOf, logWith, nameWith, several } from '../../children.ts'
import { readTemperature } from '../../core/index.ts'
import { clover, family, local, now } from '../../state.ts'
import { Icon } from '../../ui/icons.tsx'
import { Choice, Group, Row } from '../../ui/kit.tsx'
import { Pad, useTyped } from '../../ui/pad.tsx'
import { open, shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView, ItsChild } from '../../ui/whose.tsx'
import * as words from '../../words/care.ts'
import { forOne } from '../../words/children.ts'
import { details } from '../../words/entries.ts'
import { cardMonths, temperatureCard } from '../../words/health.ts'
import { when } from '../../words/time.ts'
import { other } from '../today/acts.ts'
import { change, takeAway } from './acts.ts'
import { fits, inRange, isWhole, pointed, range, type Scale } from './reading.ts'
import { Calls, Country, HealthCard } from './told.tsx'
import { At } from './when.tsx'

type Way = (typeof words.ways)[number][0]
const week = 7 * 86400

export function Temperature({ id }: { id: string }) {
  const entry = clover.entries.value.get(id)?.entry
  const old = entry?.kind === 'temperature' ? entry : undefined
  const [unit, setUnit] = useState<Scale>(old?.d.unit ?? clover.units.value.temperature)
  const [typed, press] = useTyped(fits[unit], old?.d.value?.toFixed(1))
  const [how, setHow] = useState(old?.d.how === 'unknown' ? undefined : old?.d.how)
  const [at, setAt] = useState(old?.at)
  const [folded, setFolded] = useState(!!old)

  const shown = pointed(typed, unit)
  const read = readTemperature(shown)
  const value = 'value' in read && inRange(read.value, unit) ? read.value : undefined
  const slipped = value === undefined && !!typed && isWhole(typed, unit)
  const [its, name] = [childOf(old), nameWith(old)]
  const whose = several.value ? name : ''
  const months = cardMonths(its, now.value, local.value)
  const before = logWith(old).others.filter((one) => one.kind === 'temperature' && one.id !== id && one.at <= now.value && now.value - one.at < week).reverse().slice(0, 5)

  // Once there's a digit after the point the pad has done its work. It waits a moment, so that a second tap still lands on it.
  const complete = value !== undefined && /\.\d/.test(shown)
  useEffect(() => {
    const wait = complete && setTimeout(() => setFolded(true), 350)
    return () => clearTimeout(wait || undefined)
  }, [typed])

  const told = temperatureCard(family.value.country, months, name, unit)
  const save = () => {
    if (value === undefined) return
    const d = { value, unit, how: how ?? ('unknown' as const) }
    if (old) void change(old.id, { ...(at === undefined ? {} : { at }), d })
    else void other({ kind: 'temperature', ...(at === undefined ? {} : { at }), d })
    shut()
  }
  const number = <>{shown || <span class="none">0.0</span>}</> // Never an example: somebody could take it for a reading

  return (
    <Sheet
      title={old && !whose ? words.changeReading : forOne(words.temperature, whose)} kind="care temperature"
      foot={<button class="wide chief" disabled={value === undefined} onClick={save}>{forOne(`${words.save}${value === undefined ? '' : ` ${value.toFixed(1)} °${unit}`}`, whose)}</button>}
    >
      {old ? <ItsChild entry={old} /> : <InView />}
      <div class="reading">
        {folded ? <button class="typed" aria-label={`${shown}. ${words.changeDigits}`} onClick={() => setFolded(false)}>{number}</button> : <p class="typed" aria-live="polite">{number}</p>}
        <button class="half" aria-label={words.otherScale(unit)} onClick={() => setUnit(unit === 'C' ? 'F' : 'C')}>°{unit}<Icon name="switch" size={16} width={2.2} /></button>
        {slipped && <p class="aside" role="status">{words.range(...range[unit], unit)}</p>}
        <p class="fever">{told.lead}</p>
      </div>
      <div class={`padfold ${folded ? 'folded' : ''}`} inert={folded}><div><Pad press={press} point /></div></div>
      {folded && <Calls lines={told.calls} />}
      <Choice<Way>
        title={words.howTaken} value={how} options={words.ways.map(([value, name]) => ({ value, name }))}
        onChange={(way) => { setHow(way); if (value !== undefined) setFolded(true) }} none={() => setHow(undefined)}
      />
      <At at={at} onChange={setAt} />
      <HealthCard told={{ ...told, lead: '', calls: folded ? [] : told.calls }} doctor={!folded}><Country /></HealthCard>
      {old && <button class="quiet" onClick={() => { void takeAway(old); shut() }}>{words.remove}</button>}
      {!old && before.length > 0 && (
        <Group title={words.earlier}>
          {before.map((one) => <Row key={one.id} name={details(one, now.value, local.value)} value={when(one.at, now.value, local.value)} onClick={() => open(`temperature/${one.id}`)} />)}
        </Group>
      )}
    </Sheet>
  )
}
