// More than one child: their names, and whose something is
import type { Child } from '../core/index.ts'

export const nameFor = ({ name, number }: Pick<Child, 'name' | 'number'>) => name || `Baby ${number}`

// "Wren and Lark"
export const together = (names: readonly string[], and = 'and') => (names.length > 1 ? `${names.slice(0, -1).join(', ')} ${and} ${names.at(-1)}` : names[0] ?? '')

// "Wren’s"
export const of = (name: string) => `${name}’s`

export const forAll = (names: readonly string[]) => (names.length > 2 ? `All ${names.length}` : together(names))
export const forOne = (what: string, name: string) => (name ? `${what} for ${name}` : what)
export const aBaby = 'a baby' // Where it could be either of them
export const whoseIsIt = 'Baby'
export const whomToSee = 'Baby'

// Each had a feed or a sleep going, and they had been mixed up.
export const theyTraded = (one: string, other: string, asleep: boolean) => `Swapped ${asleep ? 'sleeps' : 'feeds'}: ${one} and ${other}`
export const movedTo = (names: readonly string[]) => `${names.length > 1 ? 'Now for' : 'Moved to'} ${together(names)}`
export const andSaved = (words: string) => `${words} · Saved`
export const eachHad = (amount: string) => `${amount} each`

// ---- Another child ----

export const another = 'Add child'
export const addThem = (name: string) => `Add ${name || 'child'}`
export const nameIs = 'Name'
export const theyAre = { here: 'Already born', waiting: 'Not born yet' }
export const noDayYet = 'Choose the birth date first'

// ---- Two who look alike ----

export const tellApart = 'How to tell them apart'
export const markOf = (name: string) => `${name}`
export const markHints = ['Green hat', 'Yellow hat']
export const markNote = 'Helpers see this next to the name'
