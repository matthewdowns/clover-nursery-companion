// The receipt's fixes, and the question whether two phones wrote down the same thing
import { batch, signal } from '@preact/signals'
import { stepVolume, type Entry, type NewEntry, type Outcome, type Receipt as Undoing } from '../../core/index.ts'
import { turnTo } from '../../children.ts'
import { during, endOf, lastMilk, lastOf, otherSide, sideOf, type Log } from '../../day/log.ts'
import { canChange, childIn, clover, logFor, now, tick } from '../../state.ts'
import { nextBack, type FixAct } from '../../words/receipt.ts'
import { refused } from '../../words/trouble.ts'
import { add, keep, letTwice } from './acts.ts'
import { entryOf, fixing, leaveReceipt, made, numberInSlot, placeFor, receiptEntry, receipts, refusal, running, tooFor, type Receipt } from './receipts.ts'

const back = (then: number) => now.value - nextBack(then, now.value) * 60
// As long ago as the button says, but never into the one before it
const before = (one: Entry, { sleeps, feeds }: Log) => {
  const list: readonly Entry[] = one.kind === 'sleep' ? sleeps : feeds
  const had = lastOf(list.filter((two) => two.id !== one.id), one.at)
  return Math.max(back(one.at), Math.min(one.at, had ? endOf(had) : 0))
}

// Two taps on the same button are taken back together.
function stepped({ steps = [], asleep }: Receipt, what: string, undo: Undoing): Pick<Receipt, 'steps'> {
  const last = steps.at(-1)
  return { steps: last?.what === what && last.undo.id === undo.id ? [...steps.slice(0, -1), { ...last, undo: { ...undo, before: last.undo.before } }] : [...steps, { what, undo, asleep }] }
}
// How much it was, typed on the page behind it
export function typedAmount(undo: Undoing) {
  for (const [number, one] of receipts.value) if (one.id === undo.id) leaveReceipt(number, { ...one, ...stepped(one, 'typed', undo), made: made() })
}

export async function fix(act: FixAct, number = numberInSlot.value): Promise<void> {
  const one = receipts.value.get(number)
  const entry = entryOf(one)
  if (!one || !entry) return
  const its = entry.child ? { child: entry.child } : childIn(number)
  letTwice()
  // `step` where Undo takes back only this
  const again = async (work: Promise<Outcome>, change: Partial<Receipt> | null = {}, step?: string) => {
    fixing.value = true
    const done = await work
    batch(() => {
      fixing.value = false
      refusal.value = done.ok ? undefined : { words: refused(done), made: running() }
      if (!done.ok) return
      tick()
      const still = receipts.value.get(number)
      if (still?.id === one.id) leaveReceipt(number, change ? { ...still, ...change, ...(step ? stepped(still, step, done.receipt) : {}), made: made() } : undefined)
    })
  }
  switch (act) {
    // The last tap on one of its buttons. Before the first of them, it's the entry: a new one is removed, and a stop or a
    // switch only puts the timer back as it was.
    case 'undo': {
      const last = one.steps?.at(-1)
      if (last) return again(clover.undo(last.undo), { steps: one.steps!.slice(0, -1), asleep: last.asleep })
      if (one.taught) void clover.share('family', { feeds: one.taught.was })
      void one.along?.then((it) => (it.ok ? clover.undo(it.receipt) : it))
      return again(clover.undo(one.undo), one.undo.before ? null : { removed: true, entry })
    }
    case 'putBack':
      if (one.taught) void clover.share('family', { feeds: one.taught.is })
      return again(clover.putBack(one.id), { removed: false })
    // A helper may stop what a parent started, but never change it. So it goes on as a new one, right where it stopped.
    case 'keepGoing':
    case 'stillAsleep': return again(
      canChange(entry)
        ? clover.keepGoing(one.id)
        : clover.log({ ...its, kind: entry.kind, at: entry.end, running: true, d: entry.kind === 'sleep' ? entry.d : {} } as NewEntry), null)
    case 'dirtyToo':
    case 'wetToo': return again(clover.edit(one.id, { d: { what: 'both' } }), {}, 'both')
    case 'earlier': return again(clover.startedAt(one.id, before(entry, logFor(number))), {}, 'began')
    case 'endedEarlier': return again(clover.stoppedAt(one.id, Math.max(entry.at + 60, back(entry.end ?? entry.at))), {}, 'ended')
    case 'less':
    case 'more': {
      if (entry.kind !== 'bottle' && entry.kind !== 'tube') return
      const step = act === 'more' ? 1 : -1
      return again(clover.edit(one.id, (is) => ({ d: { ml: stepVolume((is as typeof entry).d.ml ?? 0, step, clover.units.value) } })), {}, 'amount')
    }
    case 'endSleep': {
      const slept = during(logFor(number).sleeps, now.value)
      if (slept) return again(clover.stop(slept.id, Math.max(entry.at, slept.at)), { asleep: false }, 'sleep')
      return
    }
    // The wrong button, or the wrong guess. It began when it began.
    case 'otherSide': {
      const side = entry.kind === 'breast' && sideOf(entry)
      if (side) return again(clover.edit(one.id, { d: { sides: [{ side: otherSide(side), at: entry.at }] } }), {}, 'side')
      return
    }
    case 'aBottle': {
      const { ml, contents } = lastMilk(logFor(number), 'bottle', entry.at)
      const d = { ...(ml === undefined ? {} : { ml }), ...(contents ? { contents } : {}) }
      if ((await clover.undo(one.undo)).ok) await keep('bottle', clover.log({ ...its, kind: 'bottle', at: entry.at, d, ...(Object.keys(d).length ? { assumed: Object.keys(d) } : {}) } as NewEntry))
      return
    }
    case 'too': return joinIn(one, entry, tooFor(number))
  }
}

// "Lark too" writes an entry of Lark's own: at the breast it's the other side, and each of them has their own amount and end.
async function joinIn({ did }: Receipt, entry: Entry, number: number | undefined) {
  if (!number) return
  turnTo(number)
  const { feeds, sleeps } = logFor(number)
  const at = entry.at
  if (did === 'woke' || did === 'stopped') {
    const theirs = during<Entry>(did === 'woke' ? sleeps : feeds, now.value)
    if (theirs) await keep(did, clover.stop(theirs.id, Math.max(theirs.at, entry.end ?? now.value)))
    return
  }
  const as = { at, ...(entry.end === undefined ? {} : { end: entry.end }), ...(entry.running ? { running: true as const } : {}) }
  if (entry.kind === 'sleep') await add(did, 'sleep', as)
  else if (entry.kind === 'breast') {
    const sides = entry.d.sides?.map((one) => ({ ...one, side: otherSide(one.side) }))
    await add(did, 'breast', { ...as, d: sides ? { sides } : {}, ...(sides ? { assumed: ['sides'] } : {}) })
  } else if (entry.kind === 'diaper') await add(did, 'diaper', { ...as, d: entry.d.what ? { what: entry.d.what } : {} })
  else await add(did, entry.kind as 'bottle', { ...as, d: (entry as Entry<'bottle'>).d, assumed: Object.keys(entry.d) })
}

// ---- Questions ----

export const answered = signal<ReadonlyMap<string, number>>(new Map()) // By entry, until when it isn't asked again
export const answer = (id: string, until = Infinity) => { answered.value = new Map(answered.value).set(id, until) }

// The other phone logged it too. Theirs stays, with whatever only this one knew.
export async function sameOne(theirs: Entry) {
  const mine = receiptEntry.value
  if (!mine) return
  answer(mine.id)
  const d: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(mine.d)) if (!(key in theirs.d)) d[key] = value
  if (mine.kind === 'diaper' && theirs.kind === 'diaper' && mine.d.what && theirs.d.what !== mine.d.what) {
    d.what = !theirs.d.what || theirs.d.what === 'unknown' ? mine.d.what : mine.d.what === 'unknown' ? theirs.d.what : 'both'
  }
  const note = theirs.note ? {} : mine.note ? { note: mine.note } : {}
  if (Object.keys(d).length || note.note) await clover.edit(theirs.id, { ...note, ...(Object.keys(d).length ? { d } : {}) })
  const done = await clover.remove(mine.id)
  if (done.ok) leaveReceipt(placeFor(mine), undefined)
}

