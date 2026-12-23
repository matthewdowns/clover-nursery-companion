// More than one child: their names, and whose something is
import type { Child } from '../core/index.ts'

export const nameFor = ({ name, number }: Pick<Child, 'name' | 'number'>) => name || `Baby ${number}`

// "Wren and Lark"
export const together = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '')

// "Wren’s"
export const of = (name: string) => `${name}’s`

export const forAll = (count: number) => (count > 2 ? 'All of them' : 'Both')
export const forOne = (what: string, name: string) => (name ? `${what} for ${name}` : what)
export const aBaby = 'a baby' // Where it could be either of them
export const whoseIsIt = 'Whose it is'
export const whomToSee = 'Which child'

// Each had a feed or a sleep going, and they had been mixed up.
export const theyTraded = (one: string, other: string, asleep: boolean) => `${one} and ${other} traded ${asleep ? 'sleeps' : 'feeds'}.`
export const eachHad = (amount: string) => `${amount} each`

// ---- Another child ----

export const another = 'Another child'
export const addThem = (name: string) => `Add ${name || 'them'}`
export const nameIs = 'Name'
export const theyAre = { here: 'They’re here', waiting: 'Still waiting' }
export const noDayYet = 'Pick the day first.'

// ---- Two who look alike ----

export const tellApart = 'How do you tell them apart?'
export const markOf = (name: string) => `${name} has`
export const markHints = ['Green hat', 'Yellow hat']
export const markNote = 'Whoever helps you sees it under their names.'
