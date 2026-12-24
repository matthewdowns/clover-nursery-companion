// The Book: a cover, a page for each month, and what can be printed of it
import type { ComponentType } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { familyOf, type Entry } from '../../core/index.ts'
import { child, clover, family, me, nameOf, stage } from '../../state.ts'
import { shut } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { InView } from '../../ui/whose.tsx'
import { book } from '../../words/book.ts'
import type { Sheets } from '../everyone.ts'
import { seldom } from '../later.tsx'
import { justClosed } from './closing.tsx'
import { Cover, useFirstDay } from './cover.tsx'
import { KeepSheet } from './keep.tsx'
import { MonthSheet } from './month.tsx'
import { before, loadKept, monthAt, months } from './months.ts'
import { PosterSheet } from './poster.tsx'
import { showing } from './shown.ts'
import { EarlySpread, MonthSpread, YearSpread } from './spread.tsx'
import { CoverSheet } from './whole.tsx'

// Hidden with the ages, on all phones. Clover knows who did it, and any parent can show it again.
function Hidden() {
  const { id, rev } = clover.single('family')!
  const [by, setBy] = useState<number>()
  useEffect(() => {
    const isHidden = (one: Entry | undefined) => familyOf(one).paused
    clover.api.history(id).then(({ versions }) => {
      const one = versions.findLast((each, i) => isHidden(each) && !isHidden(versions[i - 1]))
      setBy(one?.editedBy ?? one?.by)
    }, () => {})
  }, [id, rev])
  return (
    <div class="unshown">
      <h1 class="verse">{book.hidden}</h1>
      <p>{book.hiddenBy(nameOf(by), by === me.value)}</p>
      <button class="wide" onClick={() => void clover.share('family', { paused: false })}>{book.showAgain}</button>
    </div>
  )
}

export function Book() {
  const [closing] = useState(justClosed)
  const day = useFirstDay()
  useEffect(() => void loadKept(), [child.value?.id])
  return (
    <section class="place book" aria-label={book.of(child.value?.name ?? '')}>
      <InView />
      {family.value.paused ? <Hidden /> : (
        <>
          <Cover day={day} />
          {!months.value.length && <p class="verse">{book.waiting}</p>}
          {months.value.flatMap((one) => [
            one.n === 12 && one.over && <YearSpread key="year" />,
            <MonthSpread key={one.n} month={one} closing={one.n === closing} />,
          ])}
          <EarlySpread month={before.value} />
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
  printed: forParents(seldom('PrintedSheet'), () => months.value.length > 0),
}
