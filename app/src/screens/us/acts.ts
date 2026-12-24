// Sending something to the other parent, and their flower on the wall
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Person } from '../../core/index.ts'
import { still } from '../../look/canvas.ts'
import { clover } from '../../state.ts'
import { lamps } from '../../ui/flowers.tsx'
import { refused } from '../../words/trouble.ts'
import { other } from '../today/acts.ts'
import { middleOf } from './flowers.tsx'
import { others } from './who.ts'

const long = 4000 // Milliseconds that a flower glows, on the wall and on the screen

// Lets the real flowers glow in somebody's colour, or each in one of two. At night, Clover leaves them as they are.
export async function glow([one, two]: readonly Person[]): Promise<boolean> {
  const cue = (who: Person, flower?: 'left' | 'right') => clover.api.cue({ colour: lamps[who.colour], ...(flower ? { flower } : {}) })
  try {
    if (!one) return false
    return (await Promise.all(two ? [cue(one, 'left'), cue(two, 'right')] : [cue(one)])).some(({ shown }) => shown)
  } catch {
    return false
  }
}

// Passes the watch on, with a few words if there are any.
export async function passOn(text = '') {
  const done = await other({ kind: 'turn', d: text ? { text } : {} })
  if (done.ok) void glow(others.value)
  return done
}

// The heart leaves the button and goes up to each of their flowers.
function fly(from: Element) {
  const over = from.closest('dialog')!
  const start = from.getBoundingClientRect()
  for (const flower of over.querySelectorAll('.blossom.to')) {
    const [toX, toY] = middleOf(flower)
    const way = document.createElement('span')
    way.className = 'flying'
    way.append(from.cloneNode(true))
    Object.assign(way.style, { left: `${start.left}px`, top: `${start.top}px` })
    over.append(way)
    const [x, y] = [toX - start.left - start.width / 2, toY - start.top - start.height / 2]
    const time = { duration: 560, fill: 'forwards' } as const
    way.animate({ translate: ['0 0', `${x}px 0`] }, { ...time, easing: 'cubic-bezier(.5, 0, .7, 1)' })
    way.firstElementChild!.animate(
      [{ translate: '0 0', scale: 1 }, { scale: 1.7, offset: 0.45 }, { translate: `0 ${y}px`, scale: 0.7 }], { ...time, easing: 'cubic-bezier(.2, .7, .3, 1)' },
    ).onfinish = () => way.remove()
  }
}

// One thing at a time, so a second tap on the same button changes nothing. `busy` while it runs.
export function useOnce() {
  const [busy, setBusy] = useState(false)
  const runs = useRef(false)
  const set = (on: boolean) => {
    runs.current = on
    setBusy(on)
  }
  const once = (act: () => Promise<unknown>) => {
    if (runs.current) return
    set(true)
    void act().finally(() => set(false))
  }
  return { once, busy }
}

// True for a while, once something has happened that lets a flower glow
export function useGlow(on: boolean) {
  const [lit, setLit] = useState(false)
  const was = useRef(on)
  useEffect(() => {
    if (!on || was.current) return
    was.current = true
    setLit(true)
    const timer = setTimeout(() => setLit(false), long)
    return () => clearTimeout(timer)
  }, [on])
  return lit
}

export interface Sent {
  id: string // Empty if nothing was sent
  wrong?: string // Why not
  glows?: boolean // Their flower does, on the wall.
  late?: boolean // Clover had time enough to answer.
}
// One tap sends a heart, and says whether it could. `lit` is while their flower glows on the screen.
export function useHeart(to: readonly Person[]) {
  const [sent, setSent] = useState<Sent>()
  const [lit, setLit] = useState(false)
  const timer = useRef(0)
  const taken = !!sent?.id && !clover.entries.value.has(sent.id) // It was taken back.
  useEffect(() => () => clearTimeout(timer.current), [])
  const send = async (button: Element, text = ''): Promise<boolean> => {
    if (!still()) fly(button.querySelector('[data-icon=heart]')!)
    if (timer.current && !taken) return false // Every tap while it glows is the same heart.
    clearTimeout(timer.current)
    const rest = () => {
      clearTimeout(timer.current)
      timer.current = 0
      setLit(false)
    }
    timer.current = window.setTimeout(() => {
      setLit(true)
      timer.current = window.setTimeout(rest, long)
    }, still() ? 0 : 420)
    const done = await other({ kind: 'heart', d: text ? { text } : {} })
    if (!done.ok) {
      rest()
      setSent({ id: '', wrong: refused(done) })
      return false
    }
    setSent({ id: done.id })
    const tell = (more: Partial<Sent>) => setSent((was) => (was?.id === done.id ? { ...was, ...more } : was))
    setTimeout(() => tell({ late: true }), 1200)
    void glow(to).then((shown) => { if (shown) tell({ glows: true }) })
    return true
  }
  return { sent: taken ? undefined : sent, lit: lit && !taken, send }
}
