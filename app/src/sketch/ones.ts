// SKETCH, to be thrown away: what each child's part of Today says, and the taps that say whose they are.
import { computed } from '@preact/signals'
import type { Entry } from '../core/index.ts'
import { during, lastOf, sideOf } from '../day/log.ts'
import { back, child, children, family, hereOf, lookAt, say } from '../state.ts'
import { amount, lower, sideWords } from '../words/entries.ts'
import { ago, long, since, whenPiece, inWords } from '../words/time.ts'
import { diaperTile, feedSay, sleepTile, type FeedButton, type Here } from '../words/today.ts'

const names = new URLSearchParams(location.search).get('names')?.split(',') // A helper can't rename a child, so pictures do it here.
export const idea = Number(new URLSearchParams(location.search).get('idea')) || 0

export interface News {
  running: boolean // Feeding right now
  asleep: boolean
  does: string // "is feeding", "fed"
  time: string // "12 min", "2 h 10 min ago"
  brief: string // "12 min", "2 h 10"
  how: string // "right side"
}
function newsOf(here: Here): News {
  const { log, now, local } = here
  const asleep = !!during(log.sleeps, now)
  const one = during(log.feeds, now) ?? lastOf(log.feeds, now)
  if (!one) return { running: false, asleep, does: '', time: 'Nothing yet', brief: '', how: '' }
  const side = sideOf(one)
  const how = one.kind === 'breast' ? (side ? lower(sideWords[side]) : '') : `${amount(one.d.ml, local)} bottle`
  const minutes = since(one.at, now)
  const running = !!during(log.feeds, now)
  if (running) return { running, asleep, does: 'is feeding', time: long(minutes ?? 0), brief: long(minutes ?? 0), how }
  const time = minutes === undefined ? inWords([whenPiece(one.at, now, local)]) : ago(minutes)
  return { running, asleep, does: 'fed', time, brief: minutes === undefined ? time : long(minutes).replace(/( h \d+) min$/, '$1'), how }
}

export const ones = computed(() => children.value.map((one, i) => {
  const here = hereOf(one.number)
  return {
    number: one.number, name: names?.[i] ?? (one.name || 'Baby'), here, inView: one.number === child.value?.number, news: newsOf(here), feeds: feedSay(here, family.value),
    diaper: diaperTile(here), sleep: sleepTile(here),
  }
}))
export type One = (typeof ones.value)[number]
export const mine = computed(() => ones.value.find((one) => one.inView)!)
export const others = computed(() => ones.value.filter((one) => !one.inView))

// Whatever is logged turns the screen to whoever it was for.
export const by = (one: One, act: () => unknown) => () => { lookAt(one.number); void act() }

// "Feed Wren" and "Left side", or "Stop Lark’s feed" and "Right side, 12 min"
export function feedWordsFor(one: One, main: FeedButton) {
  if (main.act === 'stop') return { title: `Stop ${one.name}’s feed`, small: main.small ?? '' }
  if (main.act === 'left' || main.act === 'right') return { title: `Feed ${one.name}`, small: main.act === 'left' ? 'Left side' : 'Right side' }
  return { title: `Feed ${one.name}`, small: [main.rest, lower(main.small ?? '')].filter(Boolean).join(', ') }
}

// The sentence with the name in it
export const lead = computed(() => {
  const { lead: does, time } = say.value
  const { name } = mine.value
  if (back.value > 0.01 || time) return { name, rest: does && `, ${lower(does)}` }
  return { name, rest: does === 'Feeding' ? ' is feeding' : does === 'Fed' ? ' fed' : does ? ` ${lower(does)}` : '' }
})
export type { Entry }
