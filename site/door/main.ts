// The page around the phone. In the phone is the real app, and the page wears whatever look that has.
import type { Phone } from '../../app/demo/main.ts'
import { civil } from '../../app/src/core/time.ts'
import { still } from '../../app/src/look/canvas.ts'
import type { LookName } from '../../app/src/ui/choices.ts'
import { beside, picture } from './picture.ts'

const page = document.documentElement
const form = document.forms[0]!
const screen = document.querySelector<HTMLElement>('.screen')!
const status = screen.querySelector<HTMLElement>('.status')!
const edge = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!
const draw = picture(document.querySelector('canvas')!)

let shown: { frame: HTMLIFrameElement; phone: Phone; follow: () => void } | undefined

// What's chosen here is what the demo's address asks for. Wren's whole life so far is in it.
const address = () => `try/?${new URLSearchParams([...new FormData(form), ['days', '78']] as [string, string][])}`
const scale = () => screen.clientWidth / 390

// Another hour is another phone, which waits under the one before until it's ready. A new frame adds nothing to where
// the Back button goes, as another address in the same one would.
function open() {
  for (const one of screen.querySelectorAll('iframe')) if (one !== shown?.frame) one.remove()
  const wanted = address()
  const frame = document.createElement('iframe')
  frame.title = 'Clover app with sample data'
  frame.name = wanted // When somebody comes back to this page, Safari opens what was in the frame of that name.
  frame.src = wanted
  frame.inert = !beside.matches
  frame.style.visibility = 'hidden' // Until the app is there, it has the colours of the visitor's own hour.
  frame.addEventListener('load', async () => {
    frame.style.visibility = ''
    const [view, inside] = [frame.contentWindow as typeof window, frame.contentDocument!]
    // Room for the bar at the foot of the screen, and no scrollbars, which a computer's mouse would bring
    const more = new view.CSSStyleSheet()
    more.replaceSync(':root { --bottom: 26px; } * { scrollbar-width: none; }')
    inside.adoptedStyleSheets = [more]
    const phone = view.demo as Phone
    await phone.ready
    if (!frame.isConnected) return
    if (address() !== wanted) return open() // Another look was chosen in the meantime.
    begin(frame, phone, inside)
  })
  screen.prepend(frame)
}

function begin(frame: HTMLIFrameElement, phone: Phone, inside: Document) {
  const own = inside.documentElement
  const tint = inside.querySelector<HTMLMetaElement>('meta[name=theme-color]')!

  const bar = () => {
    const { hour, minute } = civil(phone.clover.now(), phone.clover.zone.value)
    status.firstElementChild!.textContent = `${hour % 12 || 12}:${String(minute).padStart(2, '0')}`
    screen.style.setProperty('--top', tint.content)
    const [r = 0, g = 0, b = 0] = getComputedStyle(status).backgroundColor.match(/[\d.]+/g)!.map(Number)
    status.classList.toggle('bright', r * 0.3 + g * 0.6 + b * 0.1 > 150)
  }
  const wear = () => {
    const { look, time, amber } = own.dataset
    Object.assign(page.dataset, { look, time, amber })
    ;(form.elements.namedItem('look') as RadioNodeList).value = look!
    for (const one of document.querySelectorAll<HTMLAnchorElement>('a[href^="try/"]')) one.href = address()
    edge.content = tint.content
    bar()
    draw(phone)
  }
  const follow = () => {
    if ((['look', 'time', 'amber'] as const).every((one) => page.dataset[one] === own.dataset[one])) return bar()
    const circle = !!own.style.getPropertyValue('--x')
    page.classList.toggle('circle', circle)
    if (circle) {
      // It goes on over the page, from the same place and as fast as in the phone.
      const { left, top } = frame.getBoundingClientRect()
      const [x, y] = ['--x', '--y'].map((one) => parseFloat(own.style.getPropertyValue(one)) * scale()) as [number, number]
      const place = { '--x': left + x, '--y': top + y, '--whole': Math.hypot(Math.max(left + x, innerWidth - left - x), Math.max(top + y, innerHeight - top - y)) }
      for (const [name, value] of Object.entries(place)) page.style.setProperty(name, `${value}px`)
      own.style.setProperty('--whole', `${place['--whole'] / scale()}px`)
    }
    turn(wear)
  }

  const first = !shown
  shown = { frame, phone, follow }
  page.classList.remove('circle')
  turn(() => {
    for (const one of screen.querySelectorAll('iframe')) if (one !== frame) one.remove()
    wear()
  }, first)
  const changes = new MutationObserver(follow)
  changes.observe(own, { attributeFilter: ['data-look', 'data-time', 'data-amber'] })
  changes.observe(tint, { attributes: true })
  phone.clover.entries.subscribe(() => draw(phone))
  for (const one of document.fonts) if (/^U\+0-10FFFF$/i.test(one.unicodeRange)) one.load().catch(() => undefined) // Then the next look has its letters right away.
}

function turn(change: () => void, now = still()) {
  if (now || !document.startViewTransition) return change()
  document.startViewTransition(change).ready.catch(() => undefined) // Another one began before this one had.
}

form.addEventListener('change', ({ target }) => {
  const { name, value, labels } = target as HTMLInputElement
  if (name !== 'look' || !shown) return open()
  const [chip, phone] = [labels![0]!, shown.frame].map((one) => one.getBoundingClientRect()) as [DOMRect, DOMRect]
  // In the phone's own pixels, though it's outside the phone
  shown.phone.look(value as LookName, { x: (chip.left + chip.width / 2 - phone.left) / scale(), y: (chip.top + chip.height / 2 - phone.top) / scale() })
})
beside.addEventListener('change', () => {
  for (const one of screen.querySelectorAll('iframe')) one.inert = !beside.matches
})
new ResizeObserver(() => screen.style.setProperty('--scale', `${scale()}`)).observe(screen)
setInterval(() => shown?.follow(), 5000) // The hour goes on.
open()
