// The receipt's fixes, and the question whether two phones wrote down the same thing
import { batch, signal } from '@preact/signals'
import { isFeed, stepVolume, type Entry, type NewEntry, type Outcome, type Receipt as Undoing } from '../../core/index.ts'
import { turnTo } from '../../children.ts'
import { alikeOf } from '../../day/children.ts'
import { during, lastMilk, otherSide, sideOf } from '../../day/log.ts'
import { canChange, childIn, clover, logFor, now, tick } from '../../state.ts'
import { endsBack, startsBack, type FixAct } from '../../words/receipt.ts'
import { refused } from '../../words/trouble.ts'
import { add, keep, letTwice } from './acts.ts'
import { earliestOf, entryOf, fixing, leaveReceipt, made, numberInSlot, placeFor, receiptEntry, receipts, refusal, running, sleepOver, stepped, tooFor, type Receipt } from './receipts.ts'

// What was deleted and then restored is deleted once more.
const takeBack = (one: Undoing) => (one.after.removed ? clover.remove(one.id) : clover.undo(one))

// The second of two quick taps would do the opposite of the first, or undo one thing more: what one of these did a moment
// ago, or the tap that began or ended a timer where the line has its button now.
const turning: readonly FixAct[] = ['undo', 'putBack', 'otherSide']
let turned = -1000

export async function fix(act: FixAct, number = numberInSlot.value): Promise<void> {
  const one = receipts.value.get(number)
  const entry = entryOf(one)
  if (!one || !entry) return
  const turns = turning.includes(act)
  if ((turns && fixing.value) || ((turns || act === 'goOn' || act === 'stop') && running() - (turns ? turned : one.made) < 500)) return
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
      if (turns) turned = running()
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
      if (last) return again(clover.undo(last.undo), { steps: one.steps!.slice(0, -1) })
      if (one.taught) void clover.share('family', { feeds: one.taught.was })
      void one.along?.then((it) => (it.ok ? takeBack(it.receipt) : it))
      return again(takeBack(one.undo), one.undo.before && !one.undo.after.removed ? null : { removed: true, entry })
    }
    case 'putBack':
      if (one.taught) void clover.share('family', { feeds: one.taught.is })
      void one.along?.then((it) => (it.ok ? clover.putBack(it.id) : it))
      return again(clover.putBack(one.id, entry), { removed: false })
    // A helper may stop what a parent started, but never change it. So it goes on as a new one, right where it stopped.
    case 'goOn':
      if (canChange(entry)) return again(clover.keepGoing(one.id), {}, 'goOn')
      await keep(entry.kind === 'sleep' ? 'asleep' : 'started', clover.log({ ...its, kind: entry.kind, at: entry.end, running: true, d: entry.kind === 'sleep' ? entry.d : {} } as NewEntry))
      return
    case 'stop':
      await keep('stopped', clover.stop(one.id))
      return
    case 'dirtyToo':
    case 'wetToo': return again(clover.edit(one.id, { d: { what: 'both' } }), {}, 'both')
    case 'earlier': return again(clover.startedAt(one.id, entry.at - Math.max(0, startsBack(entry.at, earliestOf(entry, logFor(number)))) * 60), {}, 'began')
    case 'endedEarlier': return again(clover.stoppedAt(one.id, Math.max(entry.at + 60, (entry.end ?? now.value) - endsBack)), {}, 'ended')
    case 'less':
    case 'more': {
      if (entry.kind !== 'bottle' && entry.kind !== 'tube') return
      const step = act === 'more' ? 1 : -1
      return again(clover.edit(one.id, (is) => ({ d: { ml: stepVolume((is as typeof entry).d.ml ?? 0, step, clover.units.value) } })), {}, 'amount')
    }
    case 'endSleep': {
      const slept = sleepOver(entry, logFor(number))
      if (slept) return again(clover.stop(slept.id, entry.at), { slept: slept.id }, canChange(slept) ? 'sleep' : undefined)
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
  const { feeds, sleeps, others } = logFor(number)
  const at = entry.at
  if (did === 'woke' || did === 'stopped') {
    const theirs = isFeed(entry.kind) || did === 'woke' ? during<Entry>(did === 'woke' ? sleeps : feeds, now.value) : alikeOf(entry, others).find((one) => one.running)
    if (theirs) await keep(did, clover.stop(theirs.id, Math.max(theirs.at, entry.end ?? now.value)))
    return
  }
  const as = { at, ...(entry.end === undefined ? {} : { end: entry.end }), ...(entry.running ? { running: true as const } : {}) }
  if (entry.kind === 'sleep') await add(did, 'sleep', as)
  else if (entry.kind === 'breast') {
    const sides = entry.d.sides?.map((one) => ({ ...one, side: otherSide(one.side) }))
    await add(did, 'breast', { ...as, d: sides ? { sides } : {}, ...(sides ? { assumed: ['sides'] } : {}) })
  } else if (entry.kind === 'diaper') await add(did, 'diaper', { ...as, d: entry.d.what ? { what: entry.d.what } : {} })
  else if (entry.kind === 'bottle' || entry.kind === 'tube') await add(did, entry.kind as 'bottle', { ...as, d: (entry as Entry<'bottle'>).d, assumed: Object.keys(entry.d) })
  else await add(did, entry.kind as 'custom', { ...as, d: entry.d as Entry<'custom'>['d'], ...(entry.note ? { note: entry.note } : {}) })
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

