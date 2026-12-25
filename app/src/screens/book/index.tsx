// The Baby book: one button, what's in it by month, and what can be printed of it
import type { ComponentType } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { familyOf, type Entry } from '../../core/index.ts'
import { child, clover, family, me, nameOf, stage } from '../../state.ts'
import { open, shut, swap } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { Icon } from '../../ui/icons.tsx'
import { Row, TabPage } from '../../ui/kit.tsx'
import { InView } from '../../ui/whose.tsx'
import { book, lineFor } from '../../words/book.ts'
import type { Sheets } from '../everyone.ts'
import { seldom } from '../later.tsx'
import { DrawnMonths, has, MonthCard } from './cards.tsx'
import { justClosed } from './closing.tsx'
import { KeepSheet } from './keep.tsx'
import { MonthSheet } from './month.tsx'
import { before, isNew, loadKept, monthAt, months } from './months.ts'
import { PosterSheet } from './poster.tsx'
import { showing } from './shown.ts'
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
    <div class="card unshown">
      <h3>{book.hidden}</h3>
      <p>{book.hiddenBy(nameOf(by), by === me.value)}</p>
      <button class="wide" onClick={() => void clover.share('family', { paused: false })}>{book.showAgain}</button>
    </div>
  )
}

export function Book() {
  const [closing] = useState(justClosed)
  useEffect(() => void loadKept(), [child.value?.id])
  const latest = months.value[0]
  return (
    <TabPage name="book" title={book.name}>
      <InView />
      {family.value.paused ? <Hidden /> : (
        <>
          <button class="wide chief" onClick={() => open('addbook')}><Icon name="plus" size={22} />{book.addTo}</button>
          {isNew.value && <p class="card none">{latest ? book.comes : book.waiting}</p>}
          {(!isNew.value || closing !== undefined) && [...months.value, before.value].map((one) => <MonthCard key={one.n} month={one} closing={one.n === closing} />)}
          <div class="rows">
            <Row name={book.cover} note={family.value.dedication || book.dedicate} onClick={() => open('cover')} />
            {(isNew.value || months.value.some((one) => !has(one) && one.n > 1)) && latest && <Row name={book.drawings} onClick={() => open('drawings')} />}
            {latest && <Row name={book.printed} onClick={() => open('printed')} />}
          </div>
        </>
      )}
    </TabPage>
  )
}

// What can be put in it
function AddTo() {
  const latest = months.value[0]
  return (
    <Sheet title={book.addTo} kind="adding">
      <div class="rows">
        <Row icon="book" name={book.aFirst} onClick={() => swap('first')} />
        <Row icon="photo" name={book.aPhoto} onClick={() => swap('photo')} />
        <Row icon="letter" name={book.aLetter} onClick={() => swap('letter')} />
        {latest && <Row icon="note" name={lineFor(latest.n)} onClick={() => swap(`month/${latest.n}/line`)} />}
      </div>
    </Sheet>
  )
}
const Drawings = () => <Sheet page title={book.drawings}><DrawnMonths /></Sheet>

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
  cover: forParents(CoverSheet), addbook: forParents(AddTo), drawings: forParents(Drawings, () => months.value.length > 0),
  month: forParents(MonthSheet, (id) => !!monthAt(parseInt(id))),
  poster: forParents(PosterSheet, (id) => !!showing(id)),
  keep: forParents(KeepSheet),
  printed: forParents(seldom('PrintedSheet'), () => months.value.length > 0),
}
