// What this visit asks for. The address says it, as in ?state=feeding&at=2026-12-22T03:12&still&look=bloom
// Where there's no place for that, `window.demo = {state: 'feeding'}` before this script does the same.
// It's also the phone's storage, which the app reads as soon as it loads. So main.ts imports this first.
import type { LookName } from '../src/ui/choices.ts'
import type { Choices } from './open.ts'

export interface Wishes extends Choices {
  look?: string // hills, bloom or blocks. Otherwise it's the one this phone has, or hills.
  kept?: Record<string, unknown> // What the phone remembers from earlier visits, by the name the app keeps it under
}

const names = ['state', 'at', 'zone', 'look'] as const
// The app's own list reads the phone's storage as it loads, which is too soon here. This one can't miss a look either.
const looks = Object.keys({ hills: 1, bloom: 1, blocks: 1 } satisfies Record<LookName, 1>) as LookName[]

function read(): Wishes {
  const before = (window.demo ?? {}) as Wishes
  const query = new URLSearchParams(location.search)
  const said = Object.fromEntries(names.flatMap((name) => (query.has(name) ? [[name, query.get(name)!]] : [])))
  const days = Number(query.get('days')) || before.days
  return { ...before, ...said, ...(query.has('still') ? { still: query.get('still') !== '0' } : {}), ...(days ? { days } : {}) }
}

function chosenBefore(): { look?: LookName | null } {
  try {
    return JSON.parse(localStorage.getItem('clover.choices') ?? '{}')
  } catch {
    return {} // Some hosts don't let a page look.
  }
}

// The family's clock, whatever this browser is used to. Somebody new hasn't chosen anything.
function choicesFor({ state, look }: Wishes) {
  const before = chosenBefore()
  const wanted = looks.find((one) => one === look)
  if (look && !wanted) console.warn(`There's no such look: ${look}`)
  const isNew = state === 'new' || state === 'join'
  return {
    ...before, look: wanted ?? before.look ?? (isNew ? null : 'hills'),
    ...(state === 'new' ? {} : { clock: state === 'metric' ? '24' : '12' }),
  }
}

export const wishes = read()

// Whatever the app keeps stays in this page. A reload starts afresh, and the visitor's phone keeps nothing.
const kept = new Map(Object.entries({ ...wishes.kept, 'clover.choices': choicesFor(wishes) }).map(([name, value]) => [name, JSON.stringify(value)]))
const storage: Storage = {
  getItem: (name) => kept.get(name) ?? null,
  setItem: (name, value) => void kept.set(name, String(value)),
  removeItem: (name) => void kept.delete(name),
  clear: () => kept.clear(),
  key: (index) => [...kept.keys()][index] ?? null,
  get length() {
    return kept.size
  },
}
Object.defineProperty(window, 'localStorage', { configurable: true, value: storage })
