// Whose an entry is that's there already. A tap puts it right, wherever it had gone wrong.
import { useState } from 'preact/hooks'
import { canBeBoth, nameOfChild, several, turnTo } from '../children.ts'
import { childrenOf, isFeed, type Entry, type Outcome } from '../core/index.ts'
import { during, isFamilys } from '../day/log.ts'
import { canChange, children, clover, entries, local, logFor, now } from '../state.ts'
import { amount } from '../words/entries.ts'
import { andSaved, eachHad, movedTo, theyTraded } from '../words/entry.ts'
import { refused } from '../words/trouble.ts'
import { Whose } from './whose.tsx'

// It was somebody else's all along. Only one feed and one sleep can run for each child, so if theirs is running as well,
// the two trade places.
async function giveTo(one: Entry, child: number[]): Promise<{ done: Outcome; traded?: boolean }> {
  const { feeds, sleeps } = logFor(child[0]!)
  const theirs = one.running ? during<Entry>(isFeed(one.kind) ? feeds : one.kind === 'sleep' ? sleeps : [], now.value) : undefined
  const trade = !!theirs && theirs.id !== one.id
  if (trade && !canChange(theirs)) return { done: { ok: false, why: 'running', other: theirs } }
  if (trade) await clover.stop(theirs.id)
  const done = await clover.edit(one.id, { child })
  // The photo of a first goes with it.
  if (done.ok && one.kind === 'first') entries.value.forEach((each) => { if (each.kind === 'photo' && each.d.on === one.id) void clover.edit(each.id, { child }) })
  if (trade) {
    await clover.edit(theirs.id, { child: childrenOf(one) })
    await clover.keepGoing(theirs.id)
  }
  if (done.ok && child.length === 1) turnTo(child[0]!)
  return { done, traded: trade }
}

export function ItsChild({ entry }: { entry: Entry }) {
  const [words, say] = useState('')
  const [moved, setMoved] = useState(false)
  if (!several.value || entry.kind === 'pump') return null
  const has = isFamilys(entry) ? children.value.map((one) => one.number) : childrenOf(entry)
  const give = async (child: number[]) => {
    const { done, traded } = await giveTo(entry, child)
    const names = child.map(nameOfChild)
    setMoved(done.ok)
    say(!done.ok ? refused(done) : traded ? theyTraded(names[0]!, nameOfChild(has[0]!), entry.kind === 'sleep') : movedTo(names))
  }
  const each = has.length > 1 && (entry.kind === 'bottle' || entry.kind === 'tube') && entry.d.ml !== undefined ? eachHad(amount(entry.d.ml, local.value)) : ''
  return (
    <>
      <Whose value={has} onChange={(child) => void give(child)} both={canBeBoth(entry)} />
      <p class="gave" role="status">{moved && clover.entries.value.get(entry.id)?.save === 'saved' ? andSaved(words) : words || each}</p>
    </>
  )
}
