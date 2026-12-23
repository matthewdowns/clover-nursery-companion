// What the parents say to each other, and what they keep: hearts, letters, firsts, photos
import type { Sheets } from '../rest.ts'
import { Soon } from '../soon.tsx'

export const usSheets: Sheets = {
  us: () => <Soon title="us" />,
  turn: () => <Soon title="turn" />,
  away: () => <Soon title="away" />,
  heart: () => <Soon title="heart" />,
  letter: () => <Soon title="letter" />,
  first: () => <Soon title="first" />,
  photo: () => <Soon title="photo" />,
}
