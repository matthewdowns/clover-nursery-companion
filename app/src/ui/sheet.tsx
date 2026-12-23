// A sheet over the page. It's a <dialog>, so the phone itself keeps the focus inside and everything else out of reach.
import { createContext, type ComponentChildren, type ComponentType } from 'preact'
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { controls } from '../words/controls.ts'
import { Icon } from './icons.tsx'
import { place, shut } from './route.ts'

const Leaving = createContext(false)
const exit = 220 // Milliseconds. The styles have the same.

interface Shown {
  name: string
  leaving: boolean
}
const same = (a: readonly Shown[], b: readonly Shown[]) => a.length === b.length && a.every((one, i) => one.name === b[i]!.name && one.leaving === b[i]!.leaving)

// Every open sheet, and for a moment the ones that are leaving
export function Sheets({ Sheet: Named }: { Sheet: ComponentType<{ name: string }> }) {
  const { over } = place.value
  const [all, setAll] = useState<readonly Shown[]>([])
  useKeyboard()
  const next = [...over.map((name) => ({ name, leaving: false })), ...all.filter((one) => !over.includes(one.name)).map(({ name }) => ({ name, leaving: true }))]
  useLayoutEffect(() => { if (!same(all, next)) setAll(next) })
  const left = next.filter((one) => one.leaving).map((one) => one.name).join()
  useEffect(() => {
    if (!left) return
    const timer = setTimeout(() => setAll((now) => now.filter((one) => !one.leaving)), exit)
    return () => clearTimeout(timer)
  }, [left])
  return <>{next.map((one) => <Leaving.Provider key={one.name} value={one.leaving}><Named name={one.name} /></Leaving.Provider>)}</>
}

// A finger can pull the sheet down, from its header or from anywhere once its content is at the top.
function pull(panel: HTMLElement) {
  let from: { x: number; y: number; top: boolean } | undefined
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
      panel.classList.add('held')
    }
    if (!on) return
    e.preventDefault()
    last = { y: touch.clientY, time: e.timeStamp, speed: (touch.clientY - last.y) / Math.max(1, e.timeStamp - last.time) }
    panel.style.setProperty('--pulled', `${Math.max(0, dy)}px`)
  }
  const end = () => {
    if (!on) return
    on = false
    panel.classList.remove('held')
    const far = parseFloat(panel.style.getPropertyValue('--pulled'))
    if (far > panel.offsetHeight / 3 || (far > 24 && last.speed > 0.5)) shut()
    else panel.style.removeProperty('--pulled')
  }
  panel.addEventListener('touchstart', start, { passive: true })
  panel.addEventListener('touchmove', move, { passive: false })
  panel.addEventListener('touchend', end)
  panel.addEventListener('touchcancel', end)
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

interface Props {
  title: ComponentChildren
  children?: ComponentChildren
  foot?: ComponentChildren // Stays in view while the rest scrolls
  tools?: ComponentChildren // Beside the Close button
  kind?: string
}

export function Sheet({ title, children, foot, tools, kind = '' }: Props) {
  const leaving = useContext(Leaving)
  const box = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const dialog = box.current!
    dialog.showModal()
    if (!dialog.querySelector('[autofocus]')) heading.current!.focus({ preventScroll: true })
    pull(dialog.firstElementChild as HTMLElement)
    return () => dialog.close()
  }, [])
  // Closed at once, so the page works again while the sheet still slides away.
  useLayoutEffect(() => { if (leaving) box.current!.close() }, [leaving])
  // Long words with nothing to press can only be scrolled by keyboard if they can have the focus.
  useLayoutEffect(() => {
    const { scrollHeight, clientHeight } = body.current!
    if (scrollHeight > clientHeight && !body.current!.querySelector('a, button, input:not([hidden]), select, textarea, [tabindex]')) body.current!.tabIndex = 0
    else body.current!.removeAttribute('tabindex')
  })
  return (
    <dialog
      class={`over ${leaving ? 'leaving' : ''}`} aria-labelledby={id} ref={box}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); shut() } }} // Not one from choosing a file
      onClose={() => { if (!leaving && box.current) shut() }}
      onClick={(e) => { if (e.target === e.currentTarget) shut() }}
    >
      <div class={`sheet ${kind}`}>
        <header>
          <h2 id={id} tabIndex={-1} ref={heading}>{title}</h2>
          {tools}
          <button class="shut" aria-label={controls.close} onClick={shut}><Icon name="close" /></button>
        </header>
        <div class="body" ref={body}>{children}</div>
        {foot && <div class="foot">{foot}</div>}
      </div>
    </dialog>
  )
}
