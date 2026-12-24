// How a change is kept. What the family shares can wait on this phone until Clover is back. Clover's own settings, and
// who may come in, need Clover itself. `line` is the place on the page that says how it went.
import { computed, effect, signal } from '@preact/signals'
import { useRef, useState } from 'preact/hooks'
import { ApiError, membersOf, type Members, type Outcome, type PhoneInList, type Settings, type SingleKind } from '../../core/index.ts'
import { clover } from '../../state.ts'
import { cant } from '../../words/settings.ts'
import { refused } from '../../words/trouble.ts'
import { access } from '../join/asking.ts'

interface Last {
  line: string
  id?: string // The entry that has it
  done?: boolean
  wrong?: string
}
export const last = signal<Last | undefined>(undefined)

// ---- What the family shares ----

// Members of an entry. A function works them out from what's there at that moment.
type Some = Members | (() => Members)
const now = (some: Some) => (typeof some === 'function' ? some() : some)

// One after the other, since each looks at what the one before has left there
let writing: Promise<unknown> = Promise.resolve()
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const done = writing.then(work)
  writing = done.catch(() => {})
  return done
}

const mine = new Map<string, { all: Some[]; put: (members: Members) => Promise<Outcome> }>()
const sentAgain = new Set<number>()
let following = false
// Two phones may change different things in the same entry, and Clover only takes the first of them. Then the other's
// go again, on top of what's there now.
function follow() {
  if (following) return
  following = true
  effect(() => {
    for (const { n, id, held } of clover.held.value) {
      const one = mine.get(id)
      if (!one || held?.why !== 'conflict' || sentAgain.has(n)) continue
      sentAgain.add(n)
      void inTurn(async () => {
        await clover.letGo(n)
        for (const some of one.all) await one.put(now(some))
      })
    }
  })
}

const write = (...one: Parameters<typeof keep>) => inTurn(() => keep(...one))

async function keep(line: string, key: string, some: Some, put: (members: Members) => Promise<Outcome>): Promise<Outcome> {
  follow()
  // What Clover turned down before makes room for this.
  for (const { n, id, held } of clover.held.value) {
    if (id !== key || held?.why === 'conflict') continue
    mine.delete(key)
    await clover.letGo(n)
  }
  const isSaved = clover.entries.value.get(key)?.save === 'saved' // Then Clover has all from before.
  const all = [...(isSaved ? [] : mine.get(key)?.all ?? []), some]
  const done = await put(now(some))
  if (done.ok) mine.set(done.id, { all, put })
  last.value = done.ok ? { line, id: done.id } : { line, wrong: refused(done) }
  return done
}

export const share = (line: string, kind: SingleKind, some: Some) => write(line, clover.single(kind)?.id ?? '', some, (members) => clover.share(kind, members))

// A person or a child
export const edit = (line: string, id: string, members: Members) =>
  write(line, id, members, (some) => clover.edit(id, { d: { json: JSON.stringify({ ...membersOf(clover.entries.value.get(id)?.entry), ...some }) } }))

// Something of the family's own to track
export const make = (line: string, d: Members) => write(line, '', d, (some) => clover.log({ kind: 'item', d: some }))
export const change = (line: string, id: string, d: Members) => write(line, id, d, (some) => clover.edit(id, { d: some }))

// ---- What needs Clover right now ----

export async function ask(line: string, work: () => Promise<unknown>): Promise<boolean> {
  const asked = last.value = { line }
  try {
    await work()
    if (last.value === asked) last.value = { line, done: true } // Otherwise something newer has been said.
    return true
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    last.value = { line, wrong: cant(error.code) }
    void clover.sync.poke('hello', 'settings')
    return false
  }
}

// What these phones or this key may do, as it was last asked for. The next change is worked out from that, because Clover's
// answer to the one before may still be on its way. They're sent one after the other, and to all of them.
export function useRights(line: string, them: readonly PhoneInList[]) {
  const [asked, setAsked] = useState<string[]>()
  const last = useRef<Promise<unknown>>(Promise.resolve())
  const change = (some: { may?: string[]; ends?: number | null }) => {
    if (some.may) setAsked(some.may)
    const send = () => ask(line, async () => { for (const { phone } of them) access.value = await clover.api.changePhone(phone, some) })
    const mine: Promise<unknown> = (last.current = last.current.then(send, send).finally(() => { if (last.current === mine) setAsked(undefined) }))
  }
  return [asked ?? them[0]?.may ?? [], change] as const
}

// What's new on Clover is made once, however often the button is tapped before the answer.
const making = new Set<string>()
export async function askOnce(line: string, work: () => Promise<unknown>) {
  if (making.has(line)) return
  making.add(line)
  await ask(line, work).finally(() => making.delete(line))
}

const wish = signal<Partial<Settings>>({})
export const settings = computed((): Partial<Settings> => ({ ...clover.state.value.settings, ...wish.value }))

// It shows at once. If Clover doesn't take it, what Clover has shows again.
export const set = (line: string, some: Partial<Settings>) => ask(line, async () => {
  wish.value = { ...wish.value, ...some }
  try {
    await clover.api.setSettings(some)
    await clover.sync.poke('settings')
  } finally {
    // Someone may have chosen something else meanwhile.
    wish.value = Object.fromEntries(Object.entries(wish.value).filter(([name, value]) => some[name as keyof Settings] !== value))
  }
})
