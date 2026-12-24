// The changes that still have to reach Clover. Each function works inside one transaction, so a page
// that closes, or a second tab, never finds one half done.
import type { Tx } from './db.ts'
import {
  activeChanges, changed, createdEntry, joinAssumed, joined, partValue, partValues, partsOf, sameContent, seen, setBack, sidesOf, stopped,
  type Held, type Waiting,
} from './model.ts'
import type { Change, ChangeResult, Entry, EntrySet, Side } from './types.ts'

// A change before it's known which version it applies to
export type Wish =
  | Extract<Change, { op: 'create' }>
  | { op: 'edit'; id: string; set: EntrySet; was?: Entry } // `was` is what the person had in front of them, if that wasn't the newest.
  | { op: 'remove' | 'putBack'; id: string }
  | { op: 'stop'; id: string; end: number }
  | { op: 'switch'; id: string; side: Side; at: number }

export const mostChanges = 50
export const mostBytes = 60_000 // Clover takes 64 KB.
const mostFull = 10

const wishId = (wish: Wish) => (wish.op === 'create' ? wish.entry.id : wish.id)
export function based(wish: Wish, base: number): Change {
  if (wish.op === 'create') return wish
  const { was: _, ...change } = wish as Extract<Wish, { op: 'edit' }>
  return { ...change, base } as Change
}
const mineIn = (queue: Waiting[], id: string) => queue.filter((one) => one.id === id)

// Takes a copy of an entry if it's newer than the one here.
export async function takeEntry(tx: Tx, entry: Entry): Promise<boolean> {
  if (entry.short) return false
  if (entry.textDropped) await dropText(tx, entry)
  const had = await tx.entry(entry.id)
  // One that a helper gets without who logged it is thinner than a whole one of the same version.
  const fuller = had && entry.rev === had.rev && had.by === undefined && entry.by !== undefined
  if (had && entry.rev <= had.rev && !fuller) return false
  tx.putEntry(entry)
  return true
}

// Its text is gone from Clover for good, so it goes from what waits here too. Clover would refuse any change.
async function dropText(tx: Tx, entry: Entry) {
  for (const one of await tx.queue()) {
    if (one.id === entry.id) tx.removeWaiting(one.n)
    else if (one.held?.entry?.id === entry.id) tx.putWaiting({ ...one, held: { ...one.held, entry } })
  }
  tx.setMeta('dropped', ((await tx.meta('dropped')) ?? 0) + 1)
}

export async function addChange(tx: Tx, wish: Wish, madeAt: number): Promise<void> {
  const id = wishId(wish)
  const queue = await tx.queue()
  const stored = await tx.entry(id)
  const mine = mineIn(queue, id)
  const { active } = activeChanges(stored, mine)
  const tail = active[active.length - 1]
  const now = seen(stored, mine)?.entry
  const was = wish.op === 'edit' ? wish.was ?? now : undefined
  // The same was changed by somebody else while the page was open, so a person decides.
  const clash = !!stored && !!was && !!now && wish.op === 'edit' && clashes(partValues(was, partsOf(wish.set)), now, changed(now, based(wish, 0)))

  if (active[0]?.held && wish.op === 'remove') {
    // Clover never took it, so there's nothing there to remove.
    for (const one of mine) tx.removeWaiting(one.n)
    return
  }
  if (tail && !clash && (!tail.sent || tail.held)) {
    const [first, then] = [tail.change.op, wish.op]
    if ((first === 'remove' && then === 'putBack') || (first === 'putBack' && then === 'remove')) {
      tx.removeWaiting(tail.n)
      return
    }
    // An edit made after somebody else's change was seen must say so with its own `base`.
    const sameBase = tail.change.op !== 'edit' || tail.after !== undefined || tail.change.base === stored?.rev
    // Going on with a feed has to come after whatever ended the one that ran since.
    const starts = wish.op === 'edit' && wish.set.running === true && tail !== queue[queue.length - 1]
    const both = sameBase && !starts ? joined(tail.change, based(wish, 0)) : null
    if (both) {
      const { held: _, ...rest } = tail
      const next: Waiting = { ...rest, change: both, sent: false, v: tail.v + 1 }
      if (both.op === 'edit' && wish.op === 'edit' && was) next.saw = { ...partValues(was, partsOf(wish.set)), ...tail.saw }
      tx.putWaiting(next)
      return
    }
  }
  const made: Omit<Waiting, 'n'> = { id, change: based(wish, tail ? 0 : (stored?.rev ?? 0)), sent: false, v: 1, madeAt }
  if (tail) made.after = tail.n
  if (wish.op === 'edit' && was) made.saw = partValues(was, partsOf(wish.set))
  if (clash) made.held = { why: 'conflict', entry: stored }
  await tx.addWaiting(made)
}

export interface Sender {
  tab: string
  storeId: string
  now: number // Milliseconds
  lease: number // How long this tab may take, in milliseconds
}

// Whether this tab may send. Only one does at a time.
export async function takeTurn(tx: Tx, me: Sender): Promise<boolean> {
  const other = await tx.meta('sender')
  // A time far ahead comes from a clock that was put back.
  if (other && other.tab !== me.tab && other.until > me.now && other.until < me.now + 4 * me.lease) return false
  tx.setMeta('sender', { tab: me.tab, until: me.now + me.lease })
  return true
}

// The next changes to send, already marked as sent. Empty if there are none, null if another tab has
// the turn or the copy is of another Clover.
export async function claim(tx: Tx, me: Sender, most = mostChanges): Promise<Waiting[] | null> {
  if ((await tx.meta('store'))?.storeId !== me.storeId || !(await takeTurn(tx, me))) return null
  const queue = await tx.queue()
  const left = new Set(queue.map((one) => one.n))
  const batch: Waiting[] = []
  const inBatch = new Set<string>()
  const blocked = new Set<number>()
  let bytes = 20
  let full = 0
  for (const one of queue) {
    const behind = one.after !== undefined && left.has(one.after)
    if (one.held || (behind && blocked.has(one.after!)) || (one.full && ++full > mostFull)) {
      blocked.add(one.n)
      continue
    }
    // Order holds across entries too: a feed can't start before the last one has stopped.
    if (behind || inBatch.has(one.id) || batch.length === most) break
    let ready = one
    if ('base' in one.change && !one.change.base) {
      const stored = await tx.entry(one.id)
      if (!stored) {
        hold(tx, one, { why: 'unknown' })
        blocked.add(one.n)
        continue
      }
      ready = { ...one, change: { ...one.change, base: stored.rev } }
    }
    bytes += new TextEncoder().encode(JSON.stringify(ready.change)).length + 1
    if (batch.length && bytes > mostBytes) break
    if (!ready.sent) ready = { ...ready, sent: true, v: ready.v + 1 }
    if (ready !== one) tx.putWaiting(ready)
    batch.push(ready)
    inBatch.add(one.id)
  }
  return batch
}

function hold(tx: Tx, one: Waiting, held: Held) {
  const { full: _, ...rest } = one
  tx.putWaiting({ ...rest, sent: false, v: one.v + 1, held })
}

// Clover doesn't have this new entry, so what was done to it since can go into it. False if nothing was.
function foldIn(tx: Tx, queue: Waiting[], one: Waiting, wanted: (entry: Waiting['change']) => boolean): boolean {
  let { change } = one
  let last = one.n
  const folded: number[] = []
  for (;;) {
    const next = queue.find((other) => other.after === last)
    const both = next && joined(change, next.change)
    if (next?.change.op === 'remove') {
      for (const each of followers(queue, one)) tx.removeWaiting(each.n)
      return true
    }
    if (!next || !both) break
    change = both
    last = next.n
    folded.push(next.n)
  }
  if (!folded.length || !wanted(change)) return false
  for (const n of folded) tx.removeWaiting(n)
  for (const later of queue) if (later.after === last) tx.putWaiting({ ...later, after: one.n })
  tx.putWaiting({ ...one, change, sent: false, v: one.v + 1 })
  return true
}

// Whether something that a change is about isn't as the person saw it, nor as they want it. What was assumed never clashes.
const clashes = (saw: Record<string, string>, is: Entry, wanted: Entry | null) =>
  Object.entries(saw).some(([part, value]) => part !== 'assumed' && partValue(is, part) !== value && !(wanted && partValue(is, part) === partValue(wanted, part)))

// The next change to an entry can go now that the one before it is on Clover.
function follow(tx: Tx, queue: Waiting[], done: Waiting, entry: Entry | undefined) {
  for (const one of queue.filter((other) => other.after === done.n)) {
    const { after: _, ...free } = one
    if (!entry || !('base' in one.change)) {
      tx.putWaiting(free)
      continue
    }
    const next: Waiting = { ...free, change: { ...one.change, base: entry.rev } }
    const saw = one.saw?.assumed
    if (next.change.op === 'edit' && next.change.set.assumed !== undefined && saw) {
      const assumed = joinAssumed(JSON.parse(saw) as string[], next.change.set.assumed ?? [], entry.assumed)
      next.change = { ...next.change, set: { ...next.change.set, assumed: assumed.length ? assumed : null } }
    }
    // Somebody else's change came in with ours. If it's to what this one changes, a person decides.
    if (clashes(one.saw ?? {}, entry, one.change.op === 'edit' ? changed(entry, one.change) : null)) hold(tx, next, { why: 'conflict', entry })
    else tx.putWaiting(next)
  }
}

export interface Settled {
  entries: Entry[] // Newer copies, now kept
  full: boolean
}

// Takes Clover's answers. What it confirmed leaves the queue in the same transaction that keeps the entry.
export async function settle(tx: Tx, batch: Waiting[], results: ChangeResult[]): Promise<Settled> {
  const out: Settled = { entries: [], full: false }
  for (const [i, sent] of batch.entries()) {
    const result = results[i]
    if (!result) continue
    const queue = await tx.queue()
    const one = queue.find((other) => other.n === sent.n)
    const { entry } = result
    const ours = entry?.id === sent.id ? entry : undefined
    if (ours && (await takeEntry(tx, ours))) out.entries.push(ours)
    if (ours?.textDropped) continue // Taking it has cleared what waited.
    // Another tab dealt with it, or the person changed it since.
    if (!one || one.v !== sent.v) continue
    let word = result.result
    // The first version differs from ours only in who sent it: the phone has joined again since.
    if (word === 'conflict' && one.change.op === 'create' && ours && sameContent(ours, createdEntry(one.change.entry))) {
      word = 'same'
    }
    switch (word) {
      case 'saved':
      case 'same':
        // Its texts were cut to keep the answer short. Sent again, it comes back whole.
        if (ours?.short) break
        tx.removeWaiting(one.n)
        follow(tx, queue, one, ours)
        break
      case 'full': {
        out.full = true
        tx.putWaiting({ ...one, full: true, sent: false, v: one.v + 1 })
        break
      }
      case 'skipped':
        tx.putWaiting({ ...one, sent: false, v: one.v + 1 })
        break
      case 'running': {
        // If it has ended on this phone since, it can go as one that's over.
        const over = (change: Change) => change.op === 'create' && !change.entry.running
        if (one.change.op === 'create' && foldIn(tx, queue, one, over)) break
        hold(tx, one, entry ? { why: 'running', entry } : { why: 'running' })
        break
      }
      case 'conflict':
        hold(tx, one, ours ? { why: 'conflict', entry: ours } : { why: 'conflict' })
        break
      case 'refused':
        // An edit made since may have put it right.
        if (one.change.op === 'create' && foldIn(tx, queue, one, () => true)) break
        hold(tx, one, { why: 'refused', field: result.field ?? '' })
        break
      default:
        hold(tx, one, { why: 'unknown' })
    }
  }
  return out
}

// Lets what's in the way end, then sends this one again.
export async function stopOther(tx: Tx, n: number, end: number, madeAt: number): Promise<boolean> {
  const one = (await tx.queue()).find((other) => other.n === n)
  const other = one?.held?.why === 'running' ? one.held.entry : undefined
  if (!one || !other) return false
  await takeEntry(tx, other)
  const now = seen(await tx.entry(other.id), mineIn(await tx.queue(), other.id))?.entry
  if (now?.running && !now.removed) {
    const last = sidesOf(now).at(-1)
    const after = Math.max(end, now.at, last ? last.end ?? last.at : 0) // By a clock that was wrong, it may have begun later.
    await addChange(tx, { op: 'stop', id: other.id, end: after }, madeAt)
  }
  await tryAgain(tx, n)
  return true
}

// ---- What a person can do with one that was set aside ----

const followers = (queue: Waiting[], first: Waiting) => {
  const line = [first]
  for (const one of queue) if (line.some((before) => before.n === one.after)) line.push(one)
  return line
}

export async function letGo(tx: Tx, n: number): Promise<void> {
  const queue = await tx.queue()
  const one = queue.find((other) => other.n === n)
  if (one) for (const each of followers(queue, one)) tx.removeWaiting(each.n)
}

// Puts these at the end of the queue. A change must never come before the one it waits for, or neither
// would ever be sent.
async function toEnd(tx: Tx, line: Waiting[]) {
  const places = new Map<number, number>()
  for (const each of line) {
    const { n: old, held: _, ...rest } = each
    if (rest.after !== undefined) rest.after = places.get(rest.after) ?? rest.after
    tx.removeWaiting(old)
    places.set(old, (await tx.addWaiting({ ...rest, sent: false, v: each.v + 1 })).n)
  }
}

// Sends it once more, and then what follows it.
export async function tryAgain(tx: Tx, n: number): Promise<void> {
  const queue = await tx.queue()
  const one = queue.find((other) => other.n === n)
  if (one?.held) await toEnd(tx, followers(queue, one))
}

// Settles a conflict in favour of this phone, on top of what Clover has now.
export async function keepMine(tx: Tx, n: number): Promise<boolean> {
  const queue = await tx.queue()
  const one = queue.find((other) => other.n === n)
  if (one?.held?.why !== 'conflict') return false
  const is = (await tx.entry(one.id)) ?? one.held.entry
  if (!is) return false
  let { change } = one
  if (change.op === 'create') {
    const mine = createdEntry(change.entry)
    const parts = Object.keys(mine.d).map((name) => `d.${name}`)
    change = { op: 'edit', id: one.id, base: is.rev, set: setBack(mine, parts) }
  } else if (change.op === 'stop' && !is.running) {
    // It has stopped already, at another time.
    const open = is.end === undefined ? null : stopped(reopened(is), change.end)
    if (!open) return false
    change = { op: 'edit', id: one.id, base: is.rev, set: setBack(open, ['when']) }
  } else if (change.op === 'switch') {
    if (!is.running) return false
  } else {
    change = { ...change, base: is.rev }
  }
  const { held: _, saw: _saw, ...rest } = one
  const next: Waiting = { ...rest, change, sent: false, v: one.v + 1 }
  if (is.removed && change.op !== 'remove' && change.op !== 'putBack') {
    // The removed entry comes back first, and the edit and what follows it go after that.
    const { n: back } = await tx.addWaiting({
      id: one.id, change: { op: 'putBack', id: one.id, base: is.rev }, sent: false, v: 1, madeAt: one.madeAt,
    })
    await toEnd(tx, [{ ...next, after: back }, ...followers(queue, one).slice(1)])
  } else {
    tx.putWaiting(next)
  }
  return true
}

// An ended entry as if it still ran, with its last side open again
export function reopened(entry: Entry): Entry {
  const { end, ...rest } = entry as Entry & { end?: number }
  const open = { ...rest, running: true } as Entry
  if (open.kind !== 'breast' || !open.d.sides?.length) return open
  const sides = open.d.sides
  const { end: _, ...last } = sides[sides.length - 1]!
  return { ...open, d: { ...open.d, sides: [...sides.slice(0, -1), last] } }
}
