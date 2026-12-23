// The first thing a family does with Clover: put it on their Wi-Fi, from the page that a phone's sign-in check opens
import assert from 'node:assert/strict'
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
