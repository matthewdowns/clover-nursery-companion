// For the card beside a diaper: whose it is, and how many days old they are. In the first days there are only a few wet
// ones, so when to call goes by that.
import { childOf, nameWith } from '../../children.ts'
import { childrenOf, type Child, type Entry } from '../../core/index.ts'
import { local, now } from '../../state.ts'
import { ageAt } from '../../words/time.ts'

export const daysOld = (one?: Pick<Child, 'born'>) => (one?.born ? ageAt(one.born, now.value, local.value).days : undefined)
export const nameAndDays = (entry: Entry) => [childrenOf(entry).length > 1 ? '' : nameWith(entry), daysOld(childOf(entry))] as const
