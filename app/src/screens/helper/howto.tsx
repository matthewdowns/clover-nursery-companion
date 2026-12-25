// How the family does things, in their own words. A helper reads it from their page, and for a day after their time is over.
import type { Card } from '../../core/index.ts'
import { howToOf } from '../../core/index.ts'
import { clover, family } from '../../state.ts'
import { Card as Slip, Unreviewed } from '../../ui/kit.tsx'
import { Sheet } from '../../ui/sheet.tsx'
import { lost } from '../../words/entry.ts'
import { sleepCard } from '../../words/health.ts'
import { cardsFor, helper, notesFrom, tellsSleep } from '../../words/helper.ts'
import { From } from '../care/told.tsx'
import { contacts } from './calls.tsx'
import { late } from './late.ts'

const Cards = ({ cards }: { cards: readonly Card[] }) => <>{cardsFor(cards).map(({ title: name, text }, i) => <Slip key={i} title={name}>{text && <p>{text}</p>}</Slip>)}</>

export const cards = () => howToOf(clover.single('howTo'))
export const parents = () => contacts.value.parents.flatMap((one) => one.name || [])

// Until the family writes how their baby sleeps, a health text says it. That one isn't from them.
function Sleep() {
  const { lead, lines, from } = sleepCard(family.value.country)
  return <Slip title={helper.sleep}><Unreviewed small /><p><b>{lead}</b></p>{lines.map((one) => <p key={one}>{one}</p>)}<From from={from} /></Slip>
}

export function Notes() {
  const [kept, all] = [late.value, cards()]
  if (kept) return <Sheet page title={notesFrom(kept.parents)} kind="notes"><Cards cards={kept.cards} /></Sheet>
  if (clover.state.value.you?.role !== 'helper') return <Sheet page title={lost.title} kind="notes"><p class="aside">{lost.gone}</p></Sheet>
  return <Sheet page title={all.length ? notesFrom(parents()) : helper.sleep} kind="notes">{!tellsSleep(all) && <Sleep />}<Cards cards={all} /></Sheet>
}
