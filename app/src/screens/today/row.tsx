// An entry in a list, as on Today: its sign, what it was, when and who logged it. A tap opens it. A timer that runs is ended here.
import type { ComponentChildren } from 'preact'
import { nameOfChild, several } from '../../children.ts'
import { childrenOf, type Entry, type Kind } from '../../core/index.ts'
import { isFamilys, isTheirs } from '../../day/log.ts'
import { canChange, clover, items, local, me, nameOf, now } from '../../state.ts'
import { Icon, type IconName } from '../../ui/icons.tsx'
import { open } from '../../ui/route.ts'
import { together } from '../../words/children.ts'
import { sentWords } from '../../words/days.ts'
import { notThere, recent, rowSay } from '../../words/log.ts'
import { others } from '../us/who.ts'
import { stop } from './acts.ts'

export const signs: Partial<Record<Kind, IconName>> = {
  breast: 'drop', bottle: 'bottle', tube: 'drop', diaper: 'diaper', sleep: 'moon', pump: 'pump', solids: 'solids', medicine: 'medicine', temperature: 'temperature', bath: 'bath', tummy: 'tummy', custom: 'own',
}
const more: Partial<Record<Kind, IconName>> = { note: 'note', growth: 'growth', first: 'heart', visit: 'calendar', photo: 'photo', heart: 'heart', turn: 'switch', letter: 'letter' }

// Milk is measured once the pump is off, so that's asked right away.
export async function endTimer(one: Entry) {
  const done = await stop(one)
  if (done?.ok && one.kind === 'pump') open(`pump/${one.id}/left`)
}

// What the parents sent each other. It has no part in any sum.
export type Sent = Entry<'heart' | 'turn'>
export const isSent = (one: Entry): one is Sent => !one.removed && (one.kind === 'heart' || one.kind === 'turn')
// "Heart from Ash", or "You asked Ash to take over" with whether it was accepted
export const sentSay = (one: Sent) => sentWords(one, isTheirs(one, me.value) ? nameOf(one.by) : '', together(others.value.map(({ name }) => name)), local.value)

// Whoever gave a medicine, or logged anything else. What Clover doesn't have yet is from this phone.
const byOf = (one: Entry) => nameOf((one.kind === 'medicine' ? one.d.givenBy : undefined) ?? (one.rev ? one.by : me.value))
export function saysOf(one: Entry, inDay = false, by = byOf(one)): { title: string; small: string } {
  const said = rowSay(one, now.value, local.value, one.kind === 'custom' ? items.value.find(({ id }) => id === one.d.what)?.name : '', by, inDay)
  if (!isSent(one)) return said
  const [title, more] = sentSay(one)
  return { title, small: [rowSay(one, now.value, local.value, '', '', inDay).small, more].filter(Boolean).join(', ') }
}

interface Props {
  one: Entry
  inDay?: boolean // Its page says which day it was.
  says?: { title: string; small: string }
  said?: readonly string[] // What somebody wrote in it
  mark?: (text: string) => ComponentChildren // Shows what was looked for.
  lit?: boolean
  onClick?: () => void // In place of its own page
}
export function EntryRow({ one, inDay, says = saysOf(one, inDay), said = [], mark = (text) => text, lit = false, onClick }: Props) {
  const state = notThere[clover.entries.value.get(one.id)?.save ?? 'saved']
  const both = several.value && !isFamilys(one) && childrenOf(one).length > 1 ? together(childrenOf(one).map(nameOfChild)) : ''
  // A feed and a sleep have their End on the card above.
  const ends = !onClick && one.running && one.kind !== 'sleep' && one.kind !== 'breast' && one.kind !== 'bottle' && one.kind !== 'tube' && canChange(one)
  return (
    <li data-id={one.id} class={lit ? 'lit' : ''}>
      <button aria-haspopup={onClick ? undefined : 'dialog'} onClick={onClick ?? (() => open(`${isSent(one) ? one.kind : 'entry'}/${one.id}`))}>
        <i class={`round-sign ${one.kind}`}><Icon name={signs[one.kind] ?? more[one.kind] ?? 'note'} /></i>
        <span>
          <b>{mark(says.title)}</b> {said.map((text) => <q key={text} class={text.length > 120 ? 'long' : ''}>{mark(text)} </q>)}
          <small>{mark(says.small)}{both && `, for ${both}`}{state && <> <strong>{state}</strong></>}</small>
        </span>
        {!ends && (onClick || isSent(one) ? <Icon name="later" size={18} width={2.2} /> : <em>{recent.edit}</em>)}
      </button>
      {ends && <button class="stops" aria-label={recent.endOf(says.title)} onClick={() => void endTimer(one)}>{recent.end}</button>}
    </li>
  )
}
