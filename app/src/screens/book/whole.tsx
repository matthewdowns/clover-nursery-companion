// What belongs to the whole Book: the dedication on its cover, the first year on one sheet, and printing all of it
import { child, clover, family, me, nameOf } from '../../state.ts'
import { Field, Group, Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { book, dedicationHint, pictureOf } from '../../words/book.ts'
import { useFirstDay } from './cover.tsx'
import { months } from './months.ts'
import { InDays } from './plate.tsx'
import { Unsent } from './saved.tsx'

export function CoverSheet() {
  const { name = '' } = child.value ?? {}
  const day = useFirstDay()
  return (
    <Sheet title={book.of(name)}>
      <Field long name={book.dedication} value={family.value.dedication} most={400} hint={dedicationHint(name, nameOf(me.value))} onSave={(dedication) => void clover.share('family', { dedication })} />
      <Unsent id={clover.single('family')?.id} />
      {months.value.length > 0 && (
        <Group>
          <Row name={pictureOf(book.theYear)} note={book.yearNote} onClick={() => open('poster/year')} />
          <Row name={book.printed} note={book.printedNote} onClick={() => open('printed')} />
        </Group>
      )}
      {day && <InDays show="first" to={day.n + 1} />}
    </Sheet>
  )
}
