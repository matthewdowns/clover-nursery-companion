// What's on the page while there's nothing else to show: Clover hasn't answered yet, or it can't be reached.
import { useEffect, useState } from 'preact/hooks'
import { clover } from '../state.ts'
import { startAgain } from '../ui/fresh.ts'
import { shut } from '../ui/route.ts'
import { isWhole, lost, type Part } from '../ui/rest.ts'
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
  const isLost = !trying && ((!isWhole.value && lost.value.size > 0) || clover.state.value.link === 'away')
  // Without loading the page anew: where Clover isn't, that would leave the browser's own error instead of the app.
  const again = async () => {
    setTrying(true)
    await Promise.all([clover.sync.poke('hello', 'changes', 'now'), new Promise((done) => setTimeout(done, 600))])
    setTrying(false)
  }
  return (
    <main class="opening" aria-busy={!isLost}>
      <div role="status">{isLost ? <><h1>{notFound.title}</h1><p>{notFound.why}</p></> : late && <p>{looking}</p>}</div>
      {isLost && <button class="wide chief" onClick={() => void again()}>{notFound.again}</button>}
    </main>
  )
}

// A sheet that was asked for before it came. `part` has it.
export function Fetching({ part }: { part: Part }) {
  const late = useLater(900)
  const [trying, setTrying] = useState(false)
  const isLost = !trying && (lost.value.has(part) || clover.state.value.link === 'away')
  if (!isLost && !late && !trying) return null
  // A browser may not ask twice for a file on the same page, so this loads the page again. Then the sheet is still open.
  const again = async () => {
    setTrying(true)
    await Promise.all([startAgain(undefined, true), new Promise((done) => setTimeout(done, 600))])
    setTrying(false)
  }
  return (
    <Sheet title={isLost ? notHere.title : looking} foot={<>{isLost && <button class="wide chief" onClick={() => void again()}>{notFound.again}</button>}<button class={`wide ${isLost ? '' : 'chief'}`} onClick={shut}>{controls.close}</button></>}>
      {isLost && <p>{notHere.why}</p>}
    </Sheet>
  )
}
