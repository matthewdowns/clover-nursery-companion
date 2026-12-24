// Who asks to join: of two answers that come in the wrong order, the older one doesn't count
import assert from 'node:assert/strict'
import type { AccessList } from '../../src/core/index.ts'
import { check } from '../home.ts'

const nothing = () => {}
Object.assign(globalThis, {
  history: { state: null, replaceState: nothing, pushState: nothing }, location: new URL('http://clover.local/'), requestAnimationFrame: nothing,
  document: { documentElement: { dataset: {} }, visibilityState: 'visible', addEventListener: nothing },
  window: { addEventListener: nothing, matchMedia: () => ({ matches: false, addEventListener: nothing }) },
})
const { begin } = await import('../../src/state.ts')
const { asking, lookWhoAsks } = await import('../../src/screens/join/asking.ts')

check('an older answer that comes last doesn’t hide who asks', async ({ phone, open }) => {
  const page = await open(phone(1))
  const answers: ((list: AccessList) => void)[] = []
  page.api.access = () => new Promise<AccessList>((give) => answers.push(give))
  begin(page)
  const both = [lookWhoAsks(), lookWhoAsks()]
  const [older, newer] = answers
  newer!({ phones: [], requests: [{ request: 7, name: 'Jo' }] } as unknown as AccessList)
  await both[1]
  older!({ phones: [], requests: [] } as unknown as AccessList)
  await both[0]
  assert.deepEqual(asking.value.map((one) => one.name), ['Jo'])
})
