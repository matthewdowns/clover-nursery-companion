// Phones keep the app's page, so it opens at once, and also where Clover isn't. In return, the app itself finds out
// when Clover has a newer one, and starts again at a moment when nobody minds.
import { effect, untracked } from '@preact/signals'
import { clover, untouched } from '../state.ts'
import { place } from './route.ts'

const [between, calm] = [600_000, 60_000]

// Not twice in ten minutes. If the first time didn't help, it could go round for ever.
export function startAgain() {
  const mark = 'clover.again'
  try {
    if (Date.now() - Number(sessionStorage.getItem(mark)) < between) return
    sessionStorage.setItem(mark, `${Date.now()}`)
    location.reload()
  } catch {
    // Nor without storage.
  }
}

export function followPage() {
  // The files this page is made of. Their names change with what's in them. The demo has none.
  const files = [...document.head.querySelectorAll('[src^="/a/"], [href^="/a/"]')].map((one) => one.getAttribute('src') ?? one.getAttribute('href')!)
  if (!files.length) return
  let [looked, old] = [0, false]
  const turnOver = () => {
    if (old && !place.value.over.length && (document.visibilityState === 'hidden' || untouched() > calm)) startAgain()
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
    if (clover.state.value.link === 'live' && Date.now() - looked > between) untracked(() => void look())
  })
  document.addEventListener('visibilitychange', turnOver)
  setInterval(turnOver, 5000)
}
