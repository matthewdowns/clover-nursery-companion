// When to call the doctor, or an ambulance: everything in one place, for whoever is with the child. A helper's phone has it too.
import { onlyName, several } from '../../children.ts'
import type { Family } from '../../core/index.ts'
import { children, clover, family, local, now } from '../../state.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { signs } from '../../words/care.ts'
import { nameFor } from '../../words/children.ts'
import { cardMonths, coloursWorthACall, diaperCard, emergencySigns, newbornSigns, temperatureCard, type Told } from '../../words/health.ts'
import { CallDoctor, Country, From, HealthCard } from './told.tsx'

// The page has every number once, and says at its end where everything is from.
const bare = (one: Told): Told => ({ ...one, calls: [], from: [] })

// Children of the same age share their cards. Where the ages differ, a card says whose it is, and the youngest comes first.
function byAge({ country, feeds }: Family) {
  const { temperature: scale } = clover.units.value
  const all = children.value.length ? children.value : [undefined]
  const cards = all.map((one) => {
    const [months, name] = [cardMonths(one, now.value, local.value), one && several.value ? nameFor(one) : onlyName.value]
    const made = (called: string) => [...newbornSigns(country, months, called, feeds === 'tube'), temperatureCard(country, months, called, scale)]
    return { name, months, made, same: JSON.stringify(made('')) }
  }).sort((a, b) => a.months - b.months)
  return [...new Set(cards.map((one) => one.same))].map((same) => {
    const its = cards.filter((one) => one.same === same)
    return { told: its[0]!.made(its.length > 1 ? '' : its[0]!.name), whose: its.length < cards.length ? its.map((one) => one.name).join(', ') : '' }
  })
}

export function Signs() {
  const { country } = family.value
  const [first, ages, rest] = [emergencySigns(country, onlyName.value), byAge(family.value), [diaperCard(country), coloursWorthACall(country)]]
  const from = [...new Set([...first, ...ages.flatMap((one) => one.told), ...rest].flatMap((one) => one.from))]
  return (
    <Sheet title={signs} kind="care urgent">
      <Country />
      {first.map((one) => <HealthCard key={one.lead} told={{ ...one, from: [] }} list />)}
      <div class="calls"><CallDoctor /></div>
      {ages.map(({ told, whose }) => told.map((one, i) => <HealthCard key={whose + one.lead} title={whose} told={bare(one)} list={i < told.length - 1 && !one.signs} />))}
      {rest.map((one) => <HealthCard key={one.lead} told={bare(one)} />)}
      <From from={from} />
    </Sheet>
  )
}
