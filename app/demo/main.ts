// The real app, with a pretend Clover inside the page. See visit.ts for what it can be asked, and open.ts for `window.demo`.
import { wishes, type Wishes } from './visit.ts'
import { start } from '../src/app.tsx'
import { takeCode } from '../src/core/link.ts'
import { pickLook } from '../src/ui/looks.ts'
import { openDemo, type Demo } from './open.ts'

export interface Phone extends Demo {
  look: typeof pickLook // As in Settings, with the circle from the finger
}
declare global {
  interface Window {
    demo?: Wishes | Phone
  }
}

// As openClover does it, but for what's kept on the phone
async function open() {
  const code = takeCode(window)
  const demo = openDemo(wishes)
  window.demo = { ...demo, look: pickLook }
  const { sync } = demo.clover
  const look = () => sync.setVisible(document.visibilityState === 'visible')
  look()
  document.addEventListener('visibilitychange', look)
  window.addEventListener('pagehide', () => sync.setVisible(false))
  window.addEventListener('pageshow', look)
  const follow = (first: string | null = null) => {
    const next = takeCode(window) ?? first
    if (next) void demo.clover.useCode(next)
  }
  window.addEventListener('hashchange', () => follow())
  await demo.opened
  follow(code)
  start(demo.clover, document.getElementById('app')!)
}

void open()
