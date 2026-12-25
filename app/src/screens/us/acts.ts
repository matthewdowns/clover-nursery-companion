// Sending something to the other parent, and their flower on the wall
import { useRef, useState } from 'preact/hooks'
import type { Person } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { lamps } from '../../ui/flowers.tsx'
import { refused } from '../../words/trouble.ts'
import { other } from '../today/acts.ts'
import { others } from './who.ts'

const long = 4000 // Milliseconds that a flower glows on the wall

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

export interface Sent {
  id: string // Empty if nothing was sent
  wrong?: string // Why not
  glows?: boolean // Their flower does, on the wall.
  late?: boolean // Clover had time enough to answer.
}
// One tap sends a heart, and says whether it could.
export function useHeart(to: readonly Person[]) {
  const [sent, setSent] = useState<Sent>()
  const until = useRef(0) // Every tap while it glows is the same heart.
  const taken = !!sent?.id && !clover.entries.value.has(sent.id) // It was taken back.
  const send = async (text = ''): Promise<boolean> => {
    if (performance.now() < until.current && !taken) return false
    until.current = performance.now() + long
    const done = await other({ kind: 'heart', d: text ? { text } : {} })
    if (!done.ok) {
      until.current = 0
      setSent({ id: '', wrong: refused(done) })
      return false
    }
    setSent({ id: done.id })
    const tell = (more: Partial<Sent>) => setSent((was) => (was?.id === done.id ? { ...was, ...more } : was))
    setTimeout(() => tell({ late: true }), 1200)
    void glow(to).then((shown) => { if (shown) tell({ glows: true }) })
    return true
  }
  return { sent: taken ? undefined : sent, send }
}
