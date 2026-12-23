// The one line that may stand in the slot when nothing else does
import { isFeed, type Entry } from '../core/index.ts'
import type { News } from '../day/news.ts'
import { forOne } from './children.ts'
import { lower, oneOf, upper } from './entries.ts'
import { clockTime, many, type Local } from './time.ts'

export interface Told {
  nameOf: (person: number | undefined) => string
  baby: string
  whose?: (one: Entry) => string // With more than one child
  both?: string // Two who have their day together
  local: Local
  comfortable?: boolean // The room was, all night.
  country?: string | null
}

// "Ash changed Wren at 12:40."
export function meanwhile(entry: Entry, by: string, baby: string, local: Local, whose = ''): string {
  const at = clockTime(entry.at, local)
  if (entry.kind === 'diaper') return `${by} changed ${baby} at ${at}.`
  if (isFeed(entry.kind)) return `${by} fed ${baby} at ${at}.`
  if (entry.kind === 'sleep') return `${baby} fell asleep at ${at}.`
  return `${by} logged ${forOne(oneOf(entry), whose)} at ${at}.`
}

const numbers = ['no', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const counted = (n: number, one: string) => `${numbers[n] ?? n} ${one}${n === 1 ? '' : 's'}`

// "Two feeds, a change and a nap"
export function counts(entries: readonly Entry[]): string {
  const number = (is: (one: Entry) => boolean) => entries.filter(is).length
  const feeds = number((one) => isFeed(one.kind))
  const changes = number((one) => one.kind === 'diaper')
  const naps = number((one) => one.kind === 'sleep')
  const doses = number((one) => one.kind === 'medicine')
  const rest = entries.length - feeds - changes - naps - doses
  const all = ([[feeds, 'feed'], [changes, 'change'], [naps, 'nap'], [doses, 'dose', ' of medicine'], [rest, 'other thing']] as const)
    .flatMap(([n, one, of = '']) => (!n ? [] : n === 1 && one === 'other thing' ? ['something else'] : [counted(n, one) + of]))
  return upper(all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '')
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

export function newsWords(news: News, { nameOf, baby, whose = () => '', both, local, comfortable, country }: Told): NewsWords {
  const theirs = (one: Entry) => whose(one) || baby
  const by = (one: Entry) => nameOf(one.by) || 'Someone'
  switch (news.is) {
    case 'turn': return { words: news.turn.d.text ? `${by(news.turn)}: “${news.turn.d.text}”` : `${by(news.turn)} says it’s your turn.`, open: `turn/${news.turn.id}` }
    // The sheet behind it says the rest, and who says so: `sleepyFeed` in words/health.ts.
    case 'sleepy': return { words: `Feeling sleepy? Not on the ${country === 'GB' ? 'sofa' : 'couch'} or armchair.`, open: 'sleepy' }
    case 'latest': return { words: meanwhile(news.entry, by(news.entry), theirs(news.entry), local, whose(news.entry)), open: `entry/${news.entry.id}` }
    case 'slept': {
      const name = nameOf(news.by)
      const first = name ? `${name} had this one. ${counts(news.entries)}.` : `${counts(news.entries)} in the night.`
      return { words: comfortable && !name ? `${first} The room stayed comfortable.` : first, open: `away/${news.from}` }
    }
    case 'away': {
      const [one] = news.entries
      return one && news.entries.length === 1
        ? { words: meanwhile(one, by(one), theirs(one), local, whose(one)), open: `entry/${one.id}` }
        : { words: `While you were away: ${lower(counts(news.entries))}.`, open: `away/${news.from}` }
    }
    case 'back': return { words: 'Lovely to see you.' }
    case 'out': return { words: 'Been out? Add the day in one go.', open: 'catchup' }
    case 'pinned': return { words: news.note.note ?? '', open: `entry/${news.note.id}` }
    case 'letter': return { words: 'A letter has opened.', open: `letter/${news.letter.id}` }
    case 'heart': return { words: news.heart.d.text ? `${by(news.heart)}: “${news.heart.d.text}”` : `A heart from ${by(news.heart)}.`, open: `heart/${news.heart.id}` }
    case 'month': return { words: `${both ? `${both} are` : `${baby} is`} ${many(news.months, 'month')} old today. It’s all in the Book.`, book: true }
    case 'firstDay': return { words: news.day ? `Day ${news.day}. What to expect.` : 'The very first day. What to expect.', open: 'expect' }
    case 'settled': return { words: 'Is feeding settled? You can stop counting whenever you like.' }
    case 'thisDay': return { words: `${spanWords(news.months)}: ${lower(news.first.d.title ?? '')}.`, open: `entry/${news.first.id}` }
    case 'kind': return { words: kindWords[(news.day * 7) % kindWords.length]! }
  }
}
