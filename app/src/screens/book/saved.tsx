// What the Book's sheets say about saving: nothing, once Clover has it
import { useEffect, useState } from 'preact/hooks'
import { clover } from '../../state.ts'
import { saveWords } from '../../words/days.ts'
import { upper } from '../../words/entries.ts'
import { refusal } from '../today/acts.ts'

// Clover usually answers within a moment, so only what takes longer is said to be here. Until then nothing moves: a
// finger may be on its way to a button.
export function Unsent({ id }: { id: string | undefined }) {
  const words = saveWords(clover.entries.value.get(id ?? '')?.save)
  const [late, setLate] = useState(false)
  useEffect(() => {
    setLate(false)
    const timer = words && setTimeout(() => setLate(true), 1200)
    return () => clearTimeout(timer || undefined)
  }, [words])
  return words && late ? <p class="note">{upper(words)}</p> : null
}

// Why the last thing done here didn't work
export function Wrong() {
  const [opened] = useState(() => performance.now())
  return refusal.value && refusal.value.made > opened ? <p class="note" role="alert">{refusal.value.words}</p> : null
}
