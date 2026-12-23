// Phones that log, edit and undo while everything around them fails. Whatever happens, nothing that was
// kept may be lost, nothing may be there twice, and "saved" may only mean that Clover has it.
// Each file in unit/ that uses this has its own share of the runs, so that they go at the same time.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sameContent } from '../src/core/model.ts'
import type { Clover } from '../src/core/store.ts'
import type { Entry } from '../src/core/types.ts'
import { FakeClover, type Fault, type Phone } from './fake.ts'
import { Browser, openPage, random } from './page.ts'

const start = 1798000000
const runs = Number(process.env.FUZZ_RUNS ?? 120) // For one phone, and as many for two
const only = process.env.FUZZ_SEED

type Dice = ReturnType<typeof random>
type Page = Awaited<ReturnType<typeof openPage>>

function onlySaysSaved(clover: FakeClover, page: Clover) {
  for (const { entry, save } of page.entries.value.values()) {
    if (save !== 'saved') continue
    const there = clover.of(entry.id).find((one) => one.rev === entry.rev)
    assert.ok(there && sameContent(there, entry), `${entry.id} looks saved but isn't`)
  }
}

async function act(page: Page, dice: Dice, note: string, kept: Map<string, Entry>, logged: Set<string>) {
  const shown = [...page.entries.value.values()].map((one) => one.entry)
  const one = shown.length ? dice.pick(shown) : undefined
  const now = page.now()
  const at = now - dice.below(4000)
  const does = [
    () => page.log({ kind: 'diaper', note, d: { what: dice.pick(['wet', 'dirty', 'both']) } }),
    () => page.log({ kind: 'bottle', at, note, d: { ml: dice.below(200) } }),
    () => page.log({ kind: dice.pick(['sleep', 'pump']), note, running: true }),
    () => page.log({ kind: 'breast', at, note, running: true, d: { sides: [{ side: 'left', at }] } }),
    ...(one
      ? [
          () => page.edit(one.id, { note }),
          () => page.edit(one.id, one.kind === 'diaper' ? { d: { colour: dice.pick(['yellow', 'brown']) } } : { zone: dice.pick([0, 60]) }),
          () => page.startedAt(one.id, at),
          () => page.stop(one.id, now - dice.below(3)),
          () => page.switchSide(one.id, dice.pick(['left', 'right'])),
          () => page.keepGoing(one.id),
          () => page.remove(one.id),
        ]
      : []),
  ]
  const outcome = await dice.pick(does)()
  if (!outcome.ok) return
  kept.set(outcome.id, outcome.receipt.after)
  if (!outcome.receipt.before) logged.add(outcome.id)
  if (dice.chance(0.15)) {
    const back = await page.undo(outcome.receipt)
    if (back.ok) kept.set(back.id, back.receipt.after)
  }
}

const faults: Fault[] = ['before', 'after', 'after', 'partly', 'afterSaving', 'starting', 'full']

export function fuzzing(phones: 1 | 2, share: number, shares: number) {
  const mine = Array.from({ length: runs }, (_, i) => i + 1).filter((run) => run % shares === share)
  test(`${phones} ${phones === 1 ? 'phone' : 'phones'}, ${mine.length} runs of random failures`, async () => {
    for (const run of mine) {
      const seed = only ? Number(only) : run + phones * 100_000
      try {
        await fuzz(seed, phones)
      } catch (error) {
        throw new Error(`seed ${seed}: ${(error as Error).message}`, { cause: error })
      }
      if (only) break
    }
  })
}

async function fuzz(seed: number, count: number) {
  const dice = random(seed)
  const clover = new FakeClover(start)
  let time = start * 1000
  const now = () => time
  let trouble = 0.4
  clover.fault = () => {
    clover.room = dice.chance(trouble / 2) ? dice.below(3) : Infinity
    return dice.chance(trouble) ? dice.pick(faults) : 'none'
  }
  const kept = new Map<string, Entry>() // What each entry should end up as, with one phone
  const logged = new Set<string>()
  const phones = Array.from({ length: count }, (_, i) => ({
    who: { phone: i + 1, person: i + 1, role: 'parent', in: true } as Phone,
    browser: new Browser(),
    pages: [] as Page[],
  }))
  const open = async (phone: (typeof phones)[number]) => {
    const quiet = () => ({ close() {} })
    phone.pages.push(await openPage({ browser: phone.browser, fetch: clover.phone(phone.who), openStream: quiet, now }))
  }
  for (const phone of phones) {
    trouble = 0
    await open(phone)
    await phone.pages[0]!.sync.poke()
  }
  trouble = dice.pick([0.1, 0.4, 0.7])

  for (let step = 0; step < 40; step++) {
    time += dice.below(90) * 1000
    clover.utc = Math.floor(time / 1000)
    const phone = dice.pick(phones)
    const page = dice.pick(phone.pages)
    const what = dice.below(20)
    if (what < 11) await act(page, dice, `note ${step}`, kept, logged)
    else if (what < 15) await page.sync.poke()
    else if (what === 15) void page.sync.poke('changes')
    else if (what === 16 && phone.pages.length < 3) await open(phone)
    else if (what === 17) {
      // The page is killed, perhaps halfway through sending.
      if (dice.chance(0.5)) void page.sync.poke()
      for (let i = dice.below(12); i > 0; i--) await null
      phone.pages.splice(phone.pages.indexOf(page), 1)[0]!.kill()
      if (!phone.pages.length) await open(phone)
    } else if (what === 18) {
      await Promise.all(phone.pages.map((one) => one.sync.poke()))
    }
    for (const one of phone.pages) onlySaysSaved(clover, one)
  }

  // Everything works again, and somebody decides about what was turned down.
  trouble = 0
  for (let round = 0; ; round++) {
    assert.ok(round < 120, `it never settles`)
    let busy = false
    for (const { pages } of phones) {
      for (const page of pages) {
        time += 60_000
        clover.utc = Math.floor(time / 1000)
        await page.sync.poke('hello', 'changes', 'now')
        await page.sync.poke('changes')
      }
      const page = pages[0]!
      if (page.waiting.value) busy = true
      const held = page.held.value[0]
      if (!held) continue
      busy = true
      if (count === 1 && held.held!.why !== 'running') throw new Error(`held with one phone: ${JSON.stringify(held)}`)
      const choice = round > 25 ? 0 : dice.below(4)
      if (choice === 1) await page.keepMine(held.n)
      else if (choice === 2) await page.tryAgain(held.n)
      else if (choice === 3) await page.stopOther(held.n)
      else {
        await page.letGo(held.n)
        if (held.change.op === 'create') logged.delete(held.id)
        kept.delete(held.id)
      }
    }
    if (!busy) break
  }
  // The last thing one phone sent came after the other had asked.
  for (const page of phones.flatMap((one) => one.pages)) await page.sync.poke('now', 'changes')

  const there = clover.all()
  assert.equal(new Set(there.map((one) => one.id)).size, there.length)
  assert.deepEqual(there.map((one) => one.id).filter((id) => !logged.has(id)), [], 'something nobody logged')
  for (const id of logged) {
    const one = clover.latest(id)
    // One that was turned down and then removed was never on Clover.
    if (!one) assert.ok(kept.get(id)?.removed, `${id} was lost`)
  }
  if (count === 1) {
    for (const [id, wanted] of kept) {
      const is = clover.latest(id)
      if (!is) continue
      assert.equal(Boolean(is.removed), Boolean(wanted.removed), `${id} removed`)
      if (!is.removed) assert.ok(sameContent(is, wanted), `${id}: ${JSON.stringify(is)} should be ${JSON.stringify(wanted)}`)
    }
  }
  for (const { pages } of phones) {
    for (const page of pages) {
      onlySaysSaved(clover, page)
      const shown = [...page.entries.value.values()]
      assert.deepEqual(shown.map((one) => `${one.entry.id} ${one.entry.rev} ${one.save}`).sort(),
        there.filter((one) => !one.removed).map((one) => `${one.id} ${one.rev} saved`).sort())
      page.kill()
    }
  }
}
