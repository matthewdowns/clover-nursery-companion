// Phones keep the app's page, so it opens at once, and also where Clover isn't. In return, the app itself finds out
// when Clover has a newer one, and starts again at a moment when nobody minds.
import { effect, untracked } from '@preact/signals'
import { answering, clover, stage, untouched } from '../state.ts'
import { place } from './route.ts'

const [between, calm] = [600_000, 60_000]

// Loads the page again, but only if Clover is there to give it: the browser's own error would take the place of the app.
// Three times in ten minutes at most. If that didn't help, it could go round for ever.
let asking = false
export async function startAgain(may = () => true) {
  const mark = 'clover.again'
  if (asking || !may()) return
  asking = true
  try {
    const times = (sessionStorage.getItem(mark) ?? '').split(' ').filter((one) => Date.now() - Number(one) < between)
    if (times.length < 3 && (await fetch('/', { cache: 'no-cache' })).ok && may()) {
      sessionStorage.setItem(mark, [...times, Date.now()].join(' '))
      location.reload()
    }
  } catch {
    // Clover doesn't answer, or this phone has nowhere to count.
  }
  asking = false
}

// `first.ts` counts how often it had to load the page again because a file got lost. Everything is here now.
export function arrived() {
  try {
    sessionStorage.removeItem('clover.lost')
  } catch {
    // Then nothing was counted.
  }
}

export function followPage() {
  // The files this page is made of. Their names change with what's in them. The demo has none.
  const files = [...document.head.querySelectorAll<HTMLElement>('[src^="/a/"], [href^="/a/"], [data-href]')].map((one) => one.getAttribute('src') ?? one.getAttribute('href') ?? one.dataset.href!)
  if (!files.length) return
  let [looked, old] = [0, false]
  // Setup and a restore have more to lose: words half typed, or a file that's just being chosen in another app.
  const nobodyMinds = () => !place.value.over.length && (stage.value === 'home' || stage.value === 'Helper' ? document.visibilityState === 'hidden' || untouched() > calm : untouched() > between)
  const turnOver = () => {
    if (old && clover.state.value.link !== 'away') void startAgain(nobodyMinds) // One that's put away has no live stream.
  }
  const look = async () => {
    looked = Date.now()
    try {
      const page = await fetch('/', { cache: 'no-cache' }) // The answer takes the place of the one this phone keeps.
      const words = await page.text()
      old = page.ok && !files.every((name) => words.includes(name))
      turnOver()
    } catch {
      looked = 0
    }
  }
  effect(() => {
    if (answering.value && Date.now() - looked > between) untracked(() => void look())
  })
  document.addEventListener('visibilitychange', turnOver)
  setInterval(turnOver, 5000)
}
