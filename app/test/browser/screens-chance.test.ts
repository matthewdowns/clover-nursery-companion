// Somebody taps whatever is there, again and again. Meanwhile the other parent logs anything that Clover would take, the hours go by,
// the Wi-Fi comes and goes, and Clover refuses to save. Nothing may throw, hang, go blank or say what no person would, and in the end
// a tap still logs. The same number does the same again: CHANCE_SEED=12 CHANCE_RUNS=500 npm run test:browser chance
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { Page } from 'playwright-core'
import { chances, idFrom } from '../../demo/chance.ts'
import { states } from '../../demo/family.ts'
import type { Demo } from '../../demo/open.ts'
import { canRun, isSingle, kinds } from '../../src/core/kinds.ts'
import { flowerColours, flowerShapes, familyColours, waysToFeed } from '../../src/core/shared.ts'
import type { Kind } from '../../src/core/types.ts'
import { demo, visit } from './demo.ts'
import { patience } from './phone.ts'

const [seed, runs, steps] = [process.env.CHANCE_SEED ?? 1, process.env.CHANCE_RUNS ?? 12, process.env.CHANCE_STEPS ?? 40].map(Number) as [number, number, number]

const texts = [
  'a', 'Vitamin D', 'Ibuprofen 100 mg/5 ml', ' ', '“Quoted” & <b>bold</b>', 'Maximiliana-Alexandrina Konstantinopolitanskaya', 'مرحبا يا صغيرتي', '日本語のとても長い名前です', '👩‍👩‍👧‍👦👶🏽',
  '2', '0', '1,5', 'one\ntwo\n\nthree', 'x'.repeat(150), '%', '{}', '2026-12-24', 'Call the midwife about the rash, and ask whether the drops can wait until Monday morning.',
]
const pages = [
  '', 'more', 'feed', 'settings', 'settings/family', 'settings/contacts', 'settings/how', 'settings/people', 'settings/person/1', 'settings/person/2', 'settings/person/9', 'settings/track', 'settings/own',
  'settings/look', 'settings/lights', 'settings/sensor', 'settings/color', 'settings/key', 'settings/key/siri', 'past', 'note', 'solids', 'catchup', 'catchup/2026-12-19', 'removed', 'room', 'lights', 'air', 'medicine', 'temperature', 'growth', 'growth/new',
  'doctor', 'doctor/after', 'hard', 'expect/3', 'days', 'days/2026-12-19', 'days/2026-02-30', 'search', 'join', 'clover', 'clover/update', 'wifi', 'wifi/networks', 'data', 'restore', 'us', 'us/letters',
  'us/helplines', 'turn', 'away/1797904800', 'heart', 'letter', 'first', 'photo', 'book', 'cover', 'month/3', 'month/0', 'month/99', 'month/2/line', 'poster/2', 'poster/year', 'keep/2026-12-18', 'printed',
  'born', 'marks', 'sibling', 'entry/0000000000000000', 'when//at', 'nothing/here',
]

// What Clover would take, and it doesn't know what the app makes of it
function entryFor(any: () => number, now: number) {
  const pick = <T>(of: readonly T[]) => of[Math.floor(any() * of.length)]!
  const near = () => Math.round(now + (any() - 0.6) * pick([3600, 86400, 40 * 86400, 900 * 86400]))
  const date = () => new Date(near() * 1000).toISOString().slice(0, 10)
  const kind = pick(Object.keys(kinds) as Kind[])
  const at = Math.round(now - any() ** 3 * pick([3600, 86400, 20 * 86400, 400 * 86400]))
  const members: Partial<Record<Kind, () => object>> = {
    person: () => ({ name: pick(texts), colour: pick(flowerColours), shape: pick(flowerShapes) }),
    child: () => ({ name: pick(texts), born: pick([date(), null]), bornAt: pick([0, 615, 1439, undefined]), due: pick([date(), null]), mark: pick(['', ...texts]) }),
    family: () => ({
      feeds: pick(waysToFeed), country: pick(['US', 'GB', 'DE', null]), room: pick([[16, 20], [18, 22.5], undefined]), paused: any() < 0.2, flowers: any() < 0.8, colour: pick([...familyColours, 'teal', 7]), dedication: pick(texts), dayStart: pick([0, 420, 1380]),
    }),
    units: () => ({ volume: pick(['ml', 'oz']), temperature: pick(['C', 'F']), weight: pick(['kg', 'lb']), length: pick(['cm', 'in']) }),
    howTo: () => ({ cards: texts.slice(0, Math.floor(any() * 6)).map((text) => ({ title: pick(texts), text })) }),
    contacts: () => ({ doctor: { name: pick(texts), phone: '555 0100' }, outOfHours: pick([null, { name: '', phone: '111' }]), parents: [{ name: pick(texts), phone: '555 0101' }] }),
    display: () => ({ off: (Object.keys(kinds) as Kind[]).filter(() => any() < 0.25), crying: any() < 0.5 }),
  }
  const d: Record<string, unknown> = {}
  for (const [name, field] of Object.entries(kinds[kind].fields)) {
    if (any() < 0.35 && name !== 'json') continue
    if (name === 'json') d.json = JSON.stringify(any() < 0.1 ? { name: 12, born: 'soon', off: 'all', cards: {}, room: [30, 'x'], parents: 3 } : members[kind]!())
    else if (field.is === 'text') d[name] = name === 'month' ? date().slice(0, 7) : pick(texts).slice(0, field.most / 4)
    else if (field.is === 'number') d[name] = field.most > 4e9 ? near() : Number((any() ** 2 * field.most).toFixed(field.decimals))
    else if (field.is === 'choice') d[name] = pick(field.of)
    else if (field.is === 'flag') d[name] = true
    else if (field.is === 'person') d[name] = 1 + Math.floor(any() * 4)
    else if (field.is === 'entry') d[name] = idFrom(Math.floor(any() * 9))
  }
  const end = Math.round(at + any() ** 2 * 5 * 3600)
  const runs = canRun(kind) && any() < 0.25
  if (d.sides || kind === 'breast') d.sides = [{ side: pick(['left', 'right']), at, ...(runs ? {} : { end }) }]
  return {
    kind, at, d, ...(runs ? { running: true } : canRun(kind) && any() < 0.9 ? { end } : {}),
    ...(any() < 0.3 ? { child: pick([[1], [2], [1, 2], [7]]) } : {}), ...(any() < 0.2 ? { note: pick(texts) } : {}),
  }
}

// What a finger could touch now, as if the page had been scrolled there
function touch(turn: number) {
  const top = [...document.querySelectorAll('dialog[open]:not(.leaving)')].at(-1) ?? document.querySelector('.app')!
  const can = [...top.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [role=button], [role=slider], canvas')].filter((el) =>
    !el.matches(':disabled, [type=file]') && !el.closest('[inert], .leaving') && !/^[a-z]+:/.test(el.getAttribute('href') ?? '') && el.getClientRects().length)
  const el = can[Math.floor(turn * can.length)]
  if (!el) return
  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
  const { left, top: up, width, height } = el.getBoundingClientRect()
  return { x: left + width / 2, y: up + height / 2, writes: el.matches('textarea, input:not([type=radio], [type=checkbox], [type=range])'), name: `${el.tagName.toLowerCase()} ${(el.ariaLabel || el.textContent || el.id || el.className || '').slice(0, 40)}` }
}

async function wander(page: Page, any: () => number, trail: string[]) {
  const pick = <T>(of: readonly T[]) => of[Math.floor(any() * of.length)]!
  const now = () => page.evaluate(() => (window.demo as unknown as Demo).home.utc)
  const what = any()
  if (what < 0.58) {
    const spot = await page.evaluate(touch, any())
    if (!spot) return
    trail.push(`tap ${spot.name}`)
    if (any() < 0.06) { // A swipe
      await page.mouse.move(spot.x, spot.y)
      await page.mouse.down()
      await page.mouse.move(spot.x + (any() - 0.5) * 300, spot.y + (any() - 0.5) * 300, { steps: 4 })
      await page.mouse.up()
    } else await page.mouse.click(spot.x, spot.y, { clickCount: any() < 0.1 ? 2 : 1 })
    if (spot.writes && any() < 0.8) await page.keyboard.insertText(pick(texts))
  } else if (what < 0.72) {
    const one = entryFor(any, await now())
    trail.push(`Ash logs ${JSON.stringify(one).slice(0, 200)}`)
    await page.evaluate(({ one, alone }) => {
      const { clover, ash } = window.demo as unknown as Demo
      const there = [...clover.entries.value.values()].map(({ entry }) => entry).filter(({ kind }) => kind === one.kind)
      const old = alone ? there[0] : ['person', 'child'].includes(one.kind) && there.length > 1 ? there[Math.floor(one.at % there.length)] : undefined
      return (old ? ash.change({ op: 'edit', id: old.id, base: old.rev, set: { d: one.d } }) : ash.log(one as never)).then(() => {}, () => {}) // Clover may refuse it.
    }, { one, alone: isSingle(one.kind) })
  } else if (what < 0.76) {
    const kind = await page.evaluate((turn) => {
      const { clover, ash } = window.demo as unknown as Demo
      const all = [...clover.entries.value.values()].map(({ entry }) => entry).filter((one) => !one.removed).sort((a, b) => b.at - a.at)
      const one = all[Math.floor(turn ** 3 * all.length)]
      return one && ash.change({ op: 'remove', id: one.id, base: one.rev }).then(() => one.kind, () => `no ${one.kind}, Clover refuses`)
    }, any())
    trail.push(`Ash removes ${kind}`)
  } else if (what < 0.84) {
    const later = pick([20, 70, 600, 3600, 3 * 3600, 9 * 3600, 30 * 3600])
    trail.push(`${later} s later`)
    await page.evaluate((later) => (window.demo as unknown as Demo).move(later), later)
  } else if (what < 0.87) {
    const on = any() < 0.5
    trail.push(on ? 'leaves the house' : 'comes home')
    await page.evaluate((on) => (window.demo as unknown as Demo).away(on), on)
  } else if (what < 0.89) {
    const [what, times] = [pick(['full', 'not_saved', 'refused'] as const), pick([1, 2])]
    trail.push(`Clover says ${what}, ${times} times`)
    await page.evaluate(([what, times]) => (window.demo as unknown as Demo).fault(what, times), [what, times] as const)
  } else if (what < 0.91) {
    const reading = pick([null, { temperatureC: 31.2 }, { temperatureC: 12 }, { co2Ppm: 2600, stuffy: true }, { lux: 0 }, { co2Ppm: { value: null, quality: 'unavailable', age: null }, temperatureC: { value: null, quality: 'unavailable', age: null } }])
    trail.push(`the room: ${JSON.stringify(reading)}`)
    await page.evaluate((reading) => (window.demo as unknown as Demo).reading(reading as never), reading)
  } else if (what < 0.94) {
    trail.push('back')
    await page.evaluate(() => { if (history.state?.added) history.back() }) // Beyond that there's no app.
  } else {
    const address = pick(pages)
    trail.push(`#/${address}`)
    await page.evaluate((address) => {
      location.hash = `#/${address}`
      dispatchEvent(new PopStateEvent('popstate'))
    }, address)
  }
}

// What the page says once it has been drawn, or that it never was
const words = (page: Page) => Promise.race([
  page.evaluate(() => new Promise<string>((said) => requestAnimationFrame(() => setTimeout(() => {
    const broken = [...document.images].some((one) => one.complete && !one.naturalWidth && one.getClientRects().length)
    said(`${(document.querySelector('.app') as HTMLElement | null)?.innerText ?? ''}${broken ? ' (a broken picture)' : ''}`)
  })))),
  new Promise<string>((said) => setTimeout(said, 20_000 * patience, '(hangs)')),
])

describe('whatever happens', { concurrency: 4 }, () => {
  for (let run = 0; run < runs; run++) {
    if (process.env.CHANCE_RUN && Number(process.env.CHANCE_RUN) !== run) continue // One of them again
    test(`evening ${run} of ${seed}`, { timeout: 180_000 * patience }, async () => {
      const any = chances(seed, run)
      const pick = <T>(of: readonly T[]) => of[Math.floor(any() * of.length)]!
      const [width, height] = pick([[320, 568], [390, 844], [390, 844], [844, 390], [820, 1180]] as const)
      const [state, text, night] = [pick(states), pick(['phone', 'phone', 'larger', 'largest'] as const), pick(['amber', 'red'] as const)]
      const at = `2026-12-22T${String(Math.floor(any() * 24)).padStart(2, '0')}:${String(Math.floor(any() * 60)).padStart(2, '0')}`
      const trail = [`?state=${state}&at=${at}, ${width} by ${height}, text ${text}`]
      await visit({ text, night, hand: pick(['right', 'left'] as const), clock: pick(['12', '24'] as const), width, height }, async (page) => {
        const wrong: string[] = []
        page.on('pageerror', ({ message, stack }) => message.startsWith('ResizeObserver loop') || wrong.push(`${message} ${(stack ?? '').split('\n').slice(0, 4).join(' ').slice(0, 300)}`))
        // A photo's address ends with its page, also while the photo is still on its way there.
        page.on('console', (one) => { if (one.type() === 'error' && !/load local resource: blob:/.test(one.text())) wrong.push(one.text().slice(0, 300)) })
        page.on('dialog', (one) => void one.accept().catch(() => {}))
        await page.addInitScript(() => { window.print = () => {} })
        const tell = (what: string) => assert.fail(`${what}\n  ${trail.slice(-14).join('\n  ')}`)
        await page.goto(`${demo}?state=${state}&at=${at}`)
        await page.waitForFunction(() => (document.querySelector('.app') as HTMLElement | null)?.innerText.trim())
        for (let step = 0; step < steps; step++) {
          await wander(page, any, trail).catch((error: Error) => /navigat|context was destroyed/.test(error.message) || tell(error.message))
          let said = await words(page).catch(() => 'It loads again.')
          if (!said.trim()) { // Another part of the app may be on its way.
            await page.waitForTimeout(1000)
            said = await words(page).catch(() => 'It loads again.')
          }
          const odd = /\b(NaN|undefined|Infinity|null)\b|\[object |Invalid Date|\(hangs\)|\(a broken picture\)/.exec(said)
          if (wrong.length || !said.trim() || odd) tell(wrong[0] ?? (odd ? `It says ${said.slice(Math.max(0, odd.index - 60), odd.index + 60)}` : 'It went blank.'))
        }
        // Home again, on Today, a tap still logs.
        const logged = await page.evaluate(async () => {
          const { clover, home, away, move } = window.demo as unknown as Demo
          const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
          home.mishaps.length = 0
          await away(false)
          for (let i = 0; i < 6 && document.querySelector('dialog[open]:not(.leaving)'); i++) {
            document.querySelector<HTMLElement>('dialog[open]:not(.leaving) .shut')?.click()
            await wait(300)
          }
          location.hash = '#/'
          dispatchEvent(new PopStateEvent('popstate'))
          await move(60)
          await wait(2000) // Right after another one, the same tap counts as a double one.
          // With a full Clover it stays on the phone.
          const diapers = () => [...clover.entries.value.values()].filter(({ entry, save }) => entry.kind === 'diaper' && save !== 'notSaved').map(({ entry }) => entry.id + (entry.d as { what?: string }).what).join()
          const button = [...document.querySelectorAll<HTMLButtonElement>('.app button:enabled')].findLast((one) =>
            /^Log diaper/.test(one.textContent!.trim()) && one.getClientRects().length && !one.closest('dialog, [inert]'))
          if (!button || document.querySelector('dialog[open]:not(.leaving)')) return true
          const before = diapers()
          button.click()
          await wait(500)
          document.querySelector<HTMLElement>('dialog[open] .foot button:enabled')?.click()
          for (let i = 0; i < 100 && diapers() === before; i++) await wait(100)
          return diapers() !== before
        }).catch((error: Error) => (/navigat|context was destroyed/.test(error.message) ? true : tell(error.message)))
        if (!logged || wrong.length) tell(wrong[0] ?? 'Log diaper logs nothing.')
      })
    })
  }
})
