// The Book, and what goes in it
import type { Sheets } from '../rest.ts'
import { Soon, SoonPage } from '../soon.tsx'

export const Book = () => <SoonPage title="Book" />

export const bookSheets: Sheets = {
  photo: () => <Soon title="photo" />,
  heart: () => <Soon title="heart" />,
  letter: () => <Soon title="letter" />,
  first: () => <Soon title="first" />,
  month: () => <Soon title="month" />,
}
