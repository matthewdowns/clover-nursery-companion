// How the family does things, in their own words. A helper reads it on their page, and for a day after their time is over.
import type { ComponentChildren } from 'preact'
import type { Card } from '../../core/index.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { lost } from '../../words/entry.ts'
import { sleepCard, type Country } from '../../words/health.ts'
import { cardsFor, helper, notesFrom, tellsSleep } from '../../words/helper.ts'
import { From } from '../care/told.tsx'
import { late } from './late.ts'

const Cards = ({ cards }: { cards: readonly Card[] }) => cardsFor(cards).map(({ title: name, text }, i) => <div key={i} class={text.length < 150 && !i ? 'howto short' : 'howto'}>{name && <h3>{name}</h3>}{text && <p>{text}</p>}</div>)

export function HowTo({ cards, parents, country, until }: { cards: readonly Card[]; parents: readonly string[]; country: Country; until: ComponentChildren }) {
  const sleep = tellsSleep(cards) ? undefined : sleepCard(country)
  return (
    <>
      {sleep && <section><h2>{helper.sleep}</h2>{until}<div class="howto short"><p>{sleep.lead}</p></div>{sleep.lines.map((one) => <p key={one}>{one}</p>)}<From from={sleep.from} /></section>}
      {cards.length > 0 && <section><h2>{notesFrom(parents)}</h2>{!sleep && until}<Cards cards={cards} /></section>}
    </>
  )
}

export const Notes = () => <Sheet title={late.value ? notesFrom(late.value.parents) : lost.title} kind="notes">{late.value ? <Cards cards={late.value.cards} /> : <p class="aside">{lost.gone}</p>}</Sheet>
