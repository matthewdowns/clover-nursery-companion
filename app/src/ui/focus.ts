// By keyboard and with a screen reader, someone is at one button at a time, and that one can leave: another one takes its
// place, its row is removed, or a sheet shuts and the button that opened it has gone. Then the focus goes to what's there
// now, so that nobody has to start again at the top.
const stops = 'button:enabled, a[href], input:enabled, select, textarea, summary, [tabindex]'

interface Spot {
  at: HTMLElement
  name: string | null
  boxes: Element[] // What it was in, from the inside out
  before: HTMLElement[] // Where one could stop on the way to it
  title: string | undefined
  seen: boolean // With a ring. Without one, the phone's keyboard stays down and the page where it is.
}
const spots = new WeakMap<Element, Spot>() // One for the page, and one for each sheet

const page = () => document.querySelector('.app')!
const onTop = () => [...document.querySelectorAll('dialog[open]')].at(-1) ?? page()
const titleOf = (layer: Element) => layer.querySelector<HTMLElement>('h2[tabindex]')
const wordsOf = (one: Element | null) => one?.textContent.replace(/\d+/g, '') // Minutes pass in some titles.
const nameOf = (one: HTMLElement) => one.ariaLabel || one.textContent
const canStop = (one: HTMLElement) => one.matches(stops) && one.getClientRects().length > 0 && getComputedStyle(one).visibility === 'visible' && !one.closest('[inert], .leaving') // At night, Hills hides the line at the top.
const stopsIn = (box: Element) => [...box.querySelectorAll<HTMLElement>(stops)].filter(canStop)

function now({ at, name, boxes, before, title }: Spot, layer: Element) {
  if (at.isConnected && canStop(at)) return at
  // With another title it's the next step.
  const heading = layer === page() ? undefined : titleOf(layer)
  if (heading && wordsOf(heading) !== title) return heading
  const [same, ...others] = stopsIn(layer).filter((one) => name && nameOf(one) === name)
  if (same && !others.length) return same
  for (const box of boxes) {
    const all = box.isConnected ? stopsIn(box) : []
    const last = before.findLast((one) => all.includes(one))
    if (all.length) return all[last ? all.indexOf(last) + 1 : 0] ?? last
  }
  return undefined
}

// The top of the page, for those who came to a sheet by its address: no button of the page opened it.
function start() {
  const heading = [...page().querySelectorAll<HTMLElement>('h1, h2')].find((one) => one.getClientRects().length > 0 && getComputedStyle(one).visibility === 'visible' && !one.closest('[inert]'))
  if (heading) heading.tabIndex = -1
  return heading
}

export function keepFocus() {
  let hadSheet = false
  let isFresh = true // Nothing on the page was touched yet.
  for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => { if (onTop() === page()) isFresh = false }, true)
  document.addEventListener('focusin', (e) => {
    const at = e.target as HTMLElement
    const layer = at.closest('dialog') ?? page()
    const [boxes, all] = [[] as Element[], stopsIn(layer)]
    for (let box = at.parentElement; box && layer.contains(box); box = box.parentElement) boxes.push(box)
    spots.set(layer, { at, name: nameOf(at), boxes, before: all.slice(0, all.indexOf(at)), title: wordsOf(titleOf(layer)), seen: at.matches(':focus-visible') })
  })
  const isLost = () => document.activeElement === document.body || document.activeElement?.matches(':disabled')
  // Someone who goes away from it by themselves doesn't want it back, whatever changes on the page at the same moment.
  document.addEventListener('focusout', (e) => {
    const at = e.target as HTMLElement
    queueMicrotask(() => { if (isLost() && canStop(at) && onTop().contains(at)) spots.delete(onTop()) })
  })
  new MutationObserver(() => {
    if (onTop() !== page()) hadSheet = true
    if (!isLost()) return
    const layer = onTop(), spot = spots.get(layer), to = spot && now(spot, layer)
    if (isFresh && layer === page() && hadSheet && !spot) {
      isFresh = false
      return start()?.focus({ preventScroll: true })
    }
    if (to && (spot.seen || !to.matches('input:not([type=radio], [type=checkbox], [type=range]), textarea'))) to.focus({ preventScroll: !spot.seen })
  }).observe(document.body, { childList: true, subtree: true, attributeFilter: ['open', 'disabled', 'inert'] })
}
