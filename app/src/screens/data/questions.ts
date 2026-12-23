// How far a backup is, and what only a person can say about it. Who somebody in it is on this Clover, if that isn't plain:
// one question for each. And when something ended that was still going.
import { childOf, personOf, type Choices, type Entry, type Ready, type Restoring } from '../../core/index.ts'

// How many of the entries that were missing are back. Only what Clover said it took counts, and not how far it is through the
// file: most of that may have been here before. `fresh` is how many were missing, and `adds` that with the names and
// settings, which go first. After a reload nobody knows which is which.
export const backBy = ({ tally }: Pick<Restoring, 'tally'>, plan?: { fresh: number; adds: number }) =>
  (plan ? Math.max(0, tally.added - (plan.adds - plan.fresh)) : tally.added)

interface Someone {
  number: number
  name: string
}
export interface Question {
  who: 'you' | 'people' | 'children'
  name: string // Of the one in the file it's about
  options: Someone[]
  answer: (number: number | 'none') => Choices // Every choice so far, with this one
}

// Those on Clover, not those this phone knows: it may have found another Clover.
const namedIn = (here: Ready['here'], kind: 'person' | 'child') =>
  [...here.entries.values()].flatMap((one): Someone[] => {
    if (one.removed || one.kind !== kind) return []
    const { number, name } = one.kind === 'person' ? personOf(one) : childOf(one as Entry<'child'>)
    return name ? [{ number, name }] : []
  })

export function nextQuestion({ askYou, people, children, here }: Pick<Ready, 'askYou' | 'people' | 'children' | 'here'>, choices: Choices): Question | undefined {
  const named = people.filter((one) => one.name)
  if (askYou && choices.you === undefined && named.length) {
    return { who: 'you', name: '', options: named.map(({ from, name }) => ({ number: from, name })), answer: (number) => ({ ...choices, you: number === 'none' ? 0 : number }) }
  }
  for (const [who, all, kind] of [['children', children, 'child'], ['people', people, 'person']] as const) {
    const taken = new Set(all.filter((one) => one.toName).map((one) => one.to))
    const options = namedIn(here, kind).filter((one) => !taken.has(one.number))
    // Someone else has their number, and there's somebody here whom nobody in the file is.
    const one = all.find(({ why, from, name }) => name && (why === 'moved' || why === 'full') && choices[who]?.[from] === undefined)
    if (one && options.length) {
      return { who, name: one.name, options, answer: (number) => ({ ...choices, [who]: { ...choices[who], [one.from]: number === 'none' ? 'new' : number } }) }
    }
  }
  return undefined
}

const lengths = [15, 30, 60, 120, 240, 480] // Minutes

// The ends it can have had: after its last side began, and not still to come
export function endsOf(one: Entry, now: number): { minutes: number; end: number }[] {
  const sides = one.kind === 'breast' ? one.d.sides ?? [] : []
  const least = Math.max(one.at, ...sides.map((side) => side.end ?? side.at))
  return lengths.map((minutes) => ({ minutes, end: one.at + minutes * 60 })).filter(({ end }) => end > least && end <= now)
}
