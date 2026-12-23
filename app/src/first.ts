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
  const { look, hand = 'right', night = 'amber', text = 'phone' } = read('clover.choices')
  const { from = 1140, to = 420 } = read('clover.quiet')
  const chosen = read('clover.night')
  const before = read('clover.visit')

  const now = new Date()
  const minute = now.getHours() * 60 + now.getMinutes()
  const within = (a: number, b: number) => (a < b ? minute >= a && minute < b : a > b && (minute >= a || minute < b))
  const dark = chosen.until > Number(now) / 1000 ? chosen.night : within(from, to)
  const dusk = matchMedia('(prefers-color-scheme: dark)').matches || (from !== to && within((from + 1320) % 1440, from))

  // This phone was last used at night, and now it's day. Then it opens as it was left, and the app brings up the day.
  const page = document.documentElement
  const dawn = !dark && before.dark && Number(now) / 1000 - before.last > 600
  if (dawn) page.dataset.dawn = ''
  Object.assign(page.dataset, { look: look ?? 'hills', hand, amber: night, text, time: dark || dawn ? 'night' : dusk ? 'evening' : 'day' })
  const colours = getComputedStyle(page)
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = colours.getPropertyValue('--sky') || colours.getPropertyValue('--page')
}
