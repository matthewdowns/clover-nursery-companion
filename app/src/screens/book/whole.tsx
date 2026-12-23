// What belongs to the whole Book: the dedication on its cover, the first year on one sheet, and printing all of it
import { child, clover, family, look, me, nameOf } from '../../state.ts'
import { Field, Group, Row } from '../../ui/kit.tsx'
import { open } from '../../ui/route.ts'
import { Sheet } from '../../ui/sheet.tsx'
import { book, dedicationHint, key, stamped } from '../../words/book.ts'
import { months } from './months.ts'
import { Unsent } from './saved.tsx'

export function CoverSheet() {
  const { name = '' } = child.value ?? {}
  return (
    <Sheet title={book.of(name)}>
      <Field long name={book.dedication} value={family.value.dedication} most={400} hint={dedicationHint(name, nameOf(me.value))} onSave={(dedication) => void clover.share('family', { dedication })} />
      <Unsent id={clover.single('family')?.id} />
      {months.value.length > 0 && (
        <>
          <Group>
            <Row name={book.year} note={book.yearNote} onClick={() => open('poster/year')} />
            <Row name={book.printed} note={book.printedNote} onClick={() => open('printed')} />
          </Group>
          <p class="note">{key[look.value]} {stamped(name)}</p>
        </>
      )}
    </Sheet>
  )
}
