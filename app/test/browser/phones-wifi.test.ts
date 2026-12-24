// The first thing a family does with Clover: put it on their Wi-Fi, from the page that a phone's sign-in check opens
import assert from 'node:assert/strict'
import { family, sees, tap } from './family.ts'
import { check } from './phone.ts'

check("from Clover's own Wi-Fi to the app", async ({ board, phone }) => {
  board.type('wifi forget') // The simulator starts with a home network.
  await board.said(/Setup hotspot on/)
  board.type('!network "Oak House" acorns-and-rain -50 2.4')

  const { page } = await phone({ hotspot: true, high: 568, wide: 320 })
  const heading = (name: string) => page.getByRole('heading', { name, exact: true }).waitFor({ timeout: 30_000 })
  await page.goto('http://captive.apple.com/hotspot-detect.html')
  await heading('Hello. Let’s put Clover on your Wi-Fi.')
  assert.equal(page.url(), 'http://192.168.71.1/setup')
  await page.getByRole('button', { name: 'Pick a network' }).click()
  await page.getByRole('button', { name: 'Oak House' }).click()
  await page.getByLabel('Its password').fill('acorns-and-snow')
  await page.getByRole('button', { name: 'Join', exact: true }).click()
  await heading('Joining…')
  await page.getByText('That password didn’t work. Try it again.').waitFor({ timeout: 30_000 })
  await page.getByLabel('Its password').fill('acorns-and-rain')
  await page.getByRole('button', { name: 'Try again' }).click()
  await heading('Clover is home.')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const code = (await page.locator('#code').innerText()).replace(' ', '')
  assert.match(code, /^\d{8}$/)
  assert.equal(await page.locator('#address').innerText(), 'http://clover.local')

  const home = await phone()
  const joined = home.page.waitForResponse('**/api/v2/join')
  await home.page.goto(`http://clover.local/#join=${code}`)
  assert.equal((await joined).status(), 200)
  assert.equal(await home.page.evaluate(() => isSecureContext), false) // As on a real phone
  assert.ok(!home.page.url().includes(code)) // It doesn't stay in the address.
})

check('another Wi-Fi, from the app', async (kit) => {
  const { robin } = await family(kit)
  kit.board.type('!network Blackbird under-the-eaves -70 2.4')
  await robin.page.evaluate(() => { location.hash = '#/wifi'; dispatchEvent(new PopStateEvent('popstate')) })
  await sees(robin, /Clover is on Home\. The signal is .* Clover uses your home Wi\W+Fi without encryption of its own\. Someone able to read your network’s traffic could read this too\./)
  const join = async (password: string) => {
    await robin.page.getByLabel('Its password').fill(password)
    await tap(robin, /^(Join|Try again)$/)
  }
  await tap(robin, 'Change the Wi-Fi')
  await sees(robin, /Clover can see 2 networks/)
  await tap(robin, /^Blackbird/)
  await join('under-the-leaves')
  await sees(robin, /Clover is trying Blackbird/)
  await sees(robin, /That password didn’t work\. Capital letters count\. It’s still on Home\./, 40_000)
  await join('under-the-eaves')
  await sees(robin, /Clover is on Blackbird\. The signal is fair\./, 40_000)
})
