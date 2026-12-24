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
  await near.page.waitForTimeout(4000) // The sun rises first.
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
  await answer(/Choose your flower/, 'Continue', undefined, 'app-2')
  await answer(/Choose a look/, /^Use /, undefined, 'app-3')
  await answer(/About your baby/, 'Already born', 'Wren', 'app-4')
  await answer(/Wren’s birth date/, 'Yesterday')
  await answer(/1 day old/, 'Continue')
  await answer(/Who else looks after Wren/, 'Skip', undefined, 'app-5')
  await answer(/How is Wren fed/, 'Breast and bottle', undefined, 'app-6')
  await answer(/Country and units/, 'Continue')
  await answer(/Doctor’s phone numbers/, 'Not now')
  await answer(/Light during feeds/, 'Use the light')
  await answer(/Before you start/, 'Get started', undefined, 'app-7')
  await sees(robin, /No feeds yet/)
  await keep(robin, 'today-1')
  await tap(robin, /^Breastfeed/)
  await robin.page.getByRole('button', { name: /^(Start )?left/i }).first().waitFor()
  await keep(robin, 'today-2')
  await robin.page.getByRole('button', { name: /^(Start )?left/i }).first().tap()
  await robin.page.waitForTimeout(8000)
  await keep(robin, 'today-3')
  await robin.page.getByRole('button', { name: /^End/ }).first().tap()
  await robin.page.waitForTimeout(1200)
  await keep(robin, 'today-4')
})
