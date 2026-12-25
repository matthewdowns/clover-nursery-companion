// When to call the doctor, or an ambulance: everything in one place, for whoever is with the child. A helper's phone has it too.
import { children, clover, family, local, now } from '../../state.ts'
import { Call, Unreviewed } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { controls } from '../../words/controls.ts'
import { signs } from '../../words/care.ts'
import { nameFor } from '../../words/children.ts'
import { cardMonths, coloursWorthACall, diaperCard, emergencySigns, newbornSigns, temperatureCard, type Told } from '../../words/health.ts'
import { daysOld } from './diaper.ts'
import { late, type Late } from '../helper/late.ts'
import { CallDoctor, Country, From, HealthCard } from './told.tsx'

// The page has every number once, and says at its end where everything is from.
const bare = (one: Told): Told => ({ ...one, calls: [], from: [] })

// Children for whom the cards say the same share them. Where they differ, a card says whose it is, and the youngest comes first.
type Child = Late['children'][number]
function byAge(children: readonly Child[], make: (name: string, one?: Child) => readonly Told[]) {
  const months = (one?: Child) => cardMonths(one, now.value, local.value)
  const all = (children.length ? children : [undefined]).map((one) => ({ one, name: one ? (children.length > 1 ? nameFor(one) : one.name) : '', same: JSON.stringify(make('', one)) }))
    .sort((a, b) => months(a.one) - months(b.one))
  return [...new Set(all.map(({ same }) => same))].flatMap((same) => {
    const its = all.filter((one) => one.same === same)
    const whose = its.length < all.length ? its.map(({ name }) => name).join(', ') : ''
    return make(its.length > 1 ? '' : its[0]!.name, its[0]!.one).map((told) => ({ told, whose }))
  })
}

export function Signs() {
  // What a helper's phone kept, once their time is over
  const kept = late.value
  const { country, feeds, children: all, scale } = kept ?? { ...family.value, children: children.value, scale: clover.units.value.temperature }
  const first = emergencySigns(country, all.length > 1 ? '' : all[0]?.name)
  const rest = [
    ...byAge(all, (name, one) => {
      const months = cardMonths(one, now.value, local.value)
      return [...newbornSigns(country, months, name, feeds === 'tube'), temperatureCard(country, months, name, scale)]
    }),
    ...byAge(all, (name, one) => [diaperCard(country, name, daysOld(one))]),
    { told: coloursWorthACall(country), whose: '' },
  ]
  const from = [...new Set([...first, ...rest.map(({ told }) => told)].flatMap((one) => one.from))]
  return (
    <Sheet page title={signs} kind="care urgent">
      <Unreviewed more={country === 'US' && all.length > 0 && all.every((one) => cardMonths(one, now.value, local.value) < 3) && controls.forWhom} />
      <Country />
      {first.map((one) => <HealthCard key={one.lead} told={{ ...one, from: [] }} list marked />)}
      <div class="calls">{kept ? kept.calls.map(({ words, phone }) => <Call key={phone + words} name={words} number={phone} note={phone} />) : <CallDoctor />}</div>
      {rest.map(({ told, whose }) => <HealthCard key={whose + told.lead} title={whose} told={bare(told)} marked />)}
      <From from={from} />
    </Sheet>
  )
}
