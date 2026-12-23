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
  const [trying, setTrying] = useState(false)
  const lost = !trying && (missing.value || clover.state.value.link === 'away')
  // Without loading the page anew: where Clover isn't, that would leave the browser's own error instead of the app.
  const again = async () => {
    setTrying(true)
    await Promise.all([clover.sync.poke('hello', 'changes', 'now'), new Promise((done) => setTimeout(done, 600))])
    setTrying(false)
  }
  return (
    <main class="opening" aria-busy={!lost}>
      {lost ? (
        <>
          <h1>{notFound.title}</h1>
          <p>{notFound.why}</p>
          <button class="wide chief" onClick={() => void again()}>{notFound.again}</button>
        </>
      ) : late && <p role="status">{looking}</p>}
    </main>
  )
}

// A sheet that was asked for before it came
export function Fetching() {
  const late = useLater(900)
  const lost = missing.value || clover.state.value.link === 'away'
  if (!lost && !late) return null
  return (
    <Sheet title={lost ? notHere.title : looking} foot={<button class="wide chief" onClick={shut}>{controls.close}</button>}>
      {lost && <p>{notHere.why}</p>}
    </Sheet>
  )
}
