// What belongs to the whole Book: the words on its cover, the first year on one sheet, and printing all of it
import { child, clover, family, me, nameOf } from '../../state.ts'
import { Group, Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { book, dedicationHint, drawingOf } from '../../words/book.ts'
import { useFirstDay } from './cover.tsx'
import { months } from './months.ts'
import { InDays } from './plate.tsx'
import { Written } from './saved.tsx'

export function CoverSheet() {
  const { name = '' } = child.value ?? {}
  const day = useFirstDay()
  return (
    <Sheet title={book.of(name)}>
      <Written
        id={clover.single('family')?.id} long name={book.dedication} value={family.value.dedication} most={400} hint={dedicationHint(name, nameOf(me.value))}
        onSave={(dedication) => void clover.share('family', { dedication })}
      />
      {months.value.length > 0 && (
        <Group>
          <Row name={drawingOf(book.theYear)} note={book.yearNote} onClick={() => open('poster/year')} />
          <Row name={book.printed} note={book.printedNote} onClick={() => open('printed')} />
        </Group>
      )}
      {day && <InDays show="first" to={day.n + 1} />}
    </Sheet>
  )
}
