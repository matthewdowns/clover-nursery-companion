// What the Book's sheets say about saving
import { useEffect, useState } from 'preact/hooks'
import { clover } from '../../state.ts'
import { Field, type FieldProps } from '../../ui/kit.tsx'
import { book } from '../../words/book.ts'
import { saveWords } from '../../words/days.ts'
import { upper } from '../../words/entries.ts'
import { refusal } from '../today/acts.ts'

// A field has no button: what's typed is saved when somebody leaves it or closes the page. Whoever looks for one reads
// below it that it's saved, or when it will be. The line has its room from the start, so nothing moves under a finger.
export function Written({ id, value, onType, ...field }: FieldProps & { id: string | undefined }) {
  const [typed, setTyped] = useState<string>()
  const save = clover.entries.value.get(id ?? '')?.save
  const words = saveWords(save)
  const [late, setLate] = useState(false) // Clover usually answers within a moment.
  useEffect(() => {
    setLate(false)
    const timer = words && setTimeout(() => setLate(true), 1200)
    return () => clearTimeout(timer || undefined)
  }, [words])
  const open = typed !== undefined && typed.trim() !== value.trim()
  return (
    <div class="saves">
      <Field {...field} value={value} onType={(is) => { setTyped(is); onType?.(is) }} />
      <p class="note" role="status">{open ? book.byItself : words ? late && upper(words) : typed !== undefined && save === 'saved' && book.saved}</p>
    </div>
  )
}

// Why the last thing done here didn't work
export function Wrong() {
  const [opened] = useState(() => performance.now())
  return refusal.value && refusal.value.made > opened ? <p class="note" role="alert">{refusal.value.words}</p> : null
}
