// A sheet over the page. It's a <dialog>, so the phone itself keeps the focus inside and everything else out of reach.
import { createContext, type ComponentChildren, type ComponentType } from 'preact'
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { still } from '../look/canvas.ts'
import { controls } from '../words/controls.ts'
import { Icon } from './icons.tsx'
import { places } from '../words/frame.ts'
import { place, shut } from './route.ts'

// A sheet that leaves is shut at once, so what's behind it works again while it still slides away. One that lies on
// another sheet stays in front of it until it's gone.
type Leaving = false | 'shut' | 'slides'
// What says that something was saved: `since` leaves out all that's older.
type Passing = ComponentType<{ since?: number }>
interface Frame {
  name: string
  leaving: Leaving
  top: boolean
  Passing: Passing
}
const Frame = createContext<Frame>({ name: '', leaving: false, top: true, Passing: () => null })
const exit = 220 // Milliseconds. The styles have the same.

interface Shown {
  name: string
  leaving: Leaving
  nth: number // One that's asked for again while it leaves begins anew, as it does a moment later.
}
const same = (a: readonly Shown[], b: readonly Shown[]) => a.length === b.length && a.every((one, i) => one.name === b[i]!.name && one.nth === b[i]!.nth && one.leaving === b[i]!.leaving)

// Every open sheet, and for a moment the ones that are leaving
export function Sheets({ Sheet: Named, Passing }: { Sheet: ComponentType<{ name: string }>; Passing: Passing }) {
  const { over } = place.value
  const [all, setAll] = useState<readonly Shown[]>([])
  useKeyboard()
  const uncovers = all.some((one) => one.name === over.at(-1) && !one.leaving)
  const next: Shown[] = [
    ...over.map((name) => {
      const { nth = 0, leaving = false } = all.find((one) => one.name === name) ?? {}
      return { name, leaving: false as const, nth: leaving ? nth + 1 : nth }
    }),
    ...all.filter((one) => !over.includes(one.name)).map(({ name, nth, leaving }) => ({ name, nth, leaving: leaving || (uncovers ? 'slides' as const : 'shut' as const) })),
  ]
  useLayoutEffect(() => { if (!same(all, next)) setAll(next) })
  const left = next.filter((one) => one.leaving).map((one) => one.name).join()
  useEffect(() => {
    if (!left) return
    const timer = setTimeout(() => setAll((now) => now.filter((one) => !one.leaving)), exit)
    return () => clearTimeout(timer)
  }, [left])
  return <>{next.map(({ name, nth, leaving }) => <Frame.Provider key={`${name} ${nth}`} value={{ name, leaving, top: name === over.at(-1), Passing }}><Named name={name} /></Frame.Provider>)}</>
}

// A finger can pull the sheet down, from its header or from anywhere once its content is at the top.
function pull(panel: HTMLElement) {
  let from: { x: number; y: number; top: boolean } | undefined
  const veil = panel.parentElement!
  let on = false
  let last = { y: 0, time: 0, speed: 0 }
  const start = (e: TouchEvent) => {
    const [touch] = e.touches
    if (!touch || e.touches.length > 1) return void (from = undefined)
    let scrolls = e.target as Element | null
    while (scrolls && scrolls !== panel && scrolls.scrollTop <= 0) scrolls = scrolls.parentElement
    from = { x: touch.clientX, y: touch.clientY, top: scrolls === panel && panel.scrollTop <= 0 && !(e.target as Element).closest('input[type=range], textarea, canvas') }
    last = { y: touch.clientY, time: e.timeStamp, speed: 0 }
    on = false
  }
  const move = (e: TouchEvent) => {
    const [touch] = e.touches
    if (!from?.top || !touch) return
    const [dx, dy] = [touch.clientX - from.x, touch.clientY - from.y]
    if (!on && Math.hypot(dx, dy) > 8) {
      if (dy < Math.abs(dx)) return void (from = undefined)
      on = true
      from.y = touch.clientY // It sets off from where it is.
      veil.classList.add('held')
    }
    if (!on) return
    e.preventDefault()
    last = { y: touch.clientY, time: e.timeStamp, speed: (touch.clientY - last.y) / Math.max(1, e.timeStamp - last.time) }
    const far = Math.max(0, touch.clientY - from.y)
    veil.style.setProperty('--pulled', `${far}px`)
    veil.style.setProperty('--clear', (Math.min(1, far / panel.offsetHeight) * 0.8).toFixed(3))
  }
  const end = () => {
    if (!on) return
    on = false
    veil.classList.remove('held')
    const far = parseFloat(veil.style.getPropertyValue('--pulled')) || 0
    if (far > panel.offsetHeight / 3 || (far > 24 && last.speed > 0.5)) shut()
    else for (const name of ['--pulled', '--clear']) veil.style.removeProperty(name)
  }
  panel.addEventListener('touchstart', start, { passive: true })
  panel.addEventListener('touchmove', move, { passive: false })
  panel.addEventListener('touchend', end)
  panel.addEventListener('touchcancel', end)
}

// A sheet that gets taller or shorter moves there from where it was. It stands on the bottom edge, so its top would jump.
function glide(panel: HTMLElement) {
  let was = { high: 0, room: 0, since: performance.now() }
  const sized = new ResizeObserver(() => {
    const [high, room] = [panel.offsetHeight, panel.parentElement!.clientHeight - parseFloat(getComputedStyle(panel.parentElement!).paddingBottom)]
    const by = high - was.high
    const calm = performance.now() - was.since > 400 && !panel.parentElement!.classList.contains('held') && !still()
    if (was.high && room === was.room && Math.abs(by) > 3 && calm) panel.animate({ translate: [`0 ${by}px`, '0 0'] }, { duration: 220, easing: 'cubic-bezier(.2, .9, .3, 1)' })
    was = { ...was, high, room }
  })
  sized.observe(panel)
  return () => sized.disconnect()
}

// An iPhone's keyboard covers the bottom of the page and tells nobody but the visual viewport.
function useKeyboard() {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const look = () => {
      const covered = view.scale === 1 ? Math.max(0, innerHeight - view.height - view.offsetTop) : 0
      document.documentElement.style.setProperty('--keyboard', `${covered < 60 ? 0 : Math.round(covered)}px`)
      // Once there's less room, what someone is typing in may have to move.
      if (covered >= 60) setTimeout(() => { if (document.activeElement?.matches('input, textarea')) document.activeElement.scrollIntoView({ block: 'nearest' }) }, 50)
    }
    look()
    view.addEventListener('resize', look)
    view.addEventListener('scroll', look)
    return () => {
      view.removeEventListener('resize', look)
      view.removeEventListener('scroll', look)
    }
  }, [])
}

// What a page is called, for the way back to it from the ones it leads to
const titles = new Map<string, string>()
function wayBack(): string {
  const { tab, over } = place.peek()
  return over.length > 1 ? titles.get(over.at(-2)!) ?? controls.back : places[tab]
}

interface Props {
  page?: boolean // As high as the screen, with the way back in place of the X. For a page with more on it than one short form
  title: ComponentChildren
  children?: ComponentChildren
  foot?: ComponentChildren // Stays in view while the rest scrolls
  tools?: ComponentChildren // Beside the Close button, or at the right of the way back
  kind?: string
}

export function Sheet({ title, children, foot, tools, kind = '', page = false }: Props) {
  const { name, leaving, top, Passing } = useContext(Frame)
  const box = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const id = useId()
  const [from] = useState(wayBack)
  if (page && typeof title === 'string') titles.set(name, title)
  useLayoutEffect(() => {
    const dialog = box.current!
    const panel = dialog.firstElementChild as HTMLElement
    if (!page) pull(panel)
    const settle = page ? undefined : glide(panel)
    return () => {
      settle?.()
      dialog.close()
    }
  }, [])
  useLayoutEffect(() => {
    const dialog = box.current!
    if (leaving === 'shut') return dialog.close()
    if (leaving || dialog.open) return
    dialog.showModal()
    if (!dialog.querySelector('[autofocus]')) heading.current!.focus({ preventScroll: true })
  }, [leaving])
  // What was saved on a sheet above this one is said here, once that has closed.
  const covered = useRef(page ? performance.now() : Infinity) // A page can log something itself.
  useLayoutEffect(() => { if (!top) covered.current = performance.now() }, [top])
  const passing = top && <Passing since={covered.current} />
  // Long words with nothing to press can only be scrolled by keyboard if they can have the focus.
  useLayoutEffect(() => {
    const el = body.current!
    const alone = el.scrollHeight > el.clientHeight && !el.querySelector('a, button, input:not([hidden]), select, textarea, [tabindex]')
    for (const [name, value] of [['tabindex', '0'], ['role', 'group'], ['aria-labelledby', id]] as const) if (alone) el.setAttribute(name, value); else el.removeAttribute(name)
  })
  const named = <h2 id={id} tabIndex={-1} ref={heading}>{title}</h2>
  return (
    <dialog
      class={`over ${leaving ? 'leaving' : ''}`} aria-labelledby={id} ref={box}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); shut() } }} // Not one from choosing a file
      onClose={() => { if (!leaving && box.current) shut() }}
      onClick={(e) => { if (e.target === e.currentTarget) shut() }}
    >
      <div class={`sheet ${page ? 'paged' : ''} ${kind}`}>
        <header>
          {page ? <button class="back" aria-label={from === controls.back ? undefined : controls.backTo(from)} onClick={shut}><Icon name="earlier" size={20} width={2.2} />{from}</button> : named}
          {tools}
          {!page && <button class="shut" aria-label={controls.close} onClick={shut}><Icon name="close" /></button>}
        </header>
        <div class="body" ref={body} onScroll={(e) => e.currentTarget.parentElement!.toggleAttribute('data-moved', e.currentTarget.scrollTop > 4)}>{page && named}{children}</div>
        {foot ? <div class="foot">{passing}{foot}</div> : passing}
      </div>
    </dialog>
  )
}
