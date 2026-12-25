// Turning back through a log with long gaps, before there's a birth date
import assert from 'node:assert/strict'
import { MemoryDb } from '../../src/core/db.ts'
import { check, start } from '../home.ts'
import { until } from '../page.ts'

const nothing = () => {}
Object.assign(globalThis, {
  history: { state: null, replaceState: nothing, pushState: nothing }, location: new URL('http://clover.local/'), requestAnimationFrame: nothing,
  document: { documentElement: { dataset: {} }, visibilityState: 'visible', addEventListener: nothing },
  window: { addEventListener: nothing, matchMedia: () => ({ matches: false, addEventListener: nothing }) },
})
const { begin } = await import('../../src/state.ts')
const { aim, first, followDays, isHere, pick, picked, today, turn } = await import('../../src/screens/days/model.ts')

check('the days turn back past every gap, to the first thing that was written down', async ({ clover, phone, open }) => {
  const [who, db, day] = [phone(1), new MemoryDb(), 86400]
  const keep = (kind: string, ago: number, d = {}) =>
    clover.apply({ op: 'create', entry: { id: (ago * 10).toString(16).padStart(16, '0'), kind, at: start - ago * day, zone: 0, source: 'app', d } as never }, who)
  keep('letter', 210, { text: 'For later' }) // It isn't shown on a day.
  keep('child', 200, { name: 'Wren', number: 1 })
  for (const ago of [0.1, 1, 2, 3, 95, 96, 180]) keep('diaper', ago)
  ;(await open(who, { db })).kill()
  await db.run(true, async (tx) => tx.setMeta('store', { ...(await tx.meta('store'))!, whole: false, trimmed: true }))
  const page = await open(who, { db })
  assert.equal(page.whole.value, false)

  begin(page)
  const stop = followDays()
  await until(() => today.value - first.value >= 95, 'the log reaches past the first gap') // Its weeks are whole, so it may be more.
  const goBack = async () => {
    while (picked.value > first.value) {
      aim.value = picked.value
      turn(1)
      pick(aim.value)
      await until(() => isHere(picked.value), 'the page is here')
    }
    assert.equal(today.value - picked.value, 180)
  }
  await goBack()
  pick(today.value)
  await page.unload() // As it does when the app comes back into sight on Today
  await until(() => isHere(today.value - 8), 'the page before is here again')
  await goBack()
  stop()
})
