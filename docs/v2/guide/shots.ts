// The pictures of the app and the setup page for the building guide: the real pages, served by the real firmware on a
// simulated board, tapped through as a new family would.
//   node docs/v2/guide/shots.ts
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../..', import.meta.url))
const out = join(root, 'build/guide/shots')

if (!process.env.CLOVER_SIM) {
  const app = join(root, 'app')
  if (spawnSync(process.execPath, ['tools/build.ts'], { cwd: app, stdio: 'inherit' }).status) process.exit(1)
  const python = process.platform === 'win32' ? 'python' : 'python3'
  const said = execFileSync(python, ['../tools/v2.py', 'sim', '--build', 'build/sim', '--app-dir', 'dist'], { cwd: app, encoding: 'utf8' })
  const env = { ...process.env, CLOVER_SIM: said.trim().split('\n').at(-1)!.trim(), ENGINE: 'chromium' }
  process.exit(spawnSync(process.execPath, ['--test', '--test-force-exit', fileURLToPath(import.meta.url)], { cwd: join(root, 'app'), stdio: 'inherit', env }).status ?? 1)
}

const { check } = await import('../../../app/test/browser/phone.ts')
const { sees, tap, tellTime, home } = await import('../../../app/test/browser/family.ts')
mkdirSync(out, { recursive: true })

check('from the setup card to the first feed', async ({ board, phone }) => {
  // As the guide leaves it after the bench: the network was saved once, and then forgotten.
  board.type('wifi forget')
  await board.said(/Setup hotspot on/)
  board.type('!network "Oak House" acorns-and-rain -50 2.4')
  const shape = { wide: 390, high: 760 }
  const near = await phone({ ...shape, hotspot: true })
  const keep = async (one: typeof near, name: string) => {
    await one.page.waitForTimeout(900)
    await one.page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 82, scale: 'device' })
  }
  await near.page.goto('http://captive.apple.com/hotspot-detect.html')
  const heading = (name: string) => near.page.getByRole('heading', { name, exact: true }).waitFor({ timeout: 40_000 })
  await heading('Connect Clover to Wi-Fi')
  await keep(near, 'wifi-1')
  await near.page.getByRole('button', { name: 'Choose a network' }).click()
  await near.page.getByRole('button', { name: 'Oak House' }).waitFor()
  await keep(near, 'wifi-2')
  await near.page.getByRole('button', { name: 'Oak House' }).click()
  await near.page.getByLabel('Password', { exact: true }).fill('acorns-and-rain')
  await keep(near, 'wifi-3')
  await near.page.getByRole('button', { name: 'Join', exact: true }).click()
  await heading('Clover is connected')
  await near.page.locator('#code', { hasText: /\d{4} \d{4}/ }).waitFor()
  await keep(near, 'wifi-4')
  const code = (await near.page.locator('#code').innerText()).replace(' ', '')

  await tellTime(board)
  const robin = await phone(shape)
  await robin.page.goto(home)
  const answer = async (question: RegExp, name: string | RegExp, typed?: string, shot?: string) => {
    await sees(robin, question)
    if (typed) await robin.page.getByRole('textbox').first().fill(typed)
    await robin.page.waitForTimeout(450)
    if (shot) await keep(robin, shot)
    await tap(robin, name)
  }
  await sees(robin, /Enter the code/)
  await keep(robin, 'app-0')
  await robin.page.getByRole('textbox').first().pressSequentially(code) // The eighth digit sends it.
  await answer(/What’s your name/, 'Continue', 'Robin', 'app-1')
  await sees(robin, /About your baby/)
  await robin.page.getByRole('textbox').first().fill('Wren')
  await robin.page.getByText('Already born').tap()
  await robin.page.getByLabel('Birth date').fill(await robin.page.getByLabel('Birth date').evaluate((it: HTMLInputElement) => new Date(Date.parse(it.max) - 86_400_000).toISOString().slice(0, 10)))
  await answer(/days? old/, 'Continue', undefined, 'app-2')
  await answer(/Before you start/, 'Get started', undefined, 'app-3')
  await sees(robin, /No feeds yet/)
  await keep(robin, 'today-1')
  await tap(robin, /^Log feed$/)
  await robin.page.getByRole('dialog').getByText('Breast', { exact: true }).tap()
  await robin.page.getByRole('dialog').getByText(/^Left/).first().tap()
  await keep(robin, 'today-2')
  await robin.page.locator('dialog[open] .foot button').last().tap()
  await robin.page.waitForTimeout(8000)
  await keep(robin, 'today-3')
  await robin.page.getByRole('button', { name: /^End/ }).first().tap()
  await robin.page.waitForTimeout(1200)
  await keep(robin, 'today-4')

  // What comes after the first feed: the lights, the other parent's phone and the backup
  const { page } = robin
  const row = (name: RegExp) => page.locator('dialog[open], main').last().getByRole('button', { name }).first().click()
  const settings = async () => {
    await page.goto(home)
    await page.getByRole('button', { name: /^More/ }).click()
    await row(/^Settings/)
  }
  await page.goto(home)
  await page.getByRole('button', { name: /^More/ }).click()
  await row(/^Room and lights/)
  await page.getByRole('switch', { name: /^Lights/ }).click()
  await page.getByText(/^Both on/).waitFor()
  await keep(robin, 'lights-1')
  await page.getByRole('switch', { name: /^Lights/ }).click()
  await settings()
  await row(/^Room and lights/)
  await page.getByRole('switch', { name: /^Light during feeds/ }).click()
  await page.getByText('Saved', { exact: true }).waitFor()
  await page.getByText('Saved', { exact: true }).waitFor({ state: 'hidden' })
  await page.getByRole('switch', { name: /^Light during feeds/ }).evaluate((it) => it.scrollIntoView({ block: 'center' }))
  await keep(robin, 'lights-2')

  await page.goto(home)
  await page.getByRole('button', { name: /^More/ }).click()
  await row(/^Family/)
  await row(/^People and phones/)
  await row(/^Add phone$/)
  await page.getByText('Scan this with the other phone’s camera').waitFor()
  await keep(robin, 'other-1')
  const ash = await phone(shape)
  await ash.page.goto(home)
  await sees(ash, /Use Clover on this phone/)
  await ash.page.getByRole('textbox').first().fill('Ash')
  await keep(ash, 'other-2')
  await tap(ash, 'Ask for access')
  await page.getByText('Ash asks for access').first().waitFor({ timeout: 40_000 })
  await keep(robin, 'other-3')

  await settings()
  await row(/^Backup and reset/)
  await page.getByRole('button', { name: /^Download backup/ }).waitFor()
  await keep(robin, 'backup')
})
