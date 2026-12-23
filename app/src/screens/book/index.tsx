// The Book: a cover, a page for each month, and what can be printed of it
import type { ComponentType } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { child, family, look, stage } from '../../state.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { book, key } from '../../words/book.ts'
import type { Sheets } from '../rest.ts'
import { justClosed } from './closing.tsx'
import { Cover, useFirstDay } from './cover.tsx'
import { KeepSheet } from './keep.tsx'
import { MonthSheet } from './month.tsx'
import { before, loadKept, monthAt, months } from './months.ts'
import { PosterSheet } from './poster.tsx'
import { PrintedSheet } from './printed.tsx'
import { showing } from './shown.ts'
import { EarlySpread, MonthSpread, YearSpread } from './spread.tsx'
import { CoverSheet } from './whole.tsx'

export function Book() {
  const [closing] = useState(justClosed)
  const day = useFirstDay()
  useEffect(() => void loadKept(), [child.value?.id])
  return (
    <section class="place book" aria-label={book.of(child.value?.name ?? '')}>
      <InView />
      <Cover day={day} />
      {family.value.paused ? <p class="verse">{book.resting}</p> : (
        <>
          {!months.value.length && <p class="verse">{book.waiting}</p>}
          {months.value.flatMap((one) => [
            one.n === 12 && one.over && <YearSpread key="year" />,
            <MonthSpread key={one.n} month={one} closing={one.n === closing} />,
          ])}
          <EarlySpread month={before.value} />
          {day && <p class="colophon">{key[look.value]}</p>}
        </>
      )}
    </section>
  )
}

function Closed() {
  useEffect(shut, [])
  return null
}
// Helpers never see the Book, not even by a link. A link to a page that isn't there closes again.
const forParents = (One: ComponentType<{ id: string }>, has = (_: string) => true) => ({ id }: { id: string }) => {
  if (stage.value === 'Helper') return <Closed />
  if (!child.value) return null
  if (has(id)) return <One id={id} />
  return months.value.length ? <Closed /> : <Sheet title={book.of(child.value.name)}><p class="note">{book.waiting}</p></Sheet>
}

export const bookSheets: Sheets = {
  cover: forParents(CoverSheet),
  month: forParents(MonthSheet, (id) => !!monthAt(parseInt(id))),
  poster: forParents(PosterSheet, (id) => !!showing(id)),
  keep: forParents(KeepSheet),
  printed: forParents(PrintedSheet, () => months.value.length > 0),
}
