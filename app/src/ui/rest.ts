// The app comes in parts. Today is drawn first, and then this fetches what else this phone may need, also once it's out of the
// house: `everyone` for every phone, then `rest` for a parent or `helper` for a helper. `seldom` waits until somebody opens it.
import { computed, effect, signal, untracked } from '@preact/signals'
import { answering, clover, stage } from '../state.ts'
import { startAgain } from './fresh.ts'

const parts = {
  everyone: () => import('../screens/everyone.ts'),
  rest: () => import('../screens/rest.ts'),
  helper: () => import('../screens/helper.ts'),
  seldom: () => import('../screens/seldom.ts'),
}
type Parts = { [Name in keyof typeof parts]: Awaited<ReturnType<(typeof parts)[Name]>> }
export type Part = keyof Parts

export const here = signal<Partial<Parts>>({})
export const lost = signal<ReadonlySet<Part>>(new Set()) // These didn't come. They're asked for again when Clover is back.

// Who has just set up Clover's Wi-Fi is a parent, and their next question is there at once.
const needed = computed((): Part[] => {
  if (stage.value === 'Helper') return ['everyone', 'helper']
  const isParent = stage.value === 'home' || stage.value === 'Setup' || stage.value === 'OtherClover' || (stage.value === 'Join' && clover.state.value.claimed === false)
  return isParent ? ['everyone', 'rest'] : ['everyone']
})
export const pageNamed = (name: 'Join' | 'Setup' | 'OtherClover' | 'Helper') =>
  name === 'Join' ? here.value.everyone?.Join : name === 'Helper' ? here.value.helper?.Helper : here.value.rest?.[name]
export const sheetNamed = (name: string) => here.value.everyone?.sheets[name] ?? here.value.rest?.sheets[name]
export const isWhole = computed(() => needed.value.every((name) => here.value[name]))

// The style that goes with a part. The page has a place for it, but nothing to load until now. The demo has it already.
async function fetchStyle(name: Part) {
  const link = document.querySelector<HTMLLinkElement>(`link[data-part="${name}"]`)
  if (!link) return
  link.removeAttribute('href') // Chrome doesn't always ask again for a style that got lost, if its address stays the same.
  await new Promise((done, fail) => {
    Object.assign(link, { onload: done, onerror: fail, media: 'print' }) // Safari draws nothing new while a style for the screen is on its way.
    link.href = link.dataset.href!
  })
  link.media = 'all'
  delete link.dataset.part
}

const asking = new Set<Part>()
// `isAwaited` when nothing else is going on here until it comes. Otherwise somebody may be writing something.
export async function fetchPart(name: Part, isAwaited = name !== 'seldom') {
  if (here.peek()[name] || asking.has(name)) return
  asking.add(name)
  try {
    const [part] = await Promise.all([parts[name](), fetchStyle(name)])
    here.value = { ...here.peek(), [name]: part }
    if (lost.peek().has(name)) lost.value = new Set([...lost.peek()].filter((one) => one !== name))
  } catch {
    lost.value = new Set(lost.peek()).add(name)
    // It got lost on the way, and Chrome never asks for a file again on the same page. Or Clover was updated and no longer
    // has it. A new page helps with both, and an open sheet has nothing in it yet that could be lost.
    // Safari also drops it when somebody leaves this page. By then they have, and nothing brings them back.
    if (isAwaited) setTimeout(() => void startAgain(), 1000)
  }
  asking.delete(name)
}

// Once what's on the screen is drawn. Safari has no way to ask, so there it's a moment later.
export function whenIdle(then: () => void) {
  const idle = window.requestIdleCallback ?? ((it: () => void) => setTimeout(it, 200))
  requestAnimationFrame(() => idle(() => then()))
}

export function followRest() {
  const fetchAll = (names: Iterable<Part>) => untracked(() => { for (const name of names) void fetchPart(name) })
  whenIdle(() => {
    effect(() => fetchAll(needed.value))
    const again = () => { if (answering.value) fetchAll(lost.value) }
    effect(again)
    setInterval(again, 10_000)
  })
}
