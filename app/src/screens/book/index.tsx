// The Book: a page for each month
import type { Sheets } from '../rest.ts'
import { Soon, SoonPage } from '../soon.tsx'

export const Book = () => <SoonPage title="Book" />

export const bookSheets: Sheets = {
  month: () => <Soon title="month" />,
}
