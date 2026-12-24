// The one line that may stand in the slot when nothing else does
import { childrenOf, dayAt, isFeed, type Entry, type Kind } from '../core/index.ts'
import { countFeeds } from '../day/log.ts'
import type { News } from '../day/news.ts'
import { forOne } from './children.ts'
import { lower, oneOf, upper } from './entries.ts'
import { clockTime, many, type Local } from './time.ts'

export interface Told {
  nameOf: (person: number | undefined) => string
  itemOf?: (one: Entry) => string // What the family calls one of its own kinds
  baby: string
  whose?: (one: Entry) => string // With more than one child
  both?: string // Two who have their day together
  local: Local
  comfortable?: boolean // The room was, all night.
  country?: string | null
}

// "Ash changed Wren at 12:40."
export function meanwhile(entry: Entry, by: string, baby: string, local: Local, itemName = '', whose = ''): string {
  const at = clockTime(entry.at, local)
  if (entry.kind === 'diaper') return `${by} changed ${baby} at ${at}.`
  if (isFeed(entry.kind)) return `${by} fed ${baby} at ${at}.`
  if (entry.kind === 'sleep') return `${baby} fell asleep at ${at}.`
  return `${by} logged ${forOne(oneOf(entry, itemName), whose)} at ${at}.`
}

export const numbers = ['no', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const counted = (n: number, one: string) => `${numbers[n] ?? n} ${one}${n === 1 ? '' : 's'}`

// "Two feeds, a diaper, a nap and Vitamin D". Whatever has a name is called by it, so that nobody has to wonder.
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
    ...([[feeds, 'feed'], [of('diaper'), 'diaper'], [of('sleep'), 'nap']] as const).flatMap(([n, one]) => (n ? [counted(n, one)] : [])),
    ...[...named].map(([words, n]) => (n > 1 ? `${words} ${n === 2 ? 'twice' : `${numbers[n] ?? n} times`}` : words)),
  ]
  const shown = all.length > 4 ? [...all.slice(0, 3), `${numbers[all.length - 3]} other things`] : all
  return upper(shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}` : shown[0] ?? '')
}

// One a day, in turn. A kind friend who has washed up without mentioning it.
export const kindWords = [
  'The bin gets the diaper. You get the glory.',
  'They won’t remember today. They’ll be made of it.',
  'Cold tea still counts as tea.',
  'You’ve held them through another feed. Let your shoulders drop a little.',
  'Some days belong entirely to the people who lived them.',
  'The laundry will wait. It’s very good at it.',
  'Somebody small thinks you hung the moon.',
  'One sock is plenty.',
  'The journal can remember the minutes. You get to remember that little face.',
  'Half of looking after someone is staying. You stayed.',
  'That parcel came with no return address.',
  'Nobody has ever done this day before. You’re doing it anyway.',
  'Lunch can be toast. Toast is excellent.',
  'You know this baby better than any book does.',
  'Whoever put eleven snaps on a sleepsuit owes you an apology.',
  'Today needs very little from you beyond being here.',
  'There’s milk on your shoulder. It suits you.',
  'If you sang the same song forty times, it’s their favorite now.',
  'A long night makes a slow morning. Slow is fine.',
  'You can put the phone down now. It’s all written here.',
  'The house looks lived in. That’s because it is.',
  'They already know your voice from every other voice there is.',
  'Nothing on the list is as warm as the person asleep on you.',
  'You’ve learned a whole new person by heart.',
] as const

const spans: Record<number, string> = { 1: 'A month ago today', 2: 'Two months ago today', 3: 'Three months ago today', 6: 'Six months ago today', 12: 'A year ago today' }
const spanWords = (months: number) => spans[months] ?? `${upper(numbers[months / 12] ?? String(months / 12))} years ago today`

export interface NewsWords {
  words: string
  open?: string // The sheet behind it
  book?: boolean // It's in the Book.
}

export function newsWords(news: News, { nameOf, itemOf = () => '', baby, whose = () => '', both, local, comfortable, country }: Told): NewsWords {
  const theirs = (one: Entry) => whose(one) || baby
  const by = (one: Entry) => nameOf(one.by) || 'Someone'
  switch (news.is) {
    case 'turn': return { words: news.turn.d.text ? `${by(news.turn)}: “${news.turn.d.text}”` : `${by(news.turn)} says it’s your turn.`, open: `turn/${news.turn.id}` }
    // The sheet behind it says the rest, and who says so: `sleepyFeed` in words/health.ts.
    case 'sleepy': return { words: `Feeling sleepy? Not on the ${country === 'GB' ? 'sofa' : 'couch'} or armchair.`, open: 'sleepy' }
    case 'latest': return { words: meanwhile(news.entry, by(news.entry), theirs(news.entry), local, itemOf(news.entry), whose(news.entry)), open: `entry/${news.entry.id}` }
    case 'slept': {
      const name = nameOf(news.by)
      const first = name ? `${name} had this one. ${counts(news.entries, itemOf)}.` : `${counts(news.entries, itemOf)} in the night.`
      return { words: comfortable && !name ? `${first} The room stayed comfortable.` : first, open: `away/${news.from}` }
    }
    case 'away': {
      const [one] = news.entries
      return one && news.entries.length === 1
        ? { words: meanwhile(one, by(one), theirs(one), local, itemOf(one), whose(one)), open: `entry/${one.id}` }
        : { words: `${news.entries.every(({ by }) => by === one?.by) && one ? `${by(one)} logged` : 'While you were away:'} ${lower(counts(news.entries, itemOf))}.`, open: `away/${news.from}` }
    }
    case 'back': return { words: 'Lovely to see you.' }
    case 'out': return { words: 'Been out? Add the day in one go.', open: 'catchup' }
    case 'filling': return { words: `Clover is ${Math.floor(news.filled * 100)}% full.`, open: 'data' }
    case 'pinned': return { words: news.note.note ?? '', open: `entry/${news.note.id}` }
    case 'letter': return { words: news.toYou ? `A letter from ${by(news.letter)}.` : `A letter to ${news.letter.d.to || baby} has opened.`, open: `letter/${news.letter.id}` }
    case 'heart': return { words: news.heart.d.text ? `${by(news.heart)}: “${news.heart.d.text}”` : `A heart from ${by(news.heart)}.`, open: `heart/${news.heart.id}` }
    case 'taken': return { words: `${nameOf(news.turn.d.takenBy) || 'Someone'} has got it.`, open: `turn/${news.turn.id}` }
    case 'month': return { words: `${both ? `${both} are` : `${baby} is`} ${many(news.months, 'month')} old today. It’s all in the Book.`, book: true }
    case 'firstDay': return { words: news.day ? `Day ${news.day}. What to expect.` : 'The very first day. What to expect.', open: 'expect' }
    case 'settled': return { words: 'Is feeding settled? You can stop counting whenever you like.' }
    case 'thisDay': {
      const [then, one] = [spanWords(news.months), news.kept]
      if (one.kind === 'pressed') return { words: `${then}: ${one.d.text ? `“${one.d.text}”` : 'a day to remember.'}`, open: `keep/${dayAt(one.at, local.zone, 0).date}` }
      return one.kind === 'letter' ? { words: `${then}: a letter to ${one.d.to || baby}.`, open: `letter/${one.id}` } : { words: `${then}: ${lower(one.d.title ?? '')}.`, open: `first/${one.id}` }
    }
    case 'kind': return { words: kindWords[(news.day * 7) % kindWords.length]! }
  }
}
