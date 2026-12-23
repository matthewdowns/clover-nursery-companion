// Letting a phone in, and setting up
import type { Sheets } from '../rest.ts'
import { TheyreHere } from './born.tsx'
import { LetIn } from './letin.tsx'
import { Marks, Sibling } from './sibling.tsx'

export { Join } from './joining.tsx'
export { Setup } from './setup.tsx'
export const joinSheets: Sheets = { join: LetIn, born: TheyreHere, sibling: Sibling, marks: Marks }
