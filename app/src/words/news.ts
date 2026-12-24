// The one line that may stand in the slot when nothing else does
import { childrenOf, dayAt, isFeed, type Entry, type Kind } from '../core/index.ts'
import { countFeeds } from '../day/log.ts'
import type { News } from '../day/news.ts'
import type { LookName } from '../ui/choices.ts'
import { forOne } from './children.ts'
import { lower, oneOf, upper } from './entries.ts'
import { pictureWords } from './looks.ts'
import { clockTime, many, monthAndDay, when, type Local } from './time.ts'

export interface Told {
  nameOf: (person: number | undefined) => string
  me?: number | undefined
  itemOf?: (one: Entry) => string // What the family calls one of its own kinds
  baby: string
  whose?: (one: Entry) => string // With more than one child
  both?: string // Two who have their day together
  now: number
  local: Local
  country?: string | null
}

// "Ash logged a wet diaper at 12:40 pm"
export const meanwhile = (entry: Entry, by: string, local: Local, itemName = '', whose = '') =>
  `${by} logged ${forOne(oneOf(entry, itemName), whose)} at ${clockTime(entry.at, local)}`

const counted = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

// "2 feeds, 1 diaper, 1 sleep and Vitamin D"
export function counts(entries: readonly Entry[], itemOf: Told['itemOf'] = () => ''): string {
  // What two of them had at once, each of them had.
  const each = [...new Set(entries.flatMap(childrenOf))].map((child) => entries.filter((one) => childrenOf(one).includes(child)))
  const sum = (count: (its: readonly Entry[]) => number) => each.reduce((all, its) => all + count(its), 0)
  const of = (kind: Kind) => sum((its) => its.filter((one) => one.kind === kind).length)
  const feeds = sum((its) => countFeeds(its.filter((one) => isFeed(one.kind)).sort((a, b) => a.at - b.at)))
  const named = new Map<string, number>()
  for (const one of entries) {
    if (isFeed(one.kind) || one.kind === 'diaper' || one.kind === 'sleep') continue
    const words = oneOf(one, itemOf(one))
    named.set(words, (named.get(words) ?? 0) + 1)
  }
  const all = [
    ...([[feeds, 'feed'], [of('diaper'), 'diaper'], [of('sleep'), 'sleep']] as const).flatMap(([n, one]) => (n ? [counted(n, one)] : [])),
    ...[...named].map(([words, n]) => (n > 1 ? `${words} (${n} times)` : words)),
  ]
  const shown = all.length > 4 ? [...all.slice(0, 3), 'more'] : all
  return upper(shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}` : shown[0] ?? '')
}

const spanWords = (months: number) => `${months % 12 ? many(months, 'month') : many(months / 12, 'year')} ago today`

export interface NewsWords {
  words: string
  open?: string // The sheet behind it
  pin?: boolean // Somebody pinned it.
  book?: boolean // It's in the Book.
}

export const pinned = { title: 'Pinned to Today', none: 'No pinned notes' }
// "Note from Ash, Dec 13". Whose it is comes with more than one child. Without `now`, the day isn't said.
export function noteFrom(one: Entry<'note'>, { nameOf, me, whose = () => '', now, local }: Pick<Told, 'nameOf' | 'me' | 'whose' | 'local'> & { now?: number }): string {
  const from = one.by === me ? '' : nameOf(one.by)
  const then = dayAt(one.at, local.zone, 0).date
  const day = now === undefined || then === dayAt(now, local.zone, 0).date ? '' : `, ${monthAndDay(then, local, 'short')}`
  return `${forOne(from ? `Note from ${from}` : 'Your note', whose(one))}${day}`
}

export function newsWords(news: News, { nameOf, me, itemOf = () => '', baby, whose = () => '', both, now, local, country }: Told): NewsWords {
  const by = (one: Entry) => nameOf(one.by) || 'Someone'
  const since = (then: number) => `since ${when(then, now, local)}`
  switch (news.is) {
    case 'turn': return { words: `${by(news.turn)} asked you to take over at ${clockTime(news.turn.at, local)}${news.turn.d.text ? `: “${news.turn.d.text}”` : ''}`, open: `turn/${news.turn.id}` }
    case 'newPhone': return { words: `New phone added${nameOf(news.person) && ` for ${nameOf(news.person)}`}`, open: 'settings/people' }
    // The sheet behind it says the rest, and who says so: `sleepyFeed` in words/health.ts.
    case 'sleepy': return { words: `Avoid feeding on a ${country === 'GB' ? 'sofa' : 'couch'} or armchair when tired`, open: 'sleepy' }
    case 'latest': return { words: meanwhile(news.entry, by(news.entry), local, itemOf(news.entry), whose(news.entry)), open: `entry/${news.entry.id}` }
    case 'slept': {
      const name = nameOf(news.by)
      const first = `Last night${name ? `, logged by ${name}` : ''}: ${lower(counts(news.entries, itemOf))}`
      return { words: first, open: `away/${news.from}` }
    }
    case 'away': {
      const [one] = news.entries
      return one && news.entries.length === 1
        ? { words: meanwhile(one, by(one), local, itemOf(one), whose(one)), open: `entry/${one.id}` }
        : { words: one && news.entries.every(({ by }) => by === one.by) ? `${by(one)} logged ${lower(counts(news.entries, itemOf))} ${since(news.from)}` : `Logged ${since(news.from)}: ${lower(counts(news.entries, itemOf))}`, open: `away/${news.from}` }
    }
    case 'out': return { words: `Add past entries ${since(news.from)}`, open: 'catchup' }
    case 'filling': return { words: `Clover box storage is ${Math.floor(news.filled * 100)}% full`, open: 'data' }
    case 'written': case 'pinned': {
      const [one, ...more] = news.notes
      if (more.length) return { pin: true, words: `${news.notes.length} pinned notes: ${news.notes.map(({ note }) => `“${note}”`).join(', ')}`, open: 'pinned' }
      return { ...(one!.d.pinned && { pin: true }), words: `${noteFrom(one!, { nameOf, me, whose, now, local })}: “${one!.note}”`, open: `entry/${one!.id}` }
    }
    case 'picture': return { words: pictureWords[news.look as LookName].note }
    case 'letter': return { words: news.toYou ? `New letter from ${by(news.letter)}` : `Letter to ${news.letter.d.to || baby} is ready to open`, open: `letter/${news.letter.id}` }
    case 'heart': return { words: `${by(news.heart)} sent you a heart${news.heart.d.text ? `: “${news.heart.d.text}”` : ''}`, open: `heart/${news.heart.id}` }
    case 'taken': return { words: `${nameOf(news.turn.d.takenBy) || 'Someone'} took over at ${clockTime(news.turn.d.takenAt!, local)}`, open: `turn/${news.turn.id}` }
    case 'month': return { words: `${both ? `${both} are` : `${baby} is`} ${many(news.months, 'month')} old today`, book: true }
    case 'firstDay': return { words: news.day ? `Day ${news.day}: what to expect` : 'First day: what to expect', open: 'expect' }
    case 'thisDay': {
      const [then, one] = [spanWords(news.months), news.kept]
      if (one.kind === 'pressed') return { words: `${then}: ${one.d.text ? `“${one.d.text}”` : 'a day you saved'}`, open: `keep/${dayAt(one.at, local.zone, 0).date}` }
      return one.kind === 'letter' ? { words: `${then}: a letter to ${one.d.to || baby}`, open: `letter/${one.id}` } : { words: `${then}: ${lower(one.d.title ?? '')}`, open: `first/${one.id}` }
    }
  }
}
