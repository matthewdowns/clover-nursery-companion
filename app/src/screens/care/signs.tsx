// When to call the doctor, or an ambulance: everything in one place, for whoever is with the child. A helper's phone has it too.
import { onlyName, several } from '../../children.ts'
import type { Child } from '../../core/index.ts'
import { children, clover, family, local, now } from '../../state.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { signs } from '../../words/care.ts'
import { nameFor } from '../../words/children.ts'
import { cardMonths, coloursWorthACall, diaperCard, emergencySigns, newbornSigns, temperatureCard, type Told } from '../../words/health.ts'
import { daysOld } from './diaper.ts'
import { CallDoctor, Country, From, HealthCard } from './told.tsx'

// The page has every number once, and says at its end where everything is from.
const bare = (one: Told): Told => ({ ...one, calls: [], from: [] })

// Children for whom the cards say the same share them. Where they differ, a card says whose it is, and the youngest comes first.
function byAge(make: (name: string, one?: Child) => readonly Told[]) {
  const months = (one?: Child) => cardMonths(one, now.value, local.value)
  const all = (children.value.length ? children.value : [undefined]).map((one) => ({ one, name: one && several.value ? nameFor(one) : onlyName.value, same: JSON.stringify(make('', one)) }))
    .sort((a, b) => months(a.one) - months(b.one))
  return [...new Set(all.map(({ same }) => same))].flatMap((same) => {
    const its = all.filter((one) => one.same === same)
    const whose = its.length < all.length ? its.map(({ name }) => name).join(', ') : ''
    return make(its.length > 1 ? '' : its[0]!.name, its[0]!.one).map((told) => ({ told, whose }))
  })
}

export function Signs() {
  const { country, feeds } = family.value
  const first = emergencySigns(country, onlyName.value)
  const rest = [
    ...byAge((name, one) => {
      const months = cardMonths(one, now.value, local.value)
      return [...newbornSigns(country, months, name, feeds === 'tube'), temperatureCard(country, months, name, clover.units.value.temperature)]
    }),
    ...byAge((name, one) => [diaperCard(country, name, daysOld(one))]),
    { told: coloursWorthACall(country), whose: '' },
  ]
  const from = [...new Set([...first, ...rest.map(({ told }) => told)].flatMap((one) => one.from))]
  return (
    <Sheet title={signs} kind="care urgent">
      <Country />
      {first.map((one) => <HealthCard key={one.lead} told={{ ...one, from: [] }} list />)}
      <div class="calls"><CallDoctor /></div>
      {rest.map(({ told, whose }) => <HealthCard key={whose + told.lead} title={whose} told={bare(told)} />)}
      <From from={from} />
    </Sheet>
  )
}
