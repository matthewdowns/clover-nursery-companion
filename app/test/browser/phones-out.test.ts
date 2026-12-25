// The app opens from what the phone keeps: at once, and also where Clover isn't.
import assert from 'node:assert/strict'
import { family, home, kept, logDiaper, sees, settled, tap } from './family.ts'
import { check, type Kit } from './phone.ts'

const script = async ({ page }: Awaited<ReturnType<Kit['phone']>>) => {
  const read = () => page.evaluate(() => document.querySelector('script[type=module]')?.getAttribute('src') ?? '')
  return read().catch(() => page.waitForTimeout(500).then(read)) // It was just going to another page.
}

check('a closed app opens away from home, and what was logged there comes home with it', async (kit) => {
  const { robin, ash, api, ashApi } = await family(kit, 'bloom', { disk: true })
  await robin.setClock((await api.hello()).utc!)
  await settled(robin)
  robin.away(true)
  await robin.reopen()
  await sees(robin, /Last feed 2 h 1\d min ago Bottle, 3 oz/)
  await sees(robin, /The Clover box is offline/)
  await logDiaper(robin)
  await sees(robin, /Last diaper Just now/)
  // Closed once more, before Clover has heard of it
  await robin.reopen()
  await sees(robin, /Last diaper Just now/)
  robin.away(false)
  await sees(ash, /Last diaper Just now/)
  assert.equal((await kept(ashApi, 'diaper')).length, 1)
})

check('a phone finds out by itself that Clover has a newer app, and nobody is interrupted for it', async (kit) => {
  const { robin } = await family(kit, 'bloom', { disk: true })
  const turns = async (name: string) => {
    for (let i = 0; i < 60 && (await script(robin).catch(() => '')) !== name; i++) await robin.page.waitForTimeout(250)
    assert.equal(await script(robin), name)
    await sees(robin, /Last feed 2 h 1\d min ago/)
  }
  await settled(robin)
  robin.update('/a/app-NEWER001.js')
  // Which pages open there, one after the other: the first one may be gone again before anyone can look.
  await robin.page.context().addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const name = document.head.querySelector('script[src^="/a/"]')?.getAttribute('src')
    if (name) sessionStorage.setItem('opened', [...(sessionStorage.getItem('opened')?.split(' ') ?? []), name].join(' '))
  }))
  await robin.reopen()
  await turns('/a/app-NEWER001.js')
  const opened = await robin.page.evaluate(() => sessionStorage.getItem('opened')!.split(' '))
  assert.equal(opened.length, 2, opened.join())
  assert.notEqual(opened[0], '/a/app-NEWER001.js') // What the phone had comes first.

  // Someone is using it. It waits until they've put the phone away.
  robin.update('/a/app-NEWER002.js')
  robin.away(true)
  await robin.reopen()
  await logDiaper(robin)
  robin.away(false)
  await sees(robin, /(started left|left side)/)
  await settled(robin)
  await robin.page.waitForTimeout(6000)
  assert.equal(await script(robin), '/a/app-NEWER001.js')
  await robin.page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await turns('/a/app-NEWER002.js')
  // What WebKit says when a request ends with its page
  robin.wrong.splice(0, Infinity, ...robin.wrong.filter((one) => !one.endsWith('due to access control checks.')))
})

check('a page whose script is gone fetches the page of now', async (kit) => {
  const phone = await kit.phone({ disk: true })
  phone.update('/a/app-GONE0001.js', true)
  await phone.page.goto(home, { waitUntil: 'commit' })
  await sees(phone, /Enter the code/)
  assert.notEqual(await script(phone), '/a/app-GONE0001.js')
})

check('a phone that isn’t in yet can try again until Clover answers', async (kit) => {
  const phone = await kit.phone({ disk: true })
  await phone.page.goto(home)
  await sees(phone, /Enter the code/)
  await settled(phone)
  phone.away(true)
  await phone.reopen()
  await sees(phone, /Can’t connect to the Clover box/)
  await tap(phone, 'Try again')
  await phone.page.waitForTimeout(1000)
  await sees(phone, /Can’t connect to the Clover box/)
  phone.away(false)
  await tap(phone, 'Try again')
  await sees(phone, /Enter the code/)
})
