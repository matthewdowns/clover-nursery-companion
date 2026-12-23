// What's on the page while there's nothing else to show: Clover hasn't answered yet, or it can't be reached.
import { useEffect, useState } from 'preact/hooks'
import { clover } from '../state.ts'
import { shut } from '../ui/route.ts'
import { missing } from '../ui/rest.ts'
import { Sheet } from '../ui/sheet.tsx'
import { looking, notFound, notHere } from '../words/frame.ts'
import { controls } from '../words/controls.ts'

// Most of the time it's only a moment, and then it says nothing.
function useLater(ms: number) {
  const [late, setLate] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setLate(true), ms)
    return () => clearTimeout(id)
  }, [])
  return late
}

export function Opening() {
  const late = useLater(900)
  const lost = missing.value || clover.state.value.link === 'away'
  return (
    <main class="opening" aria-busy={!lost}>
      {lost ? (
        <>
          <h1>{notFound.title}</h1>
          <p>{notFound.why}</p>
          <button class="wide chief" onClick={() => location.reload()}>{notFound.again}</button>
        </>
      ) : late && <p role="status">{looking}</p>}
    </main>
  )
}

// A sheet that was asked for before it came
export function Fetching() {
  if (!missing.value) return null
  return (
    <Sheet title={notHere.title} foot={<button class="wide chief" onClick={shut}>{controls.close}</button>}>
      <p>{notHere.why}</p>
    </Sheet>
  )
}
