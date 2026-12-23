// A phone that lies on the nightstand and that nobody touches, while Clover comes and goes, starts again, falls silent and has
// no live place left. Once all is well again, it has to hear by itself of what others log.
import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { MemoryDb } from '../../src/core/db.ts'
import { newId } from '../../src/core/id.ts'
import type { LiveEvent } from '../../src/core/types.ts'
import { FakeClover, type Phone } from '../fake.ts'
import { Browser, openPage, random } from '../page.ts'

const start = 1798000000
const evenings = Number(process.env.FUZZ_RUNS ?? 120)
const only = process.env.FUZZ_SEED
// Everything that's waiting for an answer gets it, and says what comes of it.
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((go) => setImmediate(go)) }

async function evening(seed: number) {
  const dice = random(seed)
  const clover = new FakeClover(start)
  let time = start * 1000
  let way: 'open' | 'gone' | 'silent' | 'starting' = 'open'
  let places: 'free' | 'full' | 'mute' = 'free'
  const told: string[] = []
  const streams = new Set<{ heard(event: LiveEvent): void; lost(): void }>()

  const phone = (number: number): Phone => ({ phone: number, person: number, role: 'parent', in: true })
  const ask = clover.phone(phone(1))
  clover.fault = () => (way === 'starting' ? 'starting' : 'none')
  const page = await openPage({
    browser: new Browser(), db: new MemoryDb(), now: () => time,
    fetch: async (input, init) => {
      if (way === 'gone') throw new TypeError('failed')
      if (way === 'silent') return new Promise((_, no) => init?.signal?.addEventListener('abort', () => no(new DOMException('too late', 'AbortError'))))
      return ask(input, init)
    },
    openStream: (_url, heard, lost) => {
      const one = { heard, lost }
      if (way === 'gone' || way === 'starting' || places === 'full') setTimeout(lost, 5)
      else if (way === 'open' && places === 'free') {
        streams.add(one)
        setTimeout(() => streams.has(one) && heard('change'), 5)
      }
      return { close: () => void streams.delete(one) }
    },
  })
  const pass = async (ms: number) => {
    for (const end = time + ms; time < end;) {
      time += 250
      clover.utc = Math.floor(time / 1000)
      if (time % 15_000 === 0 && way === 'open') for (const one of streams) one.heard('health')
      mock.timers.tick(250)
      await settle()
    }
  }

  try {
    await pass(3000)
    for (let i = 0; i < 12; i++) {
      way = dice.pick(['open', 'open', 'gone', 'silent', 'starting'])
      places = dice.pick(['free', 'free', 'full', 'mute'])
      told.push(`${way}, ${places}`)
      // Some streams break, and others end without a word.
      if (way !== 'open' || dice.chance(0.3)) for (const one of [...streams]) {
        streams.delete(one)
        if (dice.chance(0.6)) one.lost()
      }
      if (dice.chance(0.15)) page.sync.setVisible(false)
      await pass(dice.below(48) * 250)
      page.sync.setVisible(true)
    }
    way = 'open'
    places = dice.pick(['free', 'full'])
    await pass(60_000)
    const is = page.state.value.link
    const id = newId()
    clover.answer('changes', new URLSearchParams(), { changes: [{ n: 1, op: 'create', entry: { id, kind: 'diaper', at: clover.utc, d: { what: 'wet' } } }] }, phone(2))
    for (const one of [...streams]) one.heard('change')
    await pass(8000)
    assert.ok(page.entries.value.has(id), `it was ${is} and heard of nothing, after ${told.join(' · ')}, ${places}`)
    assert.equal(is, places === 'free' || streams.size ? 'live' : 'polling') // One that has a place keeps it.
  } finally {
    page.kill()
  }
}

test(`a phone that nobody touches always hears again, ${evenings} evenings`, async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    for (let seed = 1; seed <= evenings; seed++) {
      await evening(only ? Number(only) : seed).catch((error) => { throw new Error(`seed ${only ?? seed}: ${error.message}`, { cause: error }) })
      if (only) break
    }
  } finally {
    mock.timers.reset()
  }
})
