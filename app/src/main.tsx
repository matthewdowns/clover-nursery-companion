// A stand-in until the screens are built. It only shows that the page can reach Clover.
import '@preact/signals'
import { render } from 'preact'
import { openClover, type Clover, type Link } from './core/index.ts'

const words: Record<Link, string> = {
  connecting: 'Looking for Clover.',
  live: 'This phone can reach Clover.',
  polling: 'This phone can reach Clover.',
  waking: 'Clover is waking up.',
  away: "Can't reach Clover.",
}

function Placeholder({ clover }: { clover: Clover }) {
  const { link, access } = clover.state.value
  const heard = link === 'connecting' && access !== 'unknown' ? 'live' : link
  return (
    <>
      <h1>Clover</h1>
      <p>Clover's app is still being built. There's nothing to log with here yet.</p>
      <p role="status">{words[heard]}</p>
    </>
  )
}

const place = document.getElementById('app')!
const clover = await openClover()
place.replaceChildren()
render(<Placeholder clover={clover} />, place)
