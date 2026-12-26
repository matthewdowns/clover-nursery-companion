// The family's color: chosen on one phone, and there on all of them, the next time from the first moment on.
import assert from 'node:assert/strict'
import type { Page } from 'playwright-core'
import { membersOf, personOf, type Entry } from '../../src/core/index.ts'
import { family, home, kept, log, sees, tap, whole } from './family.ts'
import { check, type Kit } from './phone.ts'

type Handset = Awaited<ReturnType<Kit['phone']>>
const color = ({ page }: Handset) => page.evaluate(() => document.documentElement.dataset.color)
const turns = ({ page }: Handset, to: string) => page.waitForFunction((to) => document.documentElement.dataset.color === to, to)
const clay = ({ page }: Handset) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--chief').trim())
const visit = ({ page }: Handset, address: string) => page.evaluate((to) => { location.hash = `#/${to}`; dispatchEvent(new PopStateEvent('popstate')) }, address)

// Everything the page's color was, from the moment there's something to draw
const watched = (page: Page) => page.addInitScript(() => {
  const all: string[] = []
  Object.assign(window, { colors: all })
  const look = () => { const is = document.documentElement?.dataset.color ?? 'none'; if (document.body && is !== all.at(-1)) all.push(is) }
  new MutationObserver(look).observe(document, { attributes: true, subtree: true, childList: true })
  requestAnimationFrame(function each() { look(); requestAnimationFrame(each) })
})
const colors = ({ page }: Handset) => page.evaluate(() => (window as unknown as { colors: string[] }).colors)

async function helper(kit: Kit, { api }: Awaited<ReturnType<typeof family>>) {
  await log(api, { kind: 'person', d: { json: JSON.stringify({ name: 'Jo', colour: 'iris', shape: 'round', helps: true }) } as never })
  const person = (await kept(api, 'person')).map((one) => personOf(one as Entry<'person'>)).find(({ name }) => name === 'Jo')!.number
  const { code } = await api.invite({ name: 'Jo', person, may: ['bottle', 'diaper'] })
  const jo = await kit.phone()
  await jo.page.goto(`${home}#join=${code}`)
  await sees(jo, /Last feed .* Bottle, 3 oz/)
  return jo
}

check('a color chosen on one phone is on the other one and on a helper’s, and Undo takes it back', async (kit) => {
  const all = await family(kit)
  const { robin, ash, api } = all
  const jo = await helper(kit, all)
  assert.deepEqual(await Promise.all([robin, ash, jo].map(color)), ['terracotta', 'terracotta', 'terracotta'])
  const [terracotta] = await Promise.all([robin, ash, jo].map(clay))

  await visit(robin, 'settings')
  await sees(robin, /Family color Terracotta/)
  await tap(robin, /^Family color/)
  await robin.page.locator('label', { hasText: 'Violet' }).tap()
  await turns(robin, 'violet')
  await sees(robin, /Color changed to violet/)
  await sees(robin, /Saved/)
  await Promise.all([ash, jo].map((one) => turns(one, 'violet')))
  const shown = () => document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content === getComputedStyle(document.body).backgroundColor
  for (const one of [robin, ash, jo]) {
    await one.page.waitForFunction((was) => getComputedStyle(document.documentElement).getPropertyValue('--chief').trim() !== was, terracotta!)
    await one.page.waitForFunction(shown)
  }
  // What else is in there stays.
  assert.deepEqual(membersOf((await kept(api, 'family'))[0]), { feeds: 'both', colour: 'violet' })

  await tap(robin, 'Undo')
  await Promise.all([robin, ash, jo].map((one) => turns(one, 'terracotta')))
  assert.deepEqual(membersOf((await kept(api, 'family'))[0]), { feeds: 'both', colour: 'terracotta' })
})

check('the app opens in the last color, with Clover there or not, and never in terracotta first', async (kit) => {
  const { robin, ash } = await family(kit)
  await visit(robin, 'settings/color')
  await robin.page.locator('label', { hasText: 'Green' }).tap()
  await Promise.all([robin, ash].map((one) => turns(one, 'green')))
  for (const away of [false, true]) {
    await watched(ash.page)
    ash.away(away)
    await ash.page.goto(home).catch(() => {}) // WebKit has no page of its own to open without a disk.
    if (away && !(await ash.page.locator('.app').count())) continue
    await whole(ash).catch(() => {})
    await sees(ash, /Last feed/)
    await ash.page.waitForTimeout(500)
    assert.deepEqual(await colors(ash), ['green'])
  }
})

check('a color that only a newer app knows is terracotta here, and stays what it is', async (kit) => {
  const { robin, ash, api } = await family(kit)
  const [{ id, rev }] = await kept(api, 'family') as [Entry]
  const { results } = await api.save([{ op: 'edit', id, base: rev!, set: { d: { json: JSON.stringify({ feeds: 'both', colour: 'teal' }) } } }] as never)
  assert.equal(results[0]!.result, 'saved')
  await robin.page.reload()
  await sees(robin, /2 h 1\d min ago/)
  assert.equal(await color(robin), 'terracotta')
  await whole(ash, 'rest')
  await visit(ash, 'settings/color')
  assert.equal(await ash.page.getByRole('radio', { name: 'Terracotta' }).isChecked(), true)
  await visit(ash, 'cover')
  await ash.page.getByRole('textbox').first().fill('For Wren')
  await ash.page.getByRole('textbox').first().blur()
  await sees(ash, /Saved/)
  assert.equal(membersOf((await kept(api, 'family'))[0]).colour, 'teal')
})
