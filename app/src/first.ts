// Runs before anything is drawn, so that nobody who opens Clover at three in the morning gets a bright page first.
// It guesses from what this phone remembers, and the app takes over a moment later. A plain script can't import.
{
  const read = (name: string) => {
    try {
      return JSON.parse(localStorage.getItem(name) ?? 'null') ?? {}
    } catch {
      return {}
    }
  }
  const { hand = 'right', night = 'amber', text = 'phone' } = read('clover.choices')
  const { from = 1140, to = 420 } = read('clover.quiet')
  const chosen = read('clover.night')
  const before = read('clover.visit')
  const { is: color = 'terracotta' } = read('clover.color') // The family's

  const now = new Date()
  const minute = now.getHours() * 60 + now.getMinutes()
  const within = (a: number, b: number) => (a < b ? minute >= a && minute < b : a > b && (minute >= a || minute < b))
  const dark = chosen.until > Number(now) / 1000 ? chosen.night : within(from, to)
  const dusk = matchMedia('(prefers-color-scheme: dark)').matches || (from !== to && within((from + 1320) % 1440, from))

  // This phone was last used at night, and now it's day. Then it opens as it was left, and the app brings up the day.
  const page = document.documentElement
  const dawn = !dark && before.dark && Number(now) / 1000 - before.last > 600
  if (dawn) page.dataset.dawn = ''
  Object.assign(page.dataset, { hand, color, amber: night, text, time: dark || dawn ? 'night' : dusk ? 'evening' : 'day' })
  const colour = (name: string) => getComputedStyle(page).getPropertyValue(name)
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = colour('--sky') || colour('--page')
  if (!('toSorted' in []) || !('CompressionStream' in window) || !CSS.supports('color', 'color-mix(in srgb, red, red)')) page.dataset.old = ''

  // A file can get lost on its way, as when several phones open at once and Clover runs out of connections. The page
  // would stay empty for ever then, and an app on the Home Screen has no button to load it again. So this asks again a few
  // times, and waits longer each time. After that there's what `index.html` says.
  const mark = 'clover.lost'
  const plain = () => !colour('--page') // The style is what got lost.
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
  let waiting = false
  const again = async () => {
    if (waiting) return
    waiting = true
    try {
      const times = Number(sessionStorage.getItem(mark))
      if (times > 5) return
      sessionStorage.setItem(mark, `${times + 1}`)
      await wait(300 * 2 ** times)
    } catch {
      return // Without storage it can't count, and it could go round for ever.
    }
    // Where Clover isn't, the browser's own error would take the place of the app.
    while (!(await fetch('/', { cache: 'no-cache' }).then((page) => page.ok, () => false))) await wait(3000)
    // The app puts itself in the place of what the page came with, so it may have come after all.
    if (plain() || document.querySelector('.unopened')) location.reload()
  }
  if (plain()) void again()
  window.addEventListener('error', ({ target }) => target instanceof HTMLScriptElement && void again(), true)
}
